import { useLanguage } from '../../context/LanguageContext';

export default function PasswordToggle({ shown, onToggle }) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
      aria-label={shown ? t('auth.hidePassword') : t('auth.showPassword')}
      aria-pressed={shown}
    >
      <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>{shown ? 'visibility_off' : 'visibility'}</span>
    </button>
  );
}
