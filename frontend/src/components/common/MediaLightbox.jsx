import { useEffect, useRef, useState } from 'react';
import { resolveMediaUrl, isVideoUrl } from '../../utils/media';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Click-to-expand overlay. Controlled: render when `url` is set; `onClose` fires on
 * Esc, backdrop click or the close button. Focus moves in and returns on close.
 * `mediaType` (optional) overrides URL-based image/video detection.
 */
export default function MediaLightbox({ url, mediaType, alt = '', onClose }) {
  const { t } = useLanguage();
  const closeRef = useRef(null);
  const [failedUrl, setFailedUrl] = useState(null);

  useEffect(() => {
    if (!url) return undefined;
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'Tab') {
        e.preventDefault(); // single focusable control: keep focus inside the dialog
        closeRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [url, onClose]);

  if (!url) return null;
  const src = resolveMediaUrl(url);
  const broken = failedUrl === url;

  return (
    <div
      className="no-print fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={alt || t('media.open')}
      onClick={onClose}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
        aria-label={t('common.close')}
      >
        <span className="material-symbols-outlined">close</span>
      </button>
      <div className="max-h-full max-w-full" onClick={(e) => e.stopPropagation()}>
        {broken ? (
          <div className="flex w-72 flex-col items-center gap-2 rounded-2xl bg-white p-8 text-center text-on-surface-variant">
            <span className="material-symbols-outlined text-4xl" aria-hidden="true">broken_image</span>
            <p className="text-sm">{t('media.broken')}</p>
          </div>
        ) : isVideoUrl(url, mediaType) ? (
          <video src={src} controls autoPlay className="max-h-[85vh] max-w-full rounded-lg" onError={() => setFailedUrl(url)} />
        ) : (
          <img src={src} alt={alt} className="max-h-[85vh] max-w-full rounded-lg object-contain" onError={() => setFailedUrl(url)} />
        )}
      </div>
    </div>
  );
}
