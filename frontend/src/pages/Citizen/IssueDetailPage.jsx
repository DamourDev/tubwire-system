/**
 * IssueDetailPage — one report: header, evidence, leader resolution, the citizen's
 * confirm / re-escalate decision, the activity timeline and the comment composer.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import AppShell from '../../components/layout/AppShell';
import StatusBadge from '../../components/common/StatusBadge';
import SlaBadge from '../../components/common/SlaBadge';
import EmptyState from '../../components/common/EmptyState';
import MediaLightbox from '../../components/common/MediaLightbox';
import Skeleton from '../../components/common/Skeleton';
import StarRating from '../../components/issues/StarRating';
import ConfirmArchiveModal from '../../components/issues/ConfirmArchiveModal';
import useLocationNames, { depthOf, issueMedia } from '../../components/issues/useLocationNames';
import { resolveMediaUrl, isVideoUrl } from '../../utils/media';
import ReEscalateModal from './ReEscalateModal';

const PUBLIC_CATEGORIES = ['Water', 'Road', 'Electricity'];
const OPEN_STATUSES = ['Pending', 'In Progress', 'Reported to Higher Level'];

const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a) === String(b);

function MediaThumb({ url, label, onOpen }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const video = isVideoUrl(url);
  return (
    <button
      type="button"
      onClick={() => onOpen(url)}
      aria-label={label}
      className="relative aspect-square overflow-hidden rounded-xl border border-outline-variant bg-surface-container-high"
    >
      {failed ? (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-xs text-on-surface-variant">
          <span className="material-symbols-outlined" aria-hidden="true">broken_image</span>
          {t('media.broken')}
        </span>
      ) : video ? (
        <>
          <video src={resolveMediaUrl(url)} muted preload="metadata" onError={() => setFailed(true)} className="h-full w-full object-cover" />
          <span className="material-symbols-outlined icon-fill absolute inset-0 m-auto h-fit w-fit rounded-full bg-black/55 p-1 text-white" aria-hidden="true">play_arrow</span>
        </>
      ) : (
        <img src={resolveMediaUrl(url)} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      )}
    </button>
  );
}

function TimelineEntry({ note, isMe }) {
  const { t, lang } = useLanguage();
  const stamp = note.timestamp || note.createdAt;
  const when = stamp ? new Date(stamp).toLocaleString(lang === 'rw' ? 'rw-RW' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const text = note.textNote || note.content;
  const kind = note.kind || 'comment';

  if (kind === 'system') {
    return (
      <li className="flex justify-center">
        <p className="max-w-full rounded-full bg-surface-container-high px-3 py-1 text-center text-xs text-on-surface-variant">
          {text} <span className="opacity-70">· {when}</span>
        </p>
      </li>
    );
  }
  if (kind === 'resolution' || kind === 'escalation') {
    const resolved = kind === 'resolution';
    return (
      <li className={`rounded-xl border-l-4 p-3 ${resolved ? 'border-emerald-600 bg-success-container/60' : 'border-amber-500 bg-warning-container'}`}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }} aria-hidden="true">{resolved ? 'check_circle' : 'arrow_upward'}</span>
          <span>{note.authorName}{note.authorRole ? ` · ${note.authorRole}` : ''}</span>
          {kind === 'escalation' && note.reasonCode && (
            <span className="rounded-full bg-white/70 px-2 py-0.5">{t(`esc.reason.${note.reasonCode}`, note.reasonCode)}</span>
          )}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-on-surface">{text}</p>
        <p className="mt-1 text-[11px] opacity-70">{when}</p>
      </li>
    );
  }
  return (
    <li className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] rounded-2xl px-3 py-2 ${isMe ? 'rounded-tr-sm bg-navy text-white' : 'rounded-tl-sm bg-surface-container-high text-on-surface'}`}>
        <p className="text-xs font-bold opacity-90">
          {isMe ? t('detail.you') : `${note.authorName}${note.authorRole ? ` · ${note.authorRole}` : ''}`}
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{text}</p>
        <p className="mt-1 text-right text-[10px] opacity-70">{when}</p>
      </div>
    </li>
  );
}

export default function IssueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();

  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ key: '', issue: null, status: 0 });
  const [lightbox, setLightbox] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [vote, setVote] = useState({ id: '', upvoted: null, count: null, busy: false });

  const key = `${id}|${tick}`;
  const loading = state.key !== key;
  const issue = loading ? null : state.issue;
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    api.get(`/issues/${id}`)
      .then(({ data }) => { if (!cancelled) setState({ key, issue: data?.data?.issue ?? null, status: 200 }); })
      .catch((err) => { if (!cancelled) setState({ key, issue: null, status: err.response?.status ?? 0 }); });
    return () => { cancelled = true; };
  }, [id, key]);

  const names = useLocationNames(issue?.locationPath);
  const userId = user?.id ?? user?._id;
  const isCitizen = user?.role === 'Citizen';
  const isAuthor = Boolean(issue) && isCitizen && sameId(issue.citizenId?._id ?? issue.citizenId, userId);

  const canVote = Boolean(issue) && isCitizen && !isAuthor && !issue.isAnonymous
    && PUBLIC_CATEGORIES.includes(issue.category) && OPEN_STATUSES.includes(issue.status);

  // The issue view hides upvoter ids, so read our own vote from the nearby list when possible.
  const voteCode = issue?.locationPath?.length >= 3 ? issue.locationPath[issue.locationPath.length - 1] : '';
  const issueId = issue?._id;
  useEffect(() => {
    if (!canVote || !voteCode || !issueId) return undefined;
    let cancelled = false;
    api.get('/issues/nearby-open', { params: { category: issue.category, locationCode: voteCode } })
      .then(({ data }) => {
        const mine = (data?.data?.issues ?? []).find((x) => x._id === issueId);
        if (!cancelled && mine) setVote((v) => (v.id === issueId && v.upvoted !== null ? v : { id: issueId, upvoted: mine.hasUpvoted, count: mine.upvoteCount, busy: false }));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [canVote, voteCode, issueId, issue?.category]);

  const voted = vote.id === issueId ? vote : { upvoted: null, count: null, busy: false };
  const upvoteCount = voted.count ?? issue?.upvoteCount ?? 0;

  const toggleVote = async () => {
    if (voted.busy) return;
    setVote({ ...voted, id: issueId, busy: true });
    try {
      const { data } = await api.post(`/issues/${issueId}/upvote`);
      setVote({ id: issueId, upvoted: data?.data?.upvoted ?? null, count: data?.data?.upvoteCount ?? upvoteCount, busy: false });
    } catch (err) {
      setVote({ ...voted, id: issueId, busy: false });
      const status = err.response?.status;
      toast.error(status === 403 ? t('detail.meTooForbidden') : status === 409 ? t('detail.meTooConflict') : (err.response?.data?.message ?? t('wiz.dup.failed')));
      if (status === 409) reload();
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(issue.trackingId);
      toast.success(t('detail.copied'));
    } catch {
      toast.error(t('detail.copyFailed'));
    }
  };

  const sendNote = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await api.post(`/issues/${id}/notes`, { textNote: text });
      setDraft('');
      reload();
    } catch (err) {
      toast.error(err.response?.data?.message ?? t('detail.noteFailed'));
    } finally {
      setSending(false);
    }
  };

  const backPath = isCitizen ? '/dashboard' : user?.role === 'Admin' ? '/admin' : '/leader';
  const shellTitle = issue?.trackingId ?? t('detail.title');

  if (loading) {
    return <AppShell title={t('detail.title')}><Skeleton variant="detail" /></AppShell>;
  }

  if (!issue) {
    const status = state.status;
    const [title, body, icon] = status === 403
      ? [t('detail.forbidden.title'), t('detail.forbidden.body'), 'lock']
      : status === 404 || status === 400
        ? [t('detail.notFound.title'), t('detail.notFound.body'), 'search_off']
        : [t('detail.error.title'), '', 'cloud_off'];
    return (
      <AppShell title={t('detail.title')}>
        <EmptyState
          icon={icon}
          title={title}
          description={body}
          actionLabel={status === 403 || status === 404 || status === 400 ? t('detail.backToList') : t('common.retry')}
          onAction={status === 403 || status === 404 || status === 400 ? () => navigate(backPath) : reload}
        />
      </AppShell>
    );
  }

  const targetDepth = depthOf(issue.targetJurisdictionLevel) || issue.locationPath?.length || 0;
  const targetName = names[targetDepth - 1];
  const media = issueMedia(issue);
  const resolutionMedia = issue.resolutionMediaUrls ?? [];
  const hasResolution = Boolean(issue.resolutionNote) || resolutionMedia.length > 0;
  const archived = issue.status === 'Archived';
  const notes = issue.notes ?? [];

  return (
    <AppShell title={shellTitle}>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="min-w-0 space-y-4 lg:col-span-3">
          {/* Header */}
          <section className="panel-card space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-navy" data-testid="tracking-id">{issue.trackingId}</span>
              {issue.trackingId && (
                <button type="button" onClick={copyId} aria-label={t('detail.copy')} title={t('detail.copy')} className="flex h-9 w-9 items-center justify-center rounded-full text-navy hover:bg-navy-soft">
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">content_copy</span>
                </button>
              )}
              {issue.isAnonymous && (
                <span className="inline-flex items-center gap-1 rounded-full bg-navy-soft px-2 py-0.5 text-xs font-semibold text-navy">
                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">visibility_off</span>
                  {t('detail.anonymous')}
                </span>
              )}
            </div>
            <h2 className="break-words font-display text-xl font-bold text-on-background">{issue.title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-semibold text-on-surface-variant">{issue.category}</span>
              <StatusBadge status={issue.status} />
              <SlaBadge status={issue.status} createdAt={issue.createdAt} />
              {issue.reEscalationCount > 0 && (
                <span className="rounded-full bg-warning-container px-2.5 py-1 text-xs font-semibold text-on-warning-container">{t('detail.reEscalated', 'Re-escalated {n}x', { n: issue.reEscalationCount })}</span>
              )}
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.target')}</dt>
                <dd className="font-semibold text-on-surface">{targetDepth ? t(`tier.${targetDepth}`) : ''}{targetName ? `: ${targetName}` : ''}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{t('detail.location')}</dt>
                <dd className="text-on-surface">{names.length ? names.join(' › ') : '…'}</dd>
              </div>
            </dl>
            {(canVote || upvoteCount > 0) && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant" data-testid="upvote-count">
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">thumb_up</span>
                  {t('detail.upvotes', '{n} upvotes', { n: upvoteCount })}
                </span>
                {canVote && (
                  <button
                    type="button"
                    onClick={toggleVote}
                    disabled={voted.busy}
                    aria-pressed={voted.upvoted === true}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-4 text-sm font-bold ${voted.upvoted ? 'border-navy bg-navy text-white' : 'border-navy text-navy hover:bg-navy-soft'}`}
                  >
                    {voted.upvoted ? t('detail.meTooDone') : t('detail.meToo')}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Description + evidence */}
          <section className="panel-card space-y-3 p-4 sm:p-5">
            <h3 className="font-display text-base font-bold text-navy">{t('detail.description')}</h3>
            <p className="whitespace-pre-wrap break-words text-sm text-on-surface">{issue.description}</p>
            {media.length > 0 && (
              <>
                <h3 className="pt-1 font-display text-base font-bold text-navy">{t('detail.evidence')}</h3>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {media.map((url, i) => (
                    <MediaThumb key={url + i} url={url} label={t('detail.evidenceOpen', 'Open evidence {n}', { n: i + 1 })} onOpen={setLightbox} />
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Resolution */}
          {hasResolution && (
            <section className="space-y-3 rounded-2xl border-2 border-emerald-500 bg-success-container/50 p-4 sm:p-5" data-testid="resolution-card">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-success">
                <span className="material-symbols-outlined icon-fill" aria-hidden="true">verified</span>
                {t('detail.resolution')}
              </h3>
              {issue.resolutionNote && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-success">{t('detail.resolutionBy')}</p>
                  <p className="whitespace-pre-wrap break-words text-sm text-on-surface">{issue.resolutionNote}</p>
                </div>
              )}
              {resolutionMedia.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-success">{t('detail.resolutionPhotos')}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {resolutionMedia.map((url, i) => (
                      <MediaThumb key={url + i} url={url} label={t('detail.evidenceOpen', 'Open evidence {n}', { n: i + 1 })} onOpen={setLightbox} />
                    ))}
                  </div>
                </div>
              )}
              {archived && issue.satisfactionRating && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-on-surface">{t('detail.rating')}</span>
                  <StarRating value={issue.satisfactionRating} readOnly size={22} />
                </div>
              )}
            </section>
          )}

          {/* Citizen decision */}
          {isAuthor && issue.status === 'Solved' && (
            <section className="rounded-2xl border-2 border-amber-400 bg-warning-container p-4 sm:p-5" data-testid="decision-panel">
              <h3 className="font-display text-base font-bold text-on-warning-container">{t('detail.decision.title')}</h3>
              <p className="text-sm text-on-warning-container/80">{t('detail.decision.sub')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => setConfirmOpen(true)} className="btn-cta flex-1">
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">task_alt</span>
                  {t('card.confirm')}
                </button>
                <button type="button" onClick={() => setEscalateOpen(true)} className="btn-secondary flex-1 border-amber-400 bg-white">
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">arrow_upward</span>
                  {t('card.reEscalate')}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Timeline */}
        <section className="panel-card flex min-w-0 flex-col p-4 sm:p-5 lg:col-span-2" aria-label={t('detail.timeline')}>
          <h3 className="font-display text-base font-bold text-navy">{t('detail.timeline')}</h3>
          {notes.length === 0 ? (
            <p className="py-6 text-center text-sm text-on-surface-variant">{t('detail.noActivity')}</p>
          ) : (
            <ol className="mt-3 space-y-3" data-testid="timeline">
              {notes.map((note, i) => (
                <TimelineEntry
                  key={note._id ?? i}
                  note={note}
                  isMe={sameId(note.authorId, userId) || (!note.authorId && note.authorName === user?.name && note.authorRole === user?.role)}
                />
              ))}
            </ol>
          )}

          {archived ? (
            <p className="mt-4 rounded-xl bg-surface-container-high px-3 py-2 text-sm text-on-surface-variant">{t('detail.archivedNotice')}</p>
          ) : (
            <form onSubmit={sendNote} className="mt-4 flex gap-2 border-t border-outline-variant pt-3">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label={t('detail.compose')}
                placeholder={t('detail.composePh')}
                maxLength={1000}
                className="form-input-brand !rounded-full !py-2 !text-sm"
              />
              <button type="submit" disabled={sending || !draft.trim()} className="btn-primary shrink-0 !rounded-full" aria-label={t('detail.send')}>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">send</span>
              </button>
            </form>
          )}
        </section>
      </div>

      <p className="mt-4 text-sm">
        <Link to={backPath} className="font-semibold text-navy underline">{t('detail.backToList')}</Link>
      </p>

      <MediaLightbox url={lightbox} onClose={() => setLightbox('')} />
      {confirmOpen && <ConfirmArchiveModal issue={issue} onClose={() => setConfirmOpen(false)} onDone={reload} />}
      {escalateOpen && <ReEscalateModal issue={issue} onClose={() => setEscalateOpen(false)} onDone={reload} />}
    </AppShell>
  );
}
