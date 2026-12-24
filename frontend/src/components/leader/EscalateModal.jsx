import { useState } from 'react';
import api from '../../services/api';
import Modal from '../common/Modal';
import useLocationNames, { depthOf } from '../issues/useLocationNames';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { errorMessage } from '../../utils/apiErrors';

const REASONS = ['not_fixed', 'partial_repair', 'no_response', 'other'];

/** Leader escalation: `POST /issues/:id/escalate` to a strictly higher tier of the issue's path. */
export default function EscalateModal({ issue, onClose, onDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const names = useLocationNames(issue.locationPath);
  const currentDepth = issue.targetDepth || depthOf(issue.targetJurisdictionLevel) || issue.locationPath?.length || 0;
  const options = (issue.locationPath ?? []).slice(0, Math.max(0, currentDepth - 1));
  const [target, setTarget] = useState(options[options.length - 1] ?? '');
  const [reason, setReason] = useState('');
  const [reasonCode, setReasonCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) { setError(t('lesc.reasonRequired')); return; }
    setBusy(true);
    setError('');
    try {
      const body = { reason: reason.trim(), targetJurisdictionLevel: target };
      if (reasonCode) body.reasonCode = reasonCode;
      await api.post(`/issues/${issue._id}/escalate`, body);
      toast.success(t('lesc.done'));
      onDone(options.indexOf(target) + 1);
    } catch (err) {
      const message = errorMessage(err, t('lesc.failed'));
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  };

  return (
    <Modal title={t('lesc.title')} onClose={onClose} busy={busy}>
      {options.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-on-surface-variant">{t('lesc.top')}</p>
          <button type="button" onClick={onClose} className="btn-secondary w-full">{t('common.close')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="text-sm text-on-surface-variant">{t('lesc.sub')}</p>
          <div>
            <label htmlFor="lesc-target" className="form-label-brand">{t('lesc.level')}</label>
            <select id="lesc-target" value={target} onChange={(e) => setTarget(e.target.value)} className="form-input-brand" disabled={busy}>
              {options.map((code, i) => (
                <option key={code} value={code}>{t(`tier.${i + 1}`)}{names[i] ? `: ${names[i]}` : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <p className="form-label-brand">{t('lesc.reasonCode')}</p>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={reasonCode === code}
                  onClick={() => setReasonCode(reasonCode === code ? '' : code)}
                  disabled={busy}
                  className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${reasonCode === code ? 'border-navy bg-navy text-white' : 'border-outline-variant text-on-surface-variant hover:bg-surface-container'}`}
                >
                  {t(`esc.reason.${code}`)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="lesc-reason" className="form-label-brand">{t('lesc.reason')}</label>
            <textarea id="lesc-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className="form-input-brand resize-none" disabled={busy} />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-danger-container px-3 py-2 text-sm font-semibold text-on-danger-container">{error}</p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">{t('common.cancel')}</button>
            <button type="submit" disabled={busy} className="btn-cta">{busy ? t('common.saving') : t('lesc.submit')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
