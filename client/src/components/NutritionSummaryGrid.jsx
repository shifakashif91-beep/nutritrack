import { NUTRIENT_META } from '../utils/nutritionCalculator';

export function NutritionSummaryGrid({ nutrition = {}, compact = false }) {
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2 sm:grid-cols-5 lg:grid-cols-5' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}>
      {NUTRIENT_META.map((item) => {
        const rawVal =
          item.key === 'totalSugar'
            ? nutrition.totalSugar ?? nutrition.sugar
            : nutrition[item.key];
        const isUnknown = item.key === 'addedSugar' && (rawVal === null || rawVal === undefined);
        return (
          <div
            key={item.key}
            className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-2.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-[11px] font-medium text-[var(--nt-muted)] truncate">{item.label}</span>
            </div>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--nt-text)]">
              {isUnknown ? (
                <span className="text-xs font-normal text-[var(--nt-muted)]">Unknown</span>
              ) : (
                <>
                  {rawVal ?? 0}
                  <span className="ml-1 text-[11px] font-normal text-[var(--nt-muted)]">{item.unit}</span>
                </>
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
