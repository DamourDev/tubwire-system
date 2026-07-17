/**
 * File Size Checker Utility
 * 
 * Client-side file validation before upload to prevent unnecessary bandwidth usage
 */

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25MB

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/3gpp'];

/**
 * Validate file size and type before upload
 */
export const validateFile = (file) => {
  if (!file) {
    return {
      valid: false,
      error: 'No file provided'
    };
  }

  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type);

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: 'Invalid file type. Only JPEG, JPG, PNG, MP4, MOV, and 3GP files are allowed.'
    };
  }

  if (isImage && file.size > MAX_IMAGE_SIZE) {
    return {
      valid: false,
      error: `Image file too large. Maximum size is 5MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)}MB.`
    };
  }

  if (isVideo && file.size > MAX_VIDEO_SIZE) {
    return {
      valid: false,
      error: `Video file too large. Maximum size is 25MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)}MB.`
    };
  }

  return {
    valid: true,
    fileType: isImage ? 'image' : 'video',
    fileSize: file.size
  };
};

/**
 * Format file size for display
 */
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

/**
 * Get file type category
 */
export const getFileCategory = (file) => {
  if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'image';
  }
  if (ALLOWED_VIDEO_TYPES.includes(file.type)) {
    return 'video';
  }
  return 'unknown';
};
