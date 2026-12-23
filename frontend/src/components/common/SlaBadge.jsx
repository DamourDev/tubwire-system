import { useLanguage } from '../../context/LanguageContext';

const DAY_MS = 86400000;
const THRESHOLDS = { pending: 3, 'in progress': 7 };

const daysSince = (date) => Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / DAY_MS));

/**
 * Days an open issue has waited. Pending > 3d or In Progress > 7d turns amber,
 * and red once the wait doubles the limit. Solved/Archived render nothing.
 */
export default function SlaBadge({ status = '', createdAt, className = '' }) {
  const { t } = useLanguage();
  const key = String(status).toLowerCase().trim();
  if (key === 'solved' || key === 'archived' || !createdAt) return null;

  const days = daysSince(createdAt);
  const limit = THRESHOLDS[key];
  const overdue = limit !== undefined && days > limit;
  const severe = overdue && days > limit * 2;

  const cls = severe
    ? 'bg-danger-container text-on-danger-container border-red-300'
    : overdue
      ? 'bg-warning-container text-on-warning-container border-amber-300'
      : 'bg-slate-100 text-slate-700 border-slate-300';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${cls} ${className}`}>
      <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">{overdue ? 'warning' : 'hourglass_empty'}</span>
      {overdue ? t('sla.overdue', 'Overdue {n}d', { n: days }) : t('sla.waiting', 'Waiting {n}d', { n: days })}
    </span>
  );
}
