import { useLanguage } from '../../context/LanguageContext';

/** Compact EN | RW switcher. `tone="dark"` for use on dark backgrounds. */
export default function LanguageToggle({ tone = 'light', className = '' }) {
  const { lang, setLang, t } = useLanguage();
  const idle = tone === 'dark' ? 'text-white/80 hover:bg-white/15' : 'text-on-surface-variant hover:bg-surface-container-high';
  const active = tone === 'dark' ? 'bg-white text-navy' : 'bg-navy text-white';

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex items-center rounded-full border p-0.5 text-xs font-bold ${tone === 'dark' ? 'border-white/30' : 'border-outline-variant'} ${className}`}
    >
      {['en', 'rw'].map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={`rounded-full px-2.5 py-1 uppercase transition-colors ${lang === code ? active : idle}`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
