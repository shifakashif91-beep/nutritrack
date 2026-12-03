export function Badge({ children, variant = 'default', className = '' }) {
  const styles = {
    default: 'bg-[var(--nt-elevated)] text-[var(--nt-muted)] border-[var(--nt-border)]',
    accent: 'bg-nt-accent/15 text-nt-mint border-nt-accent/30',
    info: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    warn: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    danger: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SourceBadge({ source, isDemoData }) {
  if (source === 'openfoodfacts') return <Badge variant="info">Open Food Facts</Badge>;
  if (source === 'usda') return <Badge variant="info">USDA FoodData</Badge>;
  if (source === 'cnf') return <Badge variant="info">Health Canada CNF</Badge>;
  if (source === 'apininjas') return <Badge variant="info">API Ninjas</Badge>;
  if (source === 'custom') return <Badge variant="accent">My Custom</Badge>;
  if (source === 'admin') return <Badge variant="accent">Verified DB</Badge>;
  if (source === 'seed' || isDemoData) return <Badge variant="warn">Seed / Demo</Badge>;
  return <Badge>{source || 'Database'}</Badge>;
}
