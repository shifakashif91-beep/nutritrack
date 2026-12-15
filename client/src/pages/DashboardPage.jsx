import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Flame,
  Copy,
  Trash2,
  Pencil,
  Droplets,
  Download,
  UtensilsCrossed,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO, shiftDateISO, formatReadableDate, formatShortDate } from '../utils/dateUtils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { EmptyState } from '../components/ui/EmptyState';
import { NutritionSummaryGrid } from '../components/NutritionSummaryGrid';

export function DashboardPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [date, setDate] = useState(getTodayISO());
  const [daily, setDaily] = useState(null);
  const [weekly, setWeekly] = useState([]);
  const [water, setWater] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [dailyRes, weeklyRes, waterRes] = await Promise.all([
        api.get('/nutrition/daily', { params: { date } }),
        api.get('/nutrition/weekly', { params: { endDate: date } }),
        api.get('/water', { params: { date } }),
      ]);
      setDaily(dailyRes.data);
      setWeekly(
        (weeklyRes.data.days || []).map((d) => ({
          ...d,
          label: formatShortDate(d.date),
        }))
      );
      setWater(waterRes.data.currentLog);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [date, addToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDeleteMeal = async (mealId) => {
    try {
      await api.delete(`/meals/${mealId}`);
      addToast('Meal removed from daily log.');
      loadDashboard();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDuplicateMeal = async (mealId) => {
    try {
      await api.post(`/meals/${mealId}/duplicate`, { date });
      addToast('Meal duplicated!');
      loadDashboard();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleQuickWater = async (amountMl) => {
    try {
      const { data } = await api.post('/water', { date, amountMl });
      setWater(data.log);
      addToast(`Added ${amountMl} ml water.`);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleExportCsv = () => {
    const start = shiftDateISO(date, -29);
    window.open(`/api/nutrition/export?startDate=${start}&endDate=${date}`, '_blank');
  };

  const totals = daily?.totals || {};
  const totalRanges = daily?.totalRanges || null;
  const hasEstimated = Boolean(totalRanges?.hasEstimated);
  const formatValOrRange = (key, fallback = 0) => {
    if (!hasEstimated || !totalRanges?.low || !totalRanges?.high) {
      return totals[key] ?? fallback;
    }
    const low = totalRanges.low[key] ?? 0;
    const high = totalRanges.high[key] ?? 0;
    return low === high ? low : `${low}–${high}`;
  };
  const goals = daily?.goals || { calories: 2000, protein: 120, carbs: 250, fat: 65, fibre: 28, addedSugar: 36, sodium: 2300, waterMl: 2500 };
  const meals = daily?.meals || [];

  const calRemaining = Math.round(((goals.calories || 0) - (totals.calories || 0)) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Nutrition Dashboard</h1>
          <p className="text-sm text-[var(--nt-muted)]">{formatReadableDate(date)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card)] p-1">
            <button
              onClick={() => setDate((d) => shiftDateISO(d, -1))}
              className="rounded-lg p-1.5 text-[var(--nt-muted)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-text)]"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="bg-transparent px-2 text-sm font-medium outline-none text-[var(--nt-text)]"
            />
            <button
              onClick={() => setDate((d) => shiftDateISO(d, 1))}
              className="rounded-lg p-1.5 text-[var(--nt-muted)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-text)]"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {date !== getTodayISO() && (
            <Button variant="secondary" size="sm" onClick={() => setDate(getTodayISO())}>
              Today
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => navigate(`/calculator?date=${date}`)}>
            <Plus className="h-4 w-4" />
            Add Meal
          </Button>
        </div>
      </div>

      {/* Friendly over-target informational note */}
      {(totals.sodium > goals.sodium || totals.addedSugar > goals.addedSugar) && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <Info className="h-5 w-5 shrink-0 mt-0.5 text-amber-300" />
          <div>
            <p className="font-semibold">Heads up on your daily targets</p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              {totals.sodium > goals.sodium &&
                `Sodium intake (${totals.sodium} mg) is above your ${goals.sodium} mg target. `}
              {totals.addedSugar > goals.addedSugar &&
                `Your added sugar intake (${totals.addedSugar} g) exceeds your daily target of ${goals.addedSugar} g. `}
              You can adjust your personal targets anytime in Settings.
            </p>
          </div>
        </div>
      )}

      {/* Estimated / Uncertain Range Attribution */}
      {hasEstimated && totalRanges?.uncertainMeals?.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
          <Info className="h-5 w-5 shrink-0 mt-0.5 text-sky-300" />
          <div>
            <p className="font-semibold">
              Daily totals include AI-estimated ranges{totalRanges.hasUncertain ? ' (uncertain)' : ''}
            </p>
            <p className="text-xs text-sky-200/80 mt-0.5">
              Range contributors:{' '}
              {totalRanges.uncertainMeals
                .map((m) => `${m.mealName} (${m.caloriesLow}–${m.caloriesHigh} kcal${m.isUncertain ? ', uncertain' : ''})`)
                .join('; ')}
              .
            </p>
          </div>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--nt-muted)]">Calories Consumed</span>
            <Flame className="h-4 w-4 text-nt-accent" />
          </div>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-nt-mint">
            {formatValOrRange('calories', 0)}
            <span className="ml-1.5 text-sm font-normal text-[var(--nt-muted)]">kcal</span>
          </p>
          <p className="mt-1 text-xs text-[var(--nt-muted)]">
            Target: {goals.calories} kcal •{' '}
            {calRemaining >= 0 ? `${calRemaining} kcal left` : `${Math.abs(calRemaining)} kcal above target`}
          </p>
        </Card>

        <Card>
          <span className="text-xs font-medium text-[var(--nt-muted)]">Protein</span>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums">
            {formatValOrRange('protein', 0)}
            <span className="ml-1 text-sm font-normal text-[var(--nt-muted)]">g</span>
          </p>
          <p className="mt-1 text-xs text-[var(--nt-muted)]">Target: {goals.protein} g</p>
        </Card>

        <Card>
          <span className="text-xs font-medium text-[var(--nt-muted)]">Carbohydrates</span>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums">
            {formatValOrRange('carbs', 0)}
            <span className="ml-1 text-sm font-normal text-[var(--nt-muted)]">g</span>
          </p>
          <p className="mt-1 text-xs text-[var(--nt-muted)]">
            Target: {goals.carbs} g • Total Sugar: {formatValOrRange('totalSugar', 0)} g
          </p>
        </Card>

        <Card>
          <span className="text-xs font-medium text-[var(--nt-muted)]">Fat</span>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums">
            {formatValOrRange('fat', 0)}
            <span className="ml-1 text-sm font-normal text-[var(--nt-muted)]">g</span>
          </p>
          <p className="mt-1 text-xs text-[var(--nt-muted)]">
            Target: {goals.fat} g • Sat Fat: {formatValOrRange('saturatedFat', 0)} g
          </p>
        </Card>
      </div>

      {/* Progress Bars & 7-Day Trend Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Daily Goal Progress"
            subtitle="Calculated from meals logged on this date"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
                Edit Goals
              </Button>
            }
          />
          <ProgressBar label="Calories" value={totals.calories || 0} target={goals.calories} unit="kcal" color="#37C989" />
          <ProgressBar label="Protein" value={totals.protein || 0} target={goals.protein} unit="g" color="#60A5FA" />
          <ProgressBar label="Carbohydrates" value={totals.carbs || 0} target={goals.carbs} unit="g" color="#FBBF24" />
          <ProgressBar label="Fat" value={totals.fat || 0} target={goals.fat} unit="g" color="#F472B6" />
          <ProgressBar label="Fibre" value={totals.fibre || 0} target={goals.fibre} unit="g" color="#34D399" />
          <ProgressBar
            label="Added Sugar"
            value={totals.addedSugar || 0}
            target={goals.addedSugar}
            unit="g"
            color="#A78BFA"
            showWarningOnExceed
          />
          <ProgressBar
            label="Sodium"
            value={totals.sodium || 0}
            target={goals.sodium}
            unit="mg"
            color="#38BDF8"
            showWarningOnExceed
          />
        </Card>

        <Card className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <CardHeader
              title="7-Day Calorie Trend"
              subtitle="Real database intake over the past 7 days"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/history')}>
                  Full History
                </Button>
              }
            />
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekly} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="calGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#37C989" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#37C989" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,168,163,0.12)" />
                  <XAxis dataKey="label" tick={{ fill: '#9AA8A3', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9AA8A3', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121819',
                      border: '1px solid rgba(145,229,186,0.2)',
                      borderRadius: '12px',
                      color: '#F5F7F6',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="calories"
                    name="Calories (kcal)"
                    stroke="#37C989"
                    strokeWidth={2.5}
                    fill="url(#calGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hydration Quick Widget */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-[var(--nt-muted)]">Hydration Today</p>
                <p className="font-mono text-sm font-bold tabular-nums">
                  {water?.totalAmountMl ?? 0} / {water?.targetMl ?? goals.waterMl ?? 2500} ml
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => handleQuickWater(250)}>
                +250 ml
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleQuickWater(500)}>
                +500 ml
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Full Nutrient Breakdown */}
      <Card>
        <CardHeader title="Complete Daily Nutrient Totals" subtitle="All tracked nutrients (including total & added sugar) combined across today's meals" />
        <NutritionSummaryGrid nutrition={totals} compact />
      </Card>

      {/* Meals Consumed Section */}
      <Card>
        <CardHeader
          title={`Meals Logged (${meals.length})`}
          subtitle="Click edit to adjust ingredients, quantities, or servings in the Meal Calculator"
          action={
            <Button size="sm" onClick={() => navigate(`/calculator?date=${date}`)}>
              <Plus className="h-4 w-4" />
              Add Meal
            </Button>
          }
        />

        {loading ? (
          <div className="py-12 text-center text-sm text-[var(--nt-muted)]">Loading meals for {date}...</div>
        ) : meals.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No meals logged for this day yet"
            description="Start by building your first meal in the Meal Calculator. Add ingredients like chicken, rice, roti, or vegetables and NutriTrack will compute every nutrient automatically."
            action={
              <Button onClick={() => navigate(`/calculator?date=${date}`)}>
                <Plus className="h-4 w-4" />
                Build Your First Meal
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {meals.map((meal) => {
              const n = meal.loggedNutrition || meal.totalNutrition || {};
              return (
                <div
                  key={meal._id}
                  className="rounded-2xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-4 flex flex-col justify-between gap-4 hover:border-nt-accent/35 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="accent">{meal.category}</Badge>
                          {meal.recipeRef && <Badge variant="info">From Recipe</Badge>}
                          {meal.isEstimated && (
                            <Badge variant={meal.isUncertain ? 'warn' : 'info'}>
                              {meal.isUncertain ? 'Estimated (Uncertain)' : 'Estimated'}
                            </Badge>
                          )}
                          <span className="text-xs text-[var(--nt-muted)]">
                            {meal.ingredients?.length || 0} ingredients
                          </span>
                        </div>
                        <h4 className="mt-2 text-base font-bold text-[var(--nt-text)]">{meal.mealName}</h4>
                        {meal.servings > 1 && (
                          <p className="text-xs text-[var(--nt-muted)]">
                            Logged {meal.servingsConsumed} of {meal.servings} servings
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-lg font-extrabold text-nt-mint shrink-0">
                        {n.calories} <span className="text-xs font-normal text-[var(--nt-muted)]">kcal</span>
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs tabular-nums text-[var(--nt-muted)]">
                      <span>Protein: <strong className="text-[var(--nt-text)]">{n.protein}g</strong></span>
                      <span>Carbs: <strong className="text-[var(--nt-text)]">{n.carbs}g</strong></span>
                      <span>Fat: <strong className="text-[var(--nt-text)]">{n.fat}g</strong></span>
                      <span>Fibre: <strong className="text-[var(--nt-text)]">{n.fibre}g</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--nt-border)]">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/calculator?editId=${meal._id}`)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDuplicateMeal(meal._id)}>
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => handleDeleteMeal(meal._id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
