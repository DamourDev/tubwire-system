import { useMemo, useState } from 'react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import useLocationNames, { depthOf } from '../../components/issues/useLocationNames';

const REASONS = ['not_fixed', 'partial_repair', 'no_response', 'other'];

/**
 * Citizen veto of a Solved report (POST /issues/:id/re-escalate).
 * Only tiers strictly above the current target (and never above Province) are offered.
 * `onDone` runs after success so the caller can refresh; `onClose` always closes.
 */
export default function ReEscalateModal({ issue, onClose, onDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const names = useLocationNames(issue?.locationPath);

  const path = useMemo(() => issue?.locationPath ?? [], [issue]);
  const currentDepth = depthOf(issue?.targetJurisdictionLevel) || path.length;
  const options = useMemo(
    () => path.slice(0, Math.max(0, currentDepth - 1)).map((code, i) => ({ code, depth: i + 1 })).reverse(),
    [path, currentDepth],
  );

  const [target, setTarget] = useState(options[0]?.code ?? '');
  const [reasonCode, setReasonCode] = useState('not_fixed');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const atTop = options.length === 0;

  const submit = async (e) => {
    e.preventDefault();
    if (busy || atTop) return;
    setBusy(true);
    setError('');
    try {
      const body = { targetJurisdictionLevel: target, reasonCode };
      if (note.trim()) body.reason = note.trim();
      await api.post(`/issues/${issue._id}/re-escalate`, body);
      toast.success(t('esc.done'));
      onDone?.();
      onClose();
    } catch (err) {
      const status = err.response?.status;
      setError(status === 409 ? t('esc.conflict') : (err.response?.data?.message ?? t('esc.failed')));
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="re-escalate-title"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="re-escalate-title" className="font-display text-lg font-bold text-navy">{t('esc.title')}</h2>
            <p className="mt-0.5 truncate text-sm text-on-surface-variant">{issue?.trackingId ? `${issue.trackingId} · ` : ''}{issue?.title}</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-surface-container-high" aria-label={t('common.close')}>
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>

        {atTop ? (
          <div className="rounded-xl border border-amber-300 bg-warning-container p-4 text-on-warning-container">
            <p className="font-bold">{t('esc.top.title')}</p>
            <p className="mt-1 text-sm">{t('esc.top.body')}</p>
          </div>
        ) : (
          <>
            <fieldset>
              <legend className="mb-1 text-sm font-semibold text-on-surface">{t('esc.level')}</legend>
              <p className="mb-2 text-xs text-on-surface-variant">{t('esc.levelHint')}</p>
              <div className="space-y-2">
                {options.map(({ code, depth }) => (
                  <label
                    key={code}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-3 ${target === code ? 'border-navy bg-navy-soft' : 'border-outline-variant'}`}
                  >
                    <input type="radio" name="esc-target" value={code} checked={target === code} onChange={() => setTarget(code)} className="h-4 w-4 accent-navy" />
                    <span className="text-sm font-semibold text-on-surface">
                      {t(`tier.${depth}`)}{names[depth - 1] ? `: ${names[depth - 1]}` : ''}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-on-surface">{t('esc.reason')}</legend>
              <div className="flex flex-wrap gap-2">
                {REASONS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={reasonCode === code}
                    onClick={() => setReasonCode(code)}
                    className={`min-h-9 rounded-full border px-3 py-1.5 text-sm font-semibold ${reasonCode === code ? 'border-navy bg-navy text-white' : 'border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container'}`}
                  >
                    {t(`esc.reason.${code}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="esc-note" className="mb-1 block text-sm font-semibold text-on-surface">{t('esc.note')}</label>
              <textarea
                id="esc-note"
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('esc.notePlaceholder')}
                className="form-input-brand resize-none"
              />
            </div>
          </>
        )}

        {error && <p role="alert" className="rounded-lg bg-danger-container px-3 py-2 text-sm font-medium text-danger">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary flex-1">{t('common.cancel')}</button>
          {!atTop && (
            <button type="submit" disabled={busy || !target} className="btn-cta flex-1">
              {busy ? t('esc.submitting') : t('esc.submit')}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
