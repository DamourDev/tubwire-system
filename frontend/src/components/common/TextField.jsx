/** Labelled input with leading icon, inline error and optional trailing control. */
export default function TextField({ id, label, icon, error, trailing, className = '', ...input }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-sm font-semibold text-on-surface" htmlFor={id}>{label}</label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">{icon}</span>
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-lg border bg-surface py-2.5 text-sm text-on-surface transition focus:outline-none focus:ring-2 ${icon ? 'pl-10' : 'pl-3'} ${trailing ? 'pr-10' : 'pr-3'} ${error ? 'border-danger focus:ring-danger/25' : 'border-outline-variant focus:border-navy focus:ring-navy/20'}`}
          {...input}
        />
        {trailing && <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
          <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">error</span>
          {error}
        </p>
      )}
    </div>
  );
}
