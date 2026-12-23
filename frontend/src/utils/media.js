import { getApiOrigin } from '../services/api';

const ABSOLUTE = /^(https?:|blob:|data:)/i;
const VIDEO_EXT = /\.(mp4|mov|3gp|3gpp|webm)(\?.*)?$/i;

/** Absolute/blob/data URLs pass through; relative `/uploads/...` gets the API origin. */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (ABSOLUTE.test(url)) return url;
  return `${getApiOrigin()}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** True when the media should render in a <video> element. */
export function isVideoUrl(url, mediaType) {
  if (typeof mediaType === 'string' && mediaType) {
    return mediaType.toLowerCase().startsWith('video');
  }
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:')) return url.startsWith('data:video');
  if (/\/video\/upload\//.test(url)) return true; // Cloudinary video resources
  return VIDEO_EXT.test(url);
}
