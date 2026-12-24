import { useMemo, useState } from 'react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { sameId } from '../../utils/roles';
import { errorMessage } from '../../utils/apiErrors';

/** Assign / unassign a subordinate leader inside the issue's location path. */
export default function DelegateControl({ issue, subordinates, loadError, onDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);

  const eligible = useMemo(
    () => subordinates.filter((s) => s.isActive !== false && (issue.locationPath ?? []).includes(s.assignedLocationId)),
    [subordinates, issue.locationPath],
  );
  const current = subordinates.find((s) => sameId(s._id, issue.assignedTo));

  const send = async (assigneeId) => {
    setBusy(true);
    try {
      await api.patch(`/issues/${issue._id}/assign`, { assigneeId });
      toast.success(t(assigneeId ? 'del.assigned' : 'del.unassigned'));
      setChoice('');
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, t('del.failed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">{t('del.title')}</p>
      {loadError ? (
        <p className="text-sm text-danger">{t('del.loadFailed')}</p>
      ) : (
        <>
          {issue.assignedTo && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-on-surface">{current ? `${current.fullName} · ${current.role}` : t('del.someone')}</span>
              <button type="button" onClick={() => send(null)} disabled={busy} className="min-h-9 rounded-full border border-outline-variant px-3 text-xs font-bold text-danger hover:bg-danger-container disabled:opacity-60">
                {t('del.unassign')}
              </button>
            </div>
          )}
          {eligible.length === 0 ? (
            <p className="text-sm text-on-surface-variant">{t('del.none')}</p>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <select aria-label={t('del.pick')} value={choice} onChange={(e) => setChoice(e.target.value)} disabled={busy} className="form-input-brand min-w-0 flex-1 py-2 text-sm">
                <option value="">{t('del.pick')}</option>
                {eligible.map((s) => (
                  <option key={s._id} value={s._id}>{s.fullName} ({s.role.replace(' Leader', '')})</option>
                ))}
              </select>
              <button type="button" onClick={() => send(choice)} disabled={busy || !choice} className="btn-primary">
                {busy ? t('common.saving') : t('del.assign')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
