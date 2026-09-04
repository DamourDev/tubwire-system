const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border border-amber-200/50',
    dot: 'bg-amber-500',
    icon: null,
  },
  'in progress': {
    label: 'In Progress',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    border: 'border border-blue-200/50',
    dot: 'bg-blue-500',
    icon: 'sync',
    spin: true,
  },
  'reported to higher level': {
    label: 'Escalated',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    border: 'border border-purple-200/50',
    dot: 'bg-purple-500',
    icon: 'arrow_upward',
  },
  solved: {
    label: 'Solved',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border border-emerald-200/50',
    dot: 'bg-emerald-500',
    icon: 'check_circle',
  },
};

const DEFAULT_CONFIG = {
  label: 'Unknown',
  bg: 'bg-slate-50',
  text: 'text-slate-600',
  border: 'border border-slate-200',
  dot: 'bg-slate-400',
  icon: null,
};

export default function StatusBadge({ status = '', size = 'sm' }) {
  const key = status.toLowerCase().trim();
  const config = STATUS_CONFIG[key] ?? DEFAULT_CONFIG;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${config.bg} ${config.text} ${config.border} ${size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'}`}
      aria-label={`Status: ${config.label}`}
    >
      {config.icon ? (
        <span className={`material-symbols-outlined ${size === 'md' ? 'text-base' : 'text-sm'} ${config.spin ? 'animate-spin' : ''}`} style={{ fontSize: size === 'md' ? '16px' : '14px' }}>
          {config.icon}
        </span>
      ) : (
        <span className={`h-2 w-2 shrink-0 rounded-full ${config.dot}`} />
      )}
      {config.label}
    </span>
  );
}
