import { useLanguage } from '../../context/LanguageContext';

/** Read-only (`readOnly`) or selectable 1-5 stars. Selecting the same star again clears it. */
export default function StarRating({ value = 0, onChange, readOnly = false, size = 28 }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1" role={readOnly ? 'img' : 'group'} aria-label={t('confirm.star', '{n} of 5 stars', { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        const icon = (
          <span
            className={`material-symbols-outlined ${filled ? 'icon-fill text-cta' : 'text-outline'}`}
            style={{ fontSize: `${size}px` }}
            aria-hidden="true"
          >
            star
          </span>
        );
        if (readOnly) return <span key={n}>{icon}</span>;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange?.(n === value ? 0 : n)}
            aria-label={t('confirm.star', '{n} of 5 stars', { n })}
            aria-pressed={filled}
            className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-surface-container-high"
          >
            {icon}
          </button>
        );
      })}
    </div>
  );
}
