/**
 * Upload Middleware
 *
 * Multer disk storage with layered validation:
 *   1. MIME type AND lowercase filename extension allowlists (fileFilter)
 *   2. Extension on disk derived from the MIME type, never from the client filename
 *   3. Magic-byte verification of the saved file
 *   4. Per-type size caps (images 5 MB, videos 25 MB)
 * Persisting the validated files (local disk or Cloudinary) is done by services/storageService.js.
 * Any failure removes every file saved for the request.
 */

import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { UPLOAD_DIR, TEMP_UPLOAD_DIR, isCloudinaryEnabled } from '../services/storageService.js';

const MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * MB;
export const MAX_VIDEO_BYTES = 25 * MB;

// mime -> { kind, saveExt, allowedExt }
const MIME_TYPES = {
  'image/jpeg': { kind: 'image', saveExt: '.jpg', allowedExt: ['.jpg', '.jpeg'] },
  'image/png': { kind: 'image', saveExt: '.png', allowedExt: ['.png'] },
  'video/mp4': { kind: 'video', saveExt: '.mp4', allowedExt: ['.mp4'] },
  'video/quicktime': { kind: 'video', saveExt: '.mov', allowedExt: ['.mov'] },
  'video/3gpp': { kind: 'video', saveExt: '.3gp', allowedExt: ['.3gp'] },
};

const IMAGE_ONLY = Object.fromEntries(
  Object.entries(MIME_TYPES).filter(([, info]) => info.kind === 'image')
);

const httpError = (status, message) => Object.assign(new Error(message), { status });

/**
 * Delete files saved by multer. Synchronous and idempotent so callers can rely on it
 * having finished before they respond.
 */
export const cleanupUploadedFiles = (files) => {
  if (!files) return;
  const list = Array.isArray(files) ? files : Object.values(files).flat();
  for (const file of list) {
    if (!file?.path) continue;
    try {
      fs.unlinkSync(file.path);
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Failed to remove upload:', err.message);
    }
  }
};

const startsWith = (buffer, bytes, offset = 0) =>
  bytes.every((byte, i) => buffer[offset + i] === byte);

const SIGNATURE_CHECKS = {
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'image/png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  // ISO base media: bytes 4-7 spell "ftyp"
  'video/mp4': (b) => startsWith(b, [0x66, 0x74, 0x79, 0x70], 4),
  'video/quicktime': (b) => startsWith(b, [0x66, 0x74, 0x79, 0x70], 4),
  'video/3gpp': (b) => startsWith(b, [0x66, 0x74, 0x79, 0x70], 4),
};

const readHeader = (filePath, length = 12) => {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const read = fs.readSync(fd, buffer, 0, length, 0);
    return buffer.subarray(0, read);
  } finally {
    fs.closeSync(fd);
  }
};

const buildStorage = (prefix) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      // Cloudinary mode: stage in a private temp dir (storageService deletes it after upload).
      const dir = isCloudinaryEnabled() ? TEMP_UPLOAD_DIR : UPLOAD_DIR;
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const suffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${prefix}-${suffix}${MIME_TYPES[file.mimetype].saveExt}`);
    },
  });

const buildFileFilter = (allowed, message) => (req, file, cb) => {
  const info = allowed[file.mimetype];
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (info && info.allowedExt.includes(ext)) return cb(null, true);
  cb(httpError(400, message), false);
};

const ISSUE_TYPES_MESSAGE =
  'Invalid file type. Only JPEG/PNG images (.jpg, .jpeg, .png) and MP4/MOV/3GP videos are allowed.';
const IMAGE_TYPES_MESSAGE = 'Invalid file type. Only JPEG/PNG images (.jpg, .jpeg, .png) are allowed.';

const issueUpload = multer({
  storage: buildStorage('media'),
  fileFilter: buildFileFilter(MIME_TYPES, ISSUE_TYPES_MESSAGE),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 5, fields: 30, fieldSize: MB },
});

const resolutionUpload = multer({
  storage: buildStorage('resolution'),
  fileFilter: buildFileFilter(IMAGE_ONLY, IMAGE_TYPES_MESSAGE),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 3, fields: 30, fieldSize: MB },
});

/**
 * Verify magic bytes and per-type size of every saved file. Removes all files on failure.
 */
const verifyUploadedFiles = (req, res, next) => {
  const files = req.files || [];

  try {
    for (const file of files) {
      const info = MIME_TYPES[file.mimetype];
      const limit = info.kind === 'image' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;

      if (file.size > limit) {
        throw httpError(
          413,
          info.kind === 'image' ? 'Image too large. Photos max 5MB.' : 'Video too large. Videos max 25MB.'
        );
      }

      if (!SIGNATURE_CHECKS[file.mimetype](readHeader(file.path))) {
        throw httpError(400, 'File content does not match its declared type.');
      }
    }
  } catch (err) {
    cleanupUploadedFiles(files);
    return next(err);
  }

  next();
};

/**
 * If the request ends with an error status (or the client disconnects), remove the
 * uploaded files so failed requests never leave orphans behind.
 */
const cleanupOnFailure = (req, res, next) => {
  res.once('finish', () => {
    if (res.statusCode >= 400) cleanupUploadedFiles(req.files);
  });
  res.once('close', () => {
    if (!res.writableFinished) cleanupUploadedFiles(req.files);
  });
  next();
};

const runMulter = (handler) => (req, res, next) =>
  handler(req, res, (err) => {
    if (err) {
      cleanupUploadedFiles(req.files);
      return next(err);
    }
    next();
  });

/** Up to 5 photos/videos under the `media` field. */
export const uploadArray = [runMulter(issueUpload.array('media', 5)), cleanupOnFailure, verifyUploadedFiles];

/**
 * Up to 3 resolution photos under the `media` field. Passes straight through for
 * non-multipart (JSON) requests.
 */
const resolutionMulter = runMulter(resolutionUpload.array('media', 3));
export const uploadResolutionMedia = [
  (req, res, next) => (req.is('multipart/form-data') ? resolutionMulter(req, res, next) : next()),
  cleanupOnFailure,
  verifyUploadedFiles,
];

/**
 * Error handler for upload failures: always removes saved files, 413 for size limits.
 */
export const handleUploadError = (err, req, res, next) => {
  if (!err) return next();

  cleanupUploadedFiles(req.files);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        status: 'error',
        message: 'File too large. Photos max 5MB, Videos max 25MB.',
      });
    }
    return res.status(400).json({ status: 'error', message: `Upload error: ${err.message}` });
  }

  const status = err.status === 413 ? 413 : 400;
  return res.status(status).json({ status: 'error', message: err.message });
};

export const mediaTypeOf = (file) => MIME_TYPES[file.mimetype]?.kind ?? null;
