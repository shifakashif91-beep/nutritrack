export function Input({ label, error, hint, className = '', id, ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-[var(--nt-muted)]">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-xl border bg-[var(--nt-secondary)] px-3.5 py-2.5 text-sm text-[var(--nt-text)] placeholder:text-[var(--nt-muted)]/60 outline-none transition-colors ${
          error
            ? 'border-rose-500/70 focus:border-rose-400'
            : 'border-[var(--nt-border)] focus:border-nt-accent'
        } ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-[11px] text-[var(--nt-muted)]">{hint}</p>}
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}

export function Select({ label, error, className = '', children, id, ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-[var(--nt-muted)]">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`w-full rounded-xl border bg-[var(--nt-secondary)] px-3.5 py-2.5 text-sm text-[var(--nt-text)] outline-none transition-colors ${
          error
            ? 'border-rose-500/70 focus:border-rose-400'
            : 'border-[var(--nt-border)] focus:border-nt-accent'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
