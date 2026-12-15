import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, User, Check, AlertTriangle } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';

export function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    heightCm: '',
    weightKg: '',
    age: '',
    sex: '',
    activityLevel: 'moderate',
    goalType: 'maintain',
    hasHealthConsiderations: false,
    preferredUnitSystem: 'metric',
  });
  const [saving, setSaving] = useState(false);
  const [pendingRec, setPendingRec] = useState(null);
  const [applyingGoals, setApplyingGoals] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        heightCm: user.profile?.heightCm ?? '',
        weightKg: user.profile?.weightKg ?? '',
        age: user.profile?.age ?? '',
        sex: user.profile?.sex ?? '',
        activityLevel: user.profile?.activityLevel || 'moderate',
        goalType: user.profile?.goalType || 'maintain',
        hasHealthConsiderations: Boolean(user.profile?.hasHealthConsiderations),
        preferredUnitSystem: user.profile?.preferredUnitSystem || 'metric',
      });
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', {
        ...form,
        sex: form.sex || null,
      });
      updateUserState(data.user);
      if (data.recommendation?.ready) {
        setPendingRec(data.recommendation);
      }
      addToast('Profile updated! Your current nutrition targets were kept unchanged.');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyRecommendation = async () => {
    if (!pendingRec?.recommendedGoals) return;
    setApplyingGoals(true);
    try {
      const { data } = await api.put('/users/goals', pendingRec.recommendedGoals);
      updateUserState(data.user);
      setPendingRec(null);
      addToast('Recommended nutrition targets applied!');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setApplyingGoals(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Profile</h1>
        <p className="text-sm text-[var(--nt-muted)]">Manage your personal details, goal, activity level, and unit preferences.</p>
      </div>

      <Card>
        <CardHeader
          title="Account Information"
          subtitle="Only essential profile fields are stored"
          action={
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-nt-accent/15 text-nt-accent">
              <User className="h-5 w-5" />
            </div>
          }
        />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Height (cm)"
              type="number"
              min="50"
              max="280"
              value={form.heightCm}
              onChange={(e) => setForm((p) => ({ ...p, heightCm: e.target.value }))}
            />
            <Input
              label="Weight (kg)"
              type="number"
              min="20"
              max="400"
              step="0.1"
              value={form.weightKg}
              onChange={(e) => setForm((p) => ({ ...p, weightKg: e.target.value }))}
            />
            <Input
              label="Age"
              type="number"
              min="10"
              max="120"
              value={form.age}
              onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
            />
            <Select
              label="Preferred Units"
              value={form.preferredUnitSystem}
              onChange={(e) => setForm((p) => ({ ...p, preferredUnitSystem: e.target.value }))}
            >
              <option value="metric">Metric (g, ml, kg)</option>
              <option value="imperial">Imperial</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Sex (optional for BMR)"
              value={form.sex}
              onChange={(e) => setForm((p) => ({ ...p, sex: e.target.value }))}
            >
              <option value="">Skip (show range)</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </Select>
            <Select
              label="Activity Level"
              value={form.activityLevel}
              onChange={(e) => setForm((p) => ({ ...p, activityLevel: e.target.value }))}
            >
              <option value="sedentary">Sedentary</option>
              <option value="light">Light (1–3 days/wk)</option>
              <option value="moderate">Moderate (3–5 days/wk)</option>
              <option value="active">Active (6–7 days/wk)</option>
              <option value="very_active">Very Active</option>
            </Select>
            <Select
              label="Goal"
              value={form.goalType}
              onChange={(e) => setForm((p) => ({ ...p, goalType: e.target.value }))}
            >
              <option value="maintain">Maintaining</option>
              <option value="cut">Cutting</option>
              <option value="bulk">Bulking</option>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--nt-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={form.hasHealthConsiderations}
              onChange={(e) => setForm((p) => ({ ...p, hasHealthConsiderations: e.target.checked }))}
            />
            I am pregnant, under 18, or have a medical condition affecting nutrition needs
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => navigate('/settings')}>
              Edit Targets in Settings
            </Button>
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {pendingRec && (
        <Card className="border-nt-accent/40 bg-nt-accent/10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-nt-mint">Updated Target Recommendation Available</h3>
              <p className="text-xs text-[var(--nt-muted)] mt-1">{pendingRec.explanation}</p>
              <p className="text-xs text-[var(--nt-muted)] mt-1">
                Estimated BMR (informational):{' '}
                {pendingRec.isEstimateRange
                  ? `${pendingRec.bmr.low}–${pendingRec.bmr.high} kcal/day`
                  : `${pendingRec.bmr.low} kcal/day`}{' '}
                • Estimated Maintenance:{' '}
                <strong>
                  {pendingRec.isEstimateRange
                    ? `${pendingRec.maintenance.low}–${pendingRec.maintenance.high} kcal/day`
                    : `${pendingRec.maintenance.low} kcal/day`}
                </strong>
              </p>
              {pendingRec.cautionRequired && (
                <p className="text-xs text-amber-300 mt-1 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Consult a healthcare professional before making weight-change adjustments.
                </p>
              )}
              <p className="text-xs mt-2 font-mono">
                Recommended: {pendingRec.recommendedGoals.calories} kcal • P {pendingRec.recommendedGoals.protein}g • C {pendingRec.recommendedGoals.carbs}g • F {pendingRec.recommendedGoals.fat}g
              </p>
              <p className="text-[11px] text-[var(--nt-muted)] mt-1">{pendingRec.disclaimer}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleApplyRecommendation} loading={applyingGoals}>
              <Check className="h-4 w-4" />
              Apply Recommended Targets
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setPendingRec(null)}>
              Keep Current Targets
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
