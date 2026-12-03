import { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO, shiftDateISO, formatShortDate, formatReadableDate } from '../utils/dateUtils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';

export function NutritionHistoryPage() {
  const { addToast } = useToast();
  const [rangeMode, setRangeMode] = useState('weekly');
  const [endDate, setEndDate] = useState(getTodayISO());
  const [startDate, setStartDate] = useState(shiftDateISO(getTodayISO(), -6));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const handleModeChange = (mode) => {
    setRangeMode(mode);
    const today = getTodayISO();
    setEndDate(today);
    if (mode === 'weekly') setStartDate(shiftDateISO(today, -6));
    if (mode === 'monthly') setStartDate(shiftDateISO(today, -29));
  };

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = rangeMode === 'monthly' ? '/nutrition/monthly' : '/nutrition/weekly';
      const res = await api.get(endpoint, { params: { startDate, endDate } });
      setData(res.data);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [rangeMode, startDate, endDate, addToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const chartDays = (data?.days || []).map((d) => ({
    ...d,
    label: formatShortDate(d.date),
  }));

  const averages = data?.averages || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Nutrition History</h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Analyze daily, weekly, and monthly trends from your real meal logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={rangeMode === 'weekly' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => handleModeChange('weekly')}
          >
            7 Days
          </Button>
          <Button
            variant={rangeMode === 'monthly' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => handleModeChange('monthly')}
          >
            30 Days
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.open(`/api/nutrition/export?startDate=${startDate}&endDate=${endDate}`, '_blank')}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <Card>
        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-4 py-2.5 text-xs">
            <span className="text-[var(--nt-muted)]">Active Logged Days: </span>
            <strong className="font-mono text-nt-mint">{data?.activeDaysCount ?? 0}</strong>
            <span className="text-[var(--nt-muted)]"> / {chartDays.length} days</span>
          </div>
        </div>
      </Card>

      {/* Averages */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Avg Calories / Active Day', val: `${averages.calories ?? 0} kcal` },
          { label: 'Avg Protein / Active Day', val: `${averages.protein ?? 0} g` },
          { label: 'Avg Carbs / Active Day', val: `${averages.carbs ?? 0} g` },
          { label: 'Avg Fat / Active Day', val: `${averages.fat ?? 0} g` },
        ].map((item) => (
          <Card key={item.label}>
            <p className="text-xs text-[var(--nt-muted)]">{item.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-nt-mint">{item.val}</p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Calories Over Time" subtitle="Days with no logged meals appear as 0" />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartDays}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,168,163,0.12)" />
                <XAxis dataKey="label" tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#121819',
                    border: '1px solid rgba(145,229,186,0.2)',
                    borderRadius: '12px',
                    color: '#F5F7F6',
                  }}
                />
                <Line type="monotone" dataKey="calories" name="Calories (kcal)" stroke="#37C989" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Macronutrients Over Time (g)" subtitle="Protein, Carbohydrates, and Fat" />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartDays}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,168,163,0.12)" />
                <XAxis dataKey="label" tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#121819',
                    border: '1px solid rgba(145,229,186,0.2)',
                    borderRadius: '12px',
                    color: '#F5F7F6',
                  }}
                />
                <Legend />
                <Bar dataKey="protein" name="Protein (g)" fill="#60A5FA" radius={[4, 4, 0, 0]} />
                <Bar dataKey="carbs" name="Carbs (g)" fill="#FBBF24" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fat" name="Fat (g)" fill="#F472B6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Meal History List */}
      <Card>
        <CardHeader title={`Meal History (${data?.meals?.length || 0})`} subtitle="All meals logged in this date range" />
        {loading ? (
          <div className="py-8 text-center text-sm text-[var(--nt-muted)]">Loading history...</div>
        ) : (data?.meals || []).length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--nt-muted)]">No meals logged in this period.</p>
        ) : (
          <div className="divide-y divide-[var(--nt-border)]">
            {data.meals.map((meal) => {
              const n = meal.loggedNutrition || meal.totalNutrition || {};
              return (
                <div key={meal._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[var(--nt-muted)]">{formatReadableDate(meal.date)}</span>
                      <Badge variant="accent">{meal.category}</Badge>
                    </div>
                    <p className="font-semibold mt-0.5">{meal.mealName}</p>
                  </div>
                  <div className="font-mono text-xs tabular-nums flex items-center gap-3">
                    <span className="text-nt-mint font-bold">{n.calories} kcal</span>
                    <span className="text-[var(--nt-muted)]">P {n.protein}g</span>
                    <span className="text-[var(--nt-muted)]">C {n.carbs}g</span>
                    <span className="text-[var(--nt-muted)]">F {n.fat}g</span>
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
