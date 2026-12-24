import { useState } from 'react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import StarRating from './StarRating';

/** Confirm a Solved report (POST /issues/:id/confirm) with an optional rating and note. */
export default function ConfirmArchiveModal({ issue, onClose, onDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const body = {};
      if (rating) body.rating = rating;
      if (note.trim()) body.note = note.trim();
      await api.post(`/issues/${issue._id}/confirm`, body);
      toast.success(t('confirm.done'));
      onDone?.();
      onClose();
    } catch (err) {
      const status = err.response?.status;
      setError(status === 409 ? t('confirm.conflict') : (err.response?.data?.message ?? t('confirm.failed')));
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
        <div>
          <h2 id="confirm-title" className="font-display text-lg font-bold text-navy">{t('confirm.title')}</h2>
          <p className="mt-0.5 text-sm text-on-surface-variant">{issue.trackingId ? `${issue.trackingId} · ` : ''}{issue.title}</p>
          <p className="mt-1 text-sm text-on-surface-variant">{t('confirm.sub')}</p>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold text-on-surface">{t('confirm.rating')}</p>
          <StarRating value={rating} onChange={setRating} />
        </div>
        <div>
          <label htmlFor="confirm-note" className="mb-1 block text-sm font-semibold text-on-surface">{t('confirm.note')}</label>
          <textarea
            id="confirm-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('confirm.notePlaceholder')}
            className="form-input-brand resize-none"
          />
        </div>
        {error && <p role="alert" className="rounded-lg bg-danger-container px-3 py-2 text-sm font-medium text-danger">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary flex-1">{t('common.cancel')}</button>
          <button type="submit" disabled={busy} className="btn-cta flex-1">
            {busy ? t('confirm.submitting') : t('confirm.submit')}
          </button>
        </div>
      </form>
    </div>
  );
}
