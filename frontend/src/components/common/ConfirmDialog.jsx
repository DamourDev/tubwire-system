import Modal from './Modal';
import { useLanguage } from '../../context/LanguageContext';

/** Yes/no confirmation. `danger` colors the confirm button red; `busy` locks both buttons. */
export default function ConfirmDialog({ title, message, confirmLabel, danger = false, busy = false, onConfirm, onCancel }) {
  const { t } = useLanguage();
  return (
    <Modal title={title} onClose={onCancel} busy={busy} size="sm">
      <p className="text-sm text-on-surface-variant">{message}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">{t('common.cancel')}</button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={danger ? 'inline-flex items-center justify-center rounded-xl bg-danger px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60' : 'btn-cta'}
        >
          {busy ? t('common.saving') : (confirmLabel || t('common.confirm'))}
        </button>
      </div>
    </Modal>
  );
}
