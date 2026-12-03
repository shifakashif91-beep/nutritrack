export function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-[var(--nt-border)] bg-[var(--nt-card)] p-5 shadow-card transition-all duration-200 ${
        hover ? 'hover:border-nt-accent/40 hover:-translate-y-0.5' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 mb-4 ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-[var(--nt-text)] tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-[var(--nt-muted)] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
