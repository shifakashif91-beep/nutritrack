import { useState, useEffect } from 'react';
import { Save, Sun, Moon, Download } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getTodayISO, shiftDateISO } from '../utils/dateUtils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function SettingsPage() {
  const { user, updateUserState } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const [goals, setGoals] = useState({
    calories: 2000,
    protein: 120,
    carbs: 250,
    fat: 65,
    fibre: 28,
    addedSugar: 36,
    sodium: 2300,
    waterMl: 2500,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.nutritionGoals) {
      setGoals((p) => ({ ...p, ...user.nutritionGoals }));
    }
  }, [user]);

  const handleSaveGoals = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/goals', goals);
      updateUserState(data.user);
      addToast('Nutrition targets updated!');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const today = getTodayISO();
  const monthAgo = shiftDateISO(today, -29);

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--nt-muted)]">
          Customize your personal nutrition targets, theme appearance, and data exports.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Personal Nutrition Targets"
          subtitle="Set your own daily goals. NutriTrack never prescribes medical or dietary targets."
        />
        <form onSubmit={handleSaveGoals} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Calories (kcal)"
              type="number"
              min="0"
              value={goals.calories}
              onChange={(e) => setGoals((p) => ({ ...p, calories: e.target.value }))}
            />
            <Input
              label="Protein (g)"
              type="number"
              min="0"
              value={goals.protein}
              onChange={(e) => setGoals((p) => ({ ...p, protein: e.target.value }))}
            />
            <Input
              label="Carbohydrates (g)"
              type="number"
              min="0"
              value={goals.carbs}
              onChange={(e) => setGoals((p) => ({ ...p, carbs: e.target.value }))}
            />
            <Input
              label="Fat (g)"
              type="number"
              min="0"
              value={goals.fat}
              onChange={(e) => setGoals((p) => ({ ...p, fat: e.target.value }))}
            />
            <Input
              label="Fibre (g)"
              type="number"
              min="0"
              value={goals.fibre}
              onChange={(e) => setGoals((p) => ({ ...p, fibre: e.target.value }))}
            />
            <Input
              label="Added Sugar (g)"
              type="number"
              min="0"
              value={goals.addedSugar ?? 36}
              onChange={(e) => setGoals((p) => ({ ...p, addedSugar: e.target.value }))}
            />
            <Input
              label="Sodium (mg)"
              type="number"
              min="0"
              value={goals.sodium}
              onChange={(e) => setGoals((p) => ({ ...p, sodium: e.target.value }))}
            />
            <Input
              label="Water Target (ml)"
              type="number"
              min="100"
              step="100"
              value={goals.waterMl}
              onChange={(e) => setGoals((p) => ({ ...p, waterMl: e.target.value }))}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save Targets
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold">Appearance</h3>
            <p className="text-xs text-[var(--nt-muted)] mt-0.5">
              Current theme: <strong className="capitalize">{theme}</strong>
            </p>
          </div>
          <Button variant="secondary" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </Card>

        <Card className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold">Export Nutrition Data</h3>
            <p className="text-xs text-[var(--nt-muted)] mt-0.5">Download last 30 days as CSV</p>
          </div>
          <Button
            variant="secondary"
            onClick={() => window.open(`/api/nutrition/export?startDate=${monthAgo}&endDate=${today}`, '_blank')}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </Card>
      </div>
    </div>
  );
}
