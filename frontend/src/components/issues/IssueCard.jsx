import { useState } from 'react';
import StatusBadge from '../common/StatusBadge';
import SlaBadge from '../common/SlaBadge';
import { useLanguage } from '../../context/LanguageContext';
import { resolveMediaUrl, isVideoUrl } from '../../utils/media';
import useLocationNames, { issueMedia } from './useLocationNames';

const CATEGORY_ICONS = { Water: 'water_drop', Road: 'add_road', Electricity: 'bolt', Security: 'shield', 'Social Welfare': 'volunteer_activism' };

const commentCount = (issue) =>
  (issue.notes ?? []).filter((n) => !n.kind || n.kind === 'comment').length;

/**
 * Citizen report card. `onClick` opens the report; on Solved cards the amber decision bar
 * offers `onConfirm(issue)` and `onReEscalate(issue)` (a missing handler hides its button).
 */
export default function IssueCard({ issue, onReEscalate, onConfirm, onClick }) {
  const { t } = useLanguage();
  const [thumbFailed, setThumbFailed] = useState(false);
  const names = useLocationNames(issue?.locationPath);
  if (!issue) return null;

  const { title = '', category = '', status = '', createdAt, trackingId, isAnonymous, upvoteCount = 0 } = issue;
  const thumb = issueMedia(issue).find((u) => !isVideoUrl(u, issue.mediaType === 'video' ? 'video' : undefined));
  const crumb = names.length ? names.slice(-3).join(' › ') : t('card.noLocation');
  const solved = String(status).toLowerCase() === 'solved';
  const open = () => onClick?.(issue);

  return (
    <article className="overflow-hidden rounded-2xl border border-outline-variant bg-white shadow-card" aria-label={`${trackingId ?? ''} ${title}`.trim()}>
      <div
        className={`flex gap-3 p-3 sm:p-4 ${onClick ? 'cursor-pointer hover:bg-surface-container-lowest' : ''}`}
        onClick={open}
        role={onClick ? 'link' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={onClick ? t('card.open', 'Open report {id}', { id: trackingId ?? title }) : undefined}
        onKeyDown={onClick ? (e) => e.key === 'Enter' && open() : undefined}
      >
        {thumb && !thumbFailed ? (
          <img src={resolveMediaUrl(thumb)} alt="" onError={() => setThumbFailed(true)} className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy sm:h-20 sm:w-20" title={thumbFailed ? t('card.thumbBroken') : undefined}>
            <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">
              {thumbFailed ? 'broken_image' : (CATEGORY_ICONS[category] ?? 'report')}
            </span>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {trackingId && <span className="font-mono text-xs font-bold text-navy">{trackingId}</span>}
            <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold text-on-surface-variant">{category}</span>
            {isAnonymous && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-navy">
                <span className="material-symbols-outlined" style={{ fontSize: '12px' }} aria-hidden="true">visibility_off</span>
                {t('card.anonymous')}
              </span>
            )}
          </div>
          <h2 className="mt-1 line-clamp-2 break-words text-base font-semibold text-on-background">{title}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={status} />
            <SlaBadge status={status} createdAt={createdAt} />
          </div>
          <p className="mt-2 flex items-center gap-1 truncate text-xs text-on-surface-variant">
            <span className="material-symbols-outlined shrink-0" style={{ fontSize: '14px' }} aria-hidden="true">location_on</span>
            <span className="truncate">{crumb}</span>
          </p>
          <div className="mt-1 flex items-center gap-4 text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-1" title={t('card.upvotes', '{n} upvotes', { n: upvoteCount })}>
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">thumb_up</span>
              {upvoteCount}
              <span className="sr-only">{t('card.upvotes', '{n} upvotes', { n: upvoteCount })}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">chat_bubble</span>
              {commentCount(issue)}
              <span className="sr-only">{t('card.comments', '{n} comments', { n: commentCount(issue) })}</span>
            </span>
          </div>
        </div>
      </div>

      {solved && (onConfirm || onReEscalate) && (
        <div className="border-t border-amber-300 bg-warning-container px-3 py-3 sm:px-4" data-testid="decision-bar">
          <p className="text-sm font-bold text-on-warning-container">{t('card.decision.title')}</p>
          <p className="text-xs text-on-warning-container/80">{t('card.decision.sub')}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {onConfirm && (
              <button type="button" onClick={() => onConfirm(issue)} className="btn-cta flex-1 whitespace-nowrap">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">task_alt</span>
                {t('card.confirm')}
              </button>
            )}
            {onReEscalate && (
              <button type="button" onClick={() => onReEscalate(issue)} className="btn-secondary flex-1 whitespace-nowrap border-amber-400 bg-white">
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">arrow_upward</span>
                {t('card.reEscalate')}
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
