import { useState, useEffect } from 'react';
import { Search, Plus, Utensils, Loader2, Globe } from 'lucide-react';
import { SourceBadge } from './ui/Badge';
import { Button } from './ui/Button';
import { FOOD_CATEGORIES } from '../utils/nutritionCalculator';
import api, { getApiErrorMessage } from '../services/api';

export function FoodSearchPanel({
  onSelectFood,
  onCreateCustomClick,
  actionLabel = 'Add',
  initialQuery = '',
  compact = false,
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState('All');
  const [source, setSource] = useState('all');
  const [foods, setFoods] = useState([]);
  const [externalStatus, setExternalStatus] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get('/nutrition/search', {
          params: {
            q: query,
            category,
            source,
            includeExternal: query.trim().length >= 2 ? 'true' : 'false',
          },
        });
        if (!active) return;
        setFoods(data.foods || []);
        setExternalStatus(data.externalStatus || []);
      } catch (err) {
        if (!active) return;
        setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, source]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--nt-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chicken, egg, milk, roti, or USDA / Health Canada / Open Food Facts..."
            className="w-full rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] pl-10 pr-4 py-2.5 text-sm text-[var(--nt-text)] placeholder:text-[var(--nt-muted)]/60 outline-none focus:border-nt-accent"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-2.5 text-sm text-[var(--nt-text)] outline-none focus:border-nt-accent"
        >
          <option value="All">All Categories</option>
          {FOOD_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-2.5 text-sm text-[var(--nt-text)] outline-none focus:border-nt-accent"
        >
          <option value="all">All Sources</option>
          <option value="local">Database & Seed</option>
          <option value="custom">My Custom Only</option>
          <option value="usda">USDA FoodData</option>
          <option value="cnf">Health Canada (CNF)</option>
          <option value="openfoodfacts">Open Food Facts</option>
        </select>
        {onCreateCustomClick && (
          <Button variant="secondary" onClick={onCreateCustomClick} className="shrink-0">
            <Plus className="h-4 w-4" />
            Custom
          </Button>
        )}
      </div>

      {externalStatus.some((s) => s.status === 'unavailable') && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <Globe className="h-4 w-4 shrink-0" />
          <span>
            Unavailable:{' '}
            {externalStatus
              .filter((s) => s.status === 'unavailable')
              .map((s) => s.provider)
              .join(', ')}
            . Showing available database &amp; API results.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className={`space-y-2 overflow-y-auto pr-1 ${compact ? 'max-h-72' : 'max-h-[540px]'}`}>
        {loading && (
          <div className="flex items-center justify-center py-8 text-sm text-[var(--nt-muted)] gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-nt-accent" />
            Searching local database, USDA, Health Canada CNF &amp; Open Food Facts...
          </div>
        )}

        {!loading && foods.length === 0 && (
          <div className="rounded-xl border border-dashed border-[var(--nt-border)] p-6 text-center text-sm text-[var(--nt-muted)]">
            No matching foods found. Try a broader term or create a custom ingredient.
          </div>
        )}

        {!loading &&
          foods.map((food, idx) => {
            const n = food.nutritionPerBase || {};
            return (
              <div
                key={food._id || `${food.source}-${food.externalId}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3 hover:border-nt-accent/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {food.imageUrl ? (
                    <img
                      src={food.imageUrl}
                      alt={food.name}
                      className="h-11 w-11 rounded-lg object-cover border border-[var(--nt-border)] shrink-0 bg-[var(--nt-elevated)]"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--nt-elevated)] text-nt-accent shrink-0">
                      <Utensils className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-[var(--nt-text)] truncate">{food.name}</p>
                      <SourceBadge source={food.source} isDemoData={food.isDemoData} />
                    </div>
                    <p className="text-xs text-[var(--nt-muted)] truncate mt-0.5">
                      {food.category}
                      {food.brand ? ` • ${food.brand}` : ''} • per {food.baseQuantity}
                      {food.baseUnit}
                      {food.servings?.[0] ? ` • ${food.servings[0].label}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-nt-mint font-semibold">{n.calories} kcal</span>
                    <span className="text-[var(--nt-muted)]">P {n.protein}g</span>
                    <span className="text-[var(--nt-muted)]">C {n.carbs}g</span>
                    <span className="text-[var(--nt-muted)]">F {n.fat}g</span>
                  </div>
                  <Button size="sm" onClick={() => onSelectFood(food)}>
                    <Plus className="h-3.5 w-3.5" />
                    {actionLabel}
                  </Button>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
