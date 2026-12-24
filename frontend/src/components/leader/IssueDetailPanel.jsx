import { useState } from 'react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../common/StatusBadge';
import SlaBadge from '../common/SlaBadge';
import MediaThumb from '../common/MediaThumb';
import MediaLightbox from '../common/MediaLightbox';
import StarRating from '../issues/StarRating';
import useLocationNames, { depthOf, issueMedia } from '../issues/useLocationNames';
import StatusChangeModal from './StatusChangeModal';
import EscalateModal from './EscalateModal';
import DelegateControl from './DelegateControl';
import LeaderTimeline from './LeaderTimeline';
import { canManageTeam as canDelegate, leaderDepth, sameId, userIdOf } from '../../utils/roles';
import { errorMessage } from '../../utils/apiErrors';

const TARGETS = {
  Pending: ['In Progress', 'Solved'],
  'In Progress': ['Solved', 'Pending'],
  'Reported to Higher Level': ['In Progress', 'Solved'],
};
const STATUS_KEY = { Pending: 'status.pending', 'In Progress': 'status.inProgress', 'Reported to Higher Level': 'status.reported', Solved: 'status.solved', Archived: 'status.archived' };

/** Detail of one issue for a leader: evidence, status/escalate/delegate actions, timeline, composer. */
export default function IssueDetailPanel({ issue, user, subordinates, subsError, onBack, onChanged, onLeft }) {
  const { t } = useLanguage();
  const toast = useToast();
  const names = useLocationNames(issue.locationPath);
  const [lightbox, setLightbox] = useState('');
  const [modal, setModal] = useState(''); // 'Solved' | 'Pending' | 'escalate'
  const [statusBusy, setStatusBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [noteError, setNoteError] = useState('');

  const oversight = user.role === 'Country Leader';
  const archived = issue.status === 'Archived';
  const solved = issue.status === 'Solved';
  const closed = archived || solved;
  const targets = TARGETS[issue.status] ?? [];
  const media = issueMedia(issue);
  const resolutionMedia = issue.resolutionMediaUrls ?? [];
  const depth = issue.targetDepth || depthOf(issue.targetJurisdictionLevel) || issue.locationPath?.length || 0;
  const reporter = issue.isAnonymous ? t('ldr.anonymous') : (issue.citizenId?.fullName || t('ldr.unknownReporter'));
  const assignedMe = sameId(issue.assignedTo, userIdOf(user));
  const assignee = subordinates.find((s) => sameId(s._id, issue.assignedTo));

  const changeStatus = async (value) => {
    if (!value || value === issue.status) return;
    if (value === 'Solved' || value === 'Pending') { setModal(value); return; }
    setStatusBusy(true);
    try {
      await api.put(`/issues/${issue._id}/status`, { status: value });
      toast.success(t('ldr.statusUpdated'));
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err, t('ldr.statusFailed')));
    } finally {
      setStatusBusy(false);
    }
  };

  // A leader loses access once the issue is addressed above their own tier (unless it is delegated to them).
  const afterEscalate = (newDepth) => {
    setModal('');
    const myDepth = leaderDepth(user.role);
    if (myDepth >= 1 && newDepth < myDepth && !assignedMe) onLeft();
    else onChanged();
  };

  const sendNote = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setNoteError('');
    try {
      await api.post(`/issues/${issue._id}/notes`, { textNote: text });
      setDraft('');
      toast.success(t('ldr.noteSent'));
      onChanged();
    } catch (err) {
      const message = errorMessage(err, t('ldr.noteFailed'));
      setNoteError(message);
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="space-y-4" aria-label={issue.trackingId}>
      <button type="button" onClick={onBack} className="no-print inline-flex min-h-10 items-center gap-1 text-sm font-bold text-navy lg:hidden">
        <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
        {t('ldr.backToList')}
      </button>

      <section className="panel-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold text-navy" data-testid="leader-tracking-id">{issue.trackingId}</span>
          {issue.isAnonymous && (
            <span className="inline-flex items-center gap-1 rounded-full bg-navy-soft px-2 py-0.5 text-xs font-semibold text-navy">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">visibility_off</span>
              {t('ldr.anonymous')}
            </span>
          )}
          {issue.assignedTo && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-secondary-fixed px-2 py-0.5 text-xs font-semibold text-on-secondary-fixed" data-testid="assigned-badge">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">assignment_ind</span>
              <span className="truncate">{assignedMe ? t('ldr.assignedToYou') : t('ldr.assignedTo', 'Assigned to {name}', { name: assignee?.fullName ?? t('del.someone') })}</span>
            </span>
          )}
        </div>
        <h2 className="break-words font-display text-xl font-bold text-on-background">{issue.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-semibold text-on-surface-variant">{issue.category}</span>
          <StatusBadge status={issue.status} />
          <SlaBadge status={issue.status} createdAt={issue.createdAt} />
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden="true">thumb_up</span>
            {t('card.upvotes', '{n} upvotes', { n: issue.upvoteCount ?? 0 })}
          </span>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.reporter')}</dt>
            <dd className="break-words font-semibold text-on-surface" data-testid="reporter">{reporter}</dd>
            {!issue.isAnonymous && issue.citizenId?.email && <dd className="break-all text-xs text-on-surface-variant">{issue.citizenId.email}</dd>}
            {!issue.isAnonymous && issue.citizenId?.phoneNumber && <dd className="text-xs text-on-surface-variant">{issue.citizenId.phoneNumber}</dd>}
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.target')}</dt>
            <dd className="font-semibold text-on-surface">{depth ? t(`tier.${depth}`) : ''}{names[depth - 1] ? `: ${names[depth - 1]}` : ''}</dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.location')}</dt>
            <dd className="break-words text-on-surface">{names.length ? names.join(' › ') : '…'}</dd>
          </div>
        </dl>
        <p className="whitespace-pre-wrap break-words text-sm text-on-surface">{issue.description}</p>
        {media.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.evidence')}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {media.map((url, i) => (
                <MediaThumb key={url + i} url={url} label={t('detail.evidenceOpen', 'Open evidence {n}', { n: i + 1 })} onOpen={setLightbox} />
              ))}
            </div>
          </div>
        )}
      </section>

      {(issue.resolutionNote || resolutionMedia.length > 0) && (
        <section className="space-y-2 rounded-2xl border-2 border-emerald-500 bg-success-container/50 p-4" data-testid="leader-resolution">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-success">
            <span className="material-symbols-outlined icon-fill" aria-hidden="true">verified</span>
            {t('detail.resolution')}
          </h3>
          {issue.resolutionNote && <p className="whitespace-pre-wrap break-words text-sm text-on-surface">{issue.resolutionNote}</p>}
          {resolutionMedia.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {resolutionMedia.map((url, i) => (
                <MediaThumb key={url + i} url={url} label={t('detail.evidenceOpen', 'Open evidence {n}', { n: i + 1 })} onOpen={setLightbox} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="no-print panel-card space-y-3 p-4" aria-label={t('ldr.actions')}>
        <h3 className="font-display text-base font-bold text-navy">{t('ldr.actions')}</h3>
        {oversight ? (
          <p className="inline-flex items-center gap-1 rounded-full bg-navy-soft px-3 py-1.5 text-sm font-semibold text-navy" data-testid="oversight-pill">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">visibility</span>
            {t('ldr.oversight')}
          </p>
        ) : archived ? (
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-archived">
            <StatusBadge status="Archived" size="md" />
            {issue.satisfactionRating ? <StarRating value={issue.satisfactionRating} readOnly /> : null}
          </div>
        ) : solved ? (
          <p className="inline-flex items-center gap-1 rounded-full bg-success-container px-3 py-1.5 text-sm font-semibold text-on-success-container" data-testid="awaiting-confirmation">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }} aria-hidden="true">hourglass_top</span>
            {t('ldr.awaiting')}
          </p>
        ) : (
          <div>
            <label htmlFor="leader-status" className="form-label-brand">{t('ldr.changeStatus')}</label>
            <select
              id="leader-status"
              value={issue.status}
              disabled={statusBusy}
              onChange={(e) => changeStatus(e.target.value)}
              className="form-input-brand py-2 text-base sm:max-w-xs"
            >
              <option value={issue.status}>{t(STATUS_KEY[issue.status], issue.status)}</option>
              {targets.map((s) => <option key={s} value={s}>{t(STATUS_KEY[s], s)}</option>)}
            </select>
          </div>
        )}

        {!closed && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModal('escalate')} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-danger px-4 text-sm font-bold text-danger hover:bg-danger-container">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">arrow_upward</span>
              {t('common.escalate')}
            </button>
          </div>
        )}
        {!closed && canDelegate(user.role) && (
          <DelegateControl issue={issue} subordinates={subordinates} loadError={subsError} onDone={onChanged} />
        )}
      </section>

      <section className="panel-card space-y-3 p-4" aria-label={t('ldr.timeline')}>
        <h3 className="font-display text-base font-bold text-navy">{t('ldr.timeline')}</h3>
        <div className="max-h-96 overflow-y-auto pr-1">
          <LeaderTimeline notes={issue.notes ?? []} />
        </div>
        {archived ? (
          <p className="no-print rounded-xl bg-surface-container-high px-3 py-2 text-sm text-on-surface-variant">{t('ldr.commentsClosed')}</p>
        ) : (
          <form onSubmit={sendNote} className="no-print space-y-2">
            <label htmlFor="leader-note" className="form-label-brand">{t('ldr.addNote')}</label>
            <textarea id="leader-note" rows={2} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} className="form-input-brand resize-none" disabled={sending} />
            {noteError && <p role="alert" className="text-sm font-semibold text-danger">{noteError}</p>}
            <button type="submit" disabled={sending || !draft.trim()} className="btn-primary w-full sm:w-auto">
              {sending ? t('common.saving') : t('ldr.send')}
            </button>
          </form>
        )}
      </section>

      {modal === 'escalate' && (
        <EscalateModal issue={issue} onClose={() => setModal('')} onDone={afterEscalate} />
      )}
      {(modal === 'Solved' || modal === 'Pending') && (
        <StatusChangeModal issue={issue} target={modal} onClose={() => setModal('')} onDone={() => { setModal(''); onChanged(); }} />
      )}
      <MediaLightbox url={lightbox} onClose={() => setLightbox('')} />
    </article>
  );
}
