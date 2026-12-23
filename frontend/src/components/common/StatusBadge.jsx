import { useLanguage } from '../../context/LanguageContext';

const STATUS_CONFIG = {
  pending: { labelKey: 'status.pending', label: 'Pending', icon: 'schedule', cls: 'bg-warning-container text-on-warning-container border-amber-300' },
  'in progress': { labelKey: 'status.inProgress', label: 'In Progress', icon: 'autorenew', cls: 'bg-blue-100 text-blue-900 border-blue-300' },
  'reported to higher level': { labelKey: 'status.reported', label: 'Reported to Higher Level', icon: 'arrow_upward', cls: 'bg-purple-100 text-purple-900 border-purple-300' },
  solved: { labelKey: 'status.solved', label: 'Solved', icon: 'check_circle', cls: 'bg-success-container text-on-success-container border-emerald-400' },
  archived: { labelKey: 'status.archived', label: 'Archived', icon: 'inventory_2', cls: 'bg-archived-container text-archived border-slate-300' },
};

const UNKNOWN = { labelKey: 'status.unknown', label: 'Unknown', icon: 'help', cls: 'bg-slate-100 text-slate-700 border-slate-300' };

/** Icon + text + color, never color alone. Props unchanged: `status`, `size` ('sm' | 'md'). */
export default function StatusBadge({ status = '', size = 'sm' }) {
  const { t } = useLanguage();
  const config = STATUS_CONFIG[String(status).toLowerCase().trim()] ?? UNKNOWN;
  const label = t(config.labelKey, config.label);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold ${config.cls} ${size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'}`}
      aria-label={label}
    >
      <span className="material-symbols-outlined icon-fill" style={{ fontSize: size === 'md' ? '16px' : '14px' }} aria-hidden="true">{config.icon}</span>
      {label}
    </span>
  );
}
