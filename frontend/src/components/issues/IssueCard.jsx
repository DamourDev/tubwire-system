import StatusBadge from '../common/StatusBadge';

const CATEGORY_ICONS = {
  water: 'water_drop',
  road: 'add_road',
  lighting: 'lightbulb',
  sanitation: 'delete',
  environment: 'park',
  public_safety: 'shield',
  infrastructure: 'construction',
  default: 'report',
};

function getIcon(category = '') {
  const key = category.toLowerCase();
  return CATEGORY_ICONS[key] ?? CATEGORY_ICONS.default;
}

function timeAgo(dateStr) {
  if (!dateStr) return 'Recently';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins || 1} min${mins !== 1 ? 's' : ''} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs !== 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

export default function IssueCard({ issue, onReEscalate, onClick }) {
  const {
    title = 'Untitled Issue',
    category = 'default',
    status = 'pending',
    description = '',
    createdAt,
    location,
    mediaUrl,
  } = issue ?? {};

  const isSolved = status.toLowerCase() === 'solved';
  const locationLabel = location?.village
    ? `${location.village}, ${location.sector || ''}`
    : location?.sector || location?.district || 'Location unavailable';

  return (
    <article
      className="overflow-hidden rounded-xl border border-outline-variant bg-card p-4 shadow-card hover:border-brand/30 transition-colors"
      aria-label={`Issue: ${title}, Status: ${status}`}
    >
      <div
        className="flex cursor-pointer items-start gap-3"
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      >
        {mediaUrl ? (
          <img src={mediaUrl} alt={title} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-variant text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>
              {getIcon(category)}
            </span>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-on-background">{title}</h2>
              <p className="mt-1 text-sm text-on-surface-variant">{category}</p>
            </div>
            <StatusBadge status={status} />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-on-surface-variant">
            <span>{timeAgo(createdAt)}</span>
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                location_on
              </span>
              {locationLabel}
            </span>
          </div>
        </div>
      </div>

      {description && (
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-on-surface-variant" onClick={onClick}>
          {description}
        </p>
      )}

      {isSolved && (
        <div className="mt-3 border-t border-outline-variant pt-3">
          <button
            id={`re-escalate-${issue?._id ?? issue?.id}`}
            onClick={(e) => { e.stopPropagation(); onReEscalate?.(issue); }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-error-container bg-error-container/20 px-3 py-2 text-sm font-medium text-error transition hover:bg-error-container hover:text-on-error-container"
            aria-label="Unsatisfied with resolution — Re-escalate this issue"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              warning
            </span>
            Resolution unsatisfactory? Escalate to next level.
          </button>
        </div>
      )}
    </article>
  );
}
