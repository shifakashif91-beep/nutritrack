export function ProgressBar({
  label,
  value = 0,
  target = 100,
  unit = 'g',
  color = '#37C989',
  showWarningOnExceed = false,
}) {
  const safeTarget = Number(target) > 0 ? Number(target) : 1;
  const rawPct = (Number(value) / safeTarget) * 100;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const exceeded = Number(value) > safeTarget;
  const remaining = Math.max(0, Math.round((safeTarget - Number(value)) * 10) / 10);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--nt-text)]">{label}</span>
        <span className="font-mono tabular-nums text-[var(--nt-muted)]">
          <strong className="text-[var(--nt-text)]">{Math.round(value * 10) / 10}</strong> / {safeTarget} {unit}
          <span className="ml-1.5 text-[11px]">({Math.round(rawPct)}%)</span>
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--nt-elevated)]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${clampedPct}%`,
            backgroundColor: exceeded && showWarningOnExceed ? '#F59E0B' : color,
          }}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-[var(--nt-muted)]">
        {exceeded ? (
          <span className={showWarningOnExceed ? 'text-amber-300' : 'text-nt-mint'}>
            {Math.round((Number(value) - safeTarget) * 10) / 10} {unit} above your set target
          </span>
        ) : (
          <span>
            {remaining} {unit} remaining
          </span>
        )}
      </div>
    </div>
  );
}
