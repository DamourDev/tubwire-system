/** Icon, concise title, short description and an optional primary CTA. */
export default function EmptyState({ icon = 'inbox', title, description, actionLabel, onAction, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-10 text-center ${className}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-navy-soft text-navy">
        <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">{icon}</span>
      </span>
      {title && <h3 className="mt-4 font-display text-lg font-semibold text-on-surface">{title}</h3>}
      {description && <p className="mt-1 max-w-sm text-sm text-on-surface-variant">{description}</p>}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-cta mt-5">{actionLabel}</button>
      )}
    </div>
  );
}
