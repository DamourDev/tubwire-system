/**
 * Storage Service
 *
 * Pluggable media storage selected by STORAGE_DRIVER:
 *   local (default)  files stay in backend/uploads and are served as /uploads/<file>
 *   cloudinary       validated files are uploaded to Cloudinary and the secure_url is stored
 *
 * Validation (MIME, extension, magic bytes, size caps) always happens in the upload
 * middleware BEFORE anything reaches this module, so switching drivers only needs .env changes.
 * Importing this module never requires Cloudinary credentials.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_DIR = path.join(__dirname, '../uploads');
// Cloudinary mode keeps temp files out of the publicly served uploads directory.
export const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'tubwire-uploads');

const LOCAL_PREFIX = '/uploads/';
const REQUIRED_CLOUDINARY_VARS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];

export const isCloudinaryEnabled = () =>
  String(process.env.STORAGE_DRIVER || 'local').trim().toLowerCase() === 'cloudinary';

const storageError = (message, status = 500) => Object.assign(new Error(message), { status });

const removeFile = (filePath) => {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Failed to remove temp file:', err.message);
  }
};

/**
 * Configure the SDK from env, or throw an actionable error naming the missing variables.
 */
const configureCloudinary = () => {
  const missing = REQUIRED_CLOUDINARY_VARS.filter((name) => !String(process.env[name] || '').trim());
  if (missing.length) {
    throw storageError(
      `STORAGE_DRIVER=cloudinary but ${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} not set. ` +
        'Set them in backend/.env, or use STORAGE_DRIVER=local.'
    );
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
    secure: true,
  });
};

/**
 * Parse a Cloudinary delivery URL into { resourceType, publicId } or null.
 * e.g. https://res.cloudinary.com/demo/video/upload/v123/tubwire/issues/clip.mp4
 */
const parseCloudinaryUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hostname !== 'res.cloudinary.com') return null;

  const match = /^\/[^/]+\/(image|video|raw)\/upload\/(?:v\d+\/)?(.+)$/.exec(url.pathname);
  if (!match) return null;

  const [, resourceType, rest] = match;
  const decoded = decodeURIComponent(rest);
  // Raw assets keep their extension in the public id; image/video do not.
  const publicId = resourceType === 'raw' ? decoded : decoded.replace(/\.[^/.]+$/, '');
  return { resourceType, publicId };
};

/**
 * Delete a stored asset by its stored URL (`/uploads/<file>` or a Cloudinary URL).
 * Never throws; resolves { deleted }.
 */
export const deleteStoredMedia = async (urlOrRef) => {
  if (typeof urlOrRef !== 'string' || !urlOrRef) return { deleted: false };

  if (urlOrRef.startsWith(LOCAL_PREFIX)) {
    // basename blocks path traversal out of the uploads directory.
    const target = path.join(UPLOAD_DIR, path.basename(urlOrRef));
    try {
      fs.unlinkSync(target);
      return { deleted: true };
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Failed to delete upload:', err.message);
      return { deleted: false };
    }
  }

  const parsed = parseCloudinaryUrl(urlOrRef);
  if (!parsed) return { deleted: false };

  try {
    configureCloudinary();
    const result = await cloudinary.uploader.destroy(parsed.publicId, {
      resource_type: parsed.resourceType,
      invalidate: true,
    });
    return { deleted: result?.result === 'ok' };
  } catch (err) {
    console.error('Failed to delete Cloudinary asset:', err.message);
    return { deleted: false };
  }
};

/**
 * Persist already-validated multer files.
 * @param {Array<{path: string, filename: string}>} files
 * @param {string} folder logical folder, e.g. 'issues' or 'resolutions'
 * @returns {Promise<string[]>} URLs to store on the document
 * On any failure nothing is left behind (temp files and partial uploads are removed).
 */
export const saveUploadedFiles = async (files = [], folder = 'misc') => {
  const list = Array.isArray(files) ? files : [];

  if (!isCloudinaryEnabled()) {
    return list.map((file) => `${LOCAL_PREFIX}${file.filename}`);
  }

  const uploaded = [];
  try {
    configureCloudinary();

    for (const file of list) {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: `tubwire/${folder}`,
        resource_type: 'auto',
      });
      uploaded.push(result.secure_url);
    }
    return uploaded;
  } catch (err) {
    await Promise.allSettled(uploaded.map(deleteStoredMedia));
    if (err.status) throw err;
    console.error('Cloudinary upload failed:', err.message);
    throw storageError('Media upload failed. Please try again.', 502);
  } finally {
    for (const file of list) removeFile(file.path);
  }
};
