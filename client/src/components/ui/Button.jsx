export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-nt-accent text-[#06140E] font-semibold hover:bg-nt-accentHover shadow-glow disabled:opacity-50',
    secondary:
      'bg-[var(--nt-elevated)] text-[var(--nt-text)] border border-[var(--nt-border)] hover:border-nt-accent/40 hover:bg-nt-accent/10 disabled:opacity-50',
    ghost:
      'bg-transparent text-[var(--nt-muted)] hover:text-[var(--nt-text)] hover:bg-[var(--nt-elevated)] disabled:opacity-50',
    danger:
      'bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 disabled:opacity-50',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm rounded-xl gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
