import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { resolveMediaUrl, isVideoUrl } from '../../utils/media';

/** Square evidence thumbnail with a broken-file fallback; `onOpen(url)` opens the lightbox. */
export default function MediaThumb({ url, label, onOpen }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const video = isVideoUrl(url);
  return (
    <button
      type="button"
      onClick={() => onOpen(url)}
      aria-label={label}
      className="relative aspect-square overflow-hidden rounded-xl border border-outline-variant bg-surface-container-high"
    >
      {failed ? (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-xs text-on-surface-variant">
          <span className="material-symbols-outlined" aria-hidden="true">broken_image</span>
          {t('media.broken')}
        </span>
      ) : video ? (
        <>
          <video src={resolveMediaUrl(url)} muted preload="metadata" onError={() => setFailed(true)} className="h-full w-full object-cover" />
          <span className="material-symbols-outlined icon-fill absolute inset-0 m-auto h-fit w-fit rounded-full bg-black/55 p-1 text-white" aria-hidden="true">play_arrow</span>
        </>
      ) : (
        <img src={resolveMediaUrl(url)} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      )}
    </button>
  );
}
