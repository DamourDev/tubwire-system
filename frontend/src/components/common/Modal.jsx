import { useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Centered dialog (bottom sheet on phones). Closes on Esc, backdrop click or the close button;
 * focus moves in on open and returns on close. Pass `busy` to block closing mid-request.
 */
export default function Modal({ title, onClose, busy = false, children, size = 'md' }) {
  const { t } = useLanguage();
  const panelRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    panelRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const close = () => { if (!busy) onClose?.(); };

  return (
    <div
      className="no-print fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl outline-none sm:rounded-2xl sm:p-5 ${size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-lg'}`}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words font-display text-lg font-bold text-navy">{title}</h2>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label={t('common.close')}
            className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high disabled:opacity-50"
          >
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
