import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ArrowRight, ArrowLeft, AlertTriangle, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const DEFAULT_GOALS = {
  calories: 2000,
  protein: 120,
  carbs: 250,
  fat: 65,
  fibre: 28,
  addedSugar: 36,
  sodium: 2300,
  waterMl: 2500,
};

function computePreviewRecommendation(profile) {
  const age = Number(profile.age);
  const heightCm = Number(profile.heightCm);
  const weightKg = Number(profile.weightKg);
  if (!Number.isFinite(age) || age < 10 || age > 120) return null;
  if (!Number.isFinite(heightCm) || heightCm < 50 || heightCm > 280) return null;
  if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) return null;

  const factor = ACTIVITY_FACTORS[profile.activityLevel] || 1.55;
  const baseBmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const bmrLow = profile.sex === 'male' ? Math.round(baseBmr + 5) : Math.round(baseBmr - 161);
  const bmrHigh = profile.sex === 'female' ? bmrLow : Math.round(baseBmr + 5);
  const isRange = !profile.sex;
  const maintLow = Math.round(bmrLow * factor);
  const maintHigh = Math.round(bmrHigh * factor);
  const maintMid = Math.round((maintLow + maintHigh) / 2);

  const cautionRequired = age < 18 || Boolean(profile.hasHealthConsiderations);
  let calories = maintMid;
  if (!cautionRequired) {
    if (profile.goalType === 'cut') calories = Math.max(1200, maintMid - 400);
    if (profile.goalType === 'bulk') calories = maintMid + 300;
  }

  const protein = Math.round(weightKg * (profile.goalType === 'maintain' ? 1.2 : 1.6));
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.round(Math.max(0, calories - protein * 4 - fat * 9) / 4);

  return {
    isRange,
    cautionRequired,
    bmr: { low: bmrLow, high: bmrHigh },
    maintenance: { low: maintLow, high: maintHigh },
    goals: {
      calories,
      protein,
      carbs,
      fat,
      fibre: Math.round((calories / 1000) * 14),
      addedSugar: 36,
      sodium: 2300,
      waterMl: Math.round(weightKg * 35),
    },
  };
}

export function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [profile, setProfile] = useState({
    age: '',
    heightCm: '',
    weightKg: '',
    sex: '',
    activityLevel: 'moderate',
    goalType: 'maintain',
    hasHealthConsiderations: false,
  });
  const [targetMode, setTargetMode] = useState('recommended');
  const [customGoals, setCustomGoals] = useState(DEFAULT_GOALS);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const recommendation = useMemo(() => computePreviewRecommendation(profile), [profile]);

  const customWarnings = useMemo(() => {
    if (targetMode !== 'custom') return [];
    const warnings = [];
    if (Number(customGoals.calories) < 1200 || Number(customGoals.calories) > 5000) {
      warnings.push('Calorie target is outside the typical 1,200–5,000 kcal range.');
    }
    if (Number(customGoals.protein) < 30 || Number(customGoals.protein) > 350) {
      warnings.push('Protein target is outside the typical 30–350 g range.');
    }
    return warnings;
  }, [targetMode, customGoals]);

  const handleNextStep = (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setStep(2);
  };

  const handleFinalSubmit = async (skipSetup = false) => {
    setError('');
    setLoading(true);
    try {
      const payload = { ...form };
      if (!skipSetup) {
        payload.profile = {
          ...(profile.age ? { age: Number(profile.age) } : {}),
          ...(profile.heightCm ? { heightCm: Number(profile.heightCm) } : {}),
          ...(profile.weightKg ? { weightKg: Number(profile.weightKg) } : {}),
          sex: profile.sex || null,
          activityLevel: profile.activityLevel,
          goalType: profile.goalType,
          hasHealthConsiderations: profile.hasHealthConsiderations,
        };
        if (targetMode === 'custom') {
          payload.nutritionGoals = customGoals;
        } else if (recommendation?.goals) {
          payload.nutritionGoals = recommendation.goals;
        }
      }

      await register(payload);
      addToast('Welcome to NutriTrack! Your account is ready.');
      navigate('/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F10] text-[#F5F7F6] flex items-center justify-center p-4">
      <div className={`w-full ${step === 2 ? 'max-w-xl' : 'max-w-md'} rounded-3xl border border-white/10 bg-[#171F20] p-7 sm:p-8 shadow-card`}>
        <Link to="/" className="inline-flex items-center gap-2 mb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-nt-accent text-[#06140E]">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold">NutriTrack</span>
        </Link>

        <h1 className="text-2xl font-extrabold">
          {step === 1 ? 'Create your account' : 'Optional: Nutrition Goal Setup'}
        </h1>
        <p className="mt-1 text-sm text-[#9AA8A3]">
          {step === 1
            ? 'Start building meals and tracking real nutrition data.'
            : 'Estimate daily targets from your profile, or skip and set them anytime later.'}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleNextStep} className="mt-6 space-y-4">
            <Input
              label="Full Name"
              id="reg-name"
              type="text"
              placeholder="e.g. Ayesha Khan"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Input
              label="Email Address"
              id="reg-email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
            <Input
              label="Password"
              id="reg-password"
              type="password"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              required
            />
            <Input
              label="Confirm Password"
              id="reg-confirm"
              type="password"
              placeholder="Repeat password"
              value={form.confirmPassword}
              onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              required
            />

            <Button type="submit" className="w-full py-2.5">
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-[#171F20] px-2 text-[#9AA8A3]">or</span>
              </div>
            </div>

            <GoogleSignInButton
              onSuccess={async (credential) => {
                setError('');
                setLoading(true);
                try {
                  const { user, isNewUser } = await loginWithGoogle(credential);
                  addToast(`Welcome${isNewUser ? '' : ' back'}, ${user.name}!`);
                  navigate(isNewUser ? '/profile' : '/dashboard');
                } catch (err) {
                  setError(getApiErrorMessage(err));
                } finally {
                  setLoading(false);
                }
              }}
              onError={(msg) => setError(msg)}
            />
          </form>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Age (years)"
                type="number"
                min="10"
                max="120"
                value={profile.age}
                onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value }))}
                placeholder="e.g. 22"
              />
              <Input
                label="Height (cm)"
                type="number"
                min="50"
                max="280"
                value={profile.heightCm}
                onChange={(e) => setProfile((p) => ({ ...p, heightCm: e.target.value }))}
                placeholder="e.g. 170"
              />
              <Input
                label="Weight (kg)"
                type="number"
                min="20"
                max="400"
                step="0.1"
                value={profile.weightKg}
                onChange={(e) => setProfile((p) => ({ ...p, weightKg: e.target.value }))}
                placeholder="e.g. 68"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                label="Sex (optional for BMR)"
                value={profile.sex}
                onChange={(e) => setProfile((p) => ({ ...p, sex: e.target.value }))}
              >
                <option value="">Skip (show range)</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </Select>
              <Select
                label="Activity Level"
                value={profile.activityLevel}
                onChange={(e) => setProfile((p) => ({ ...p, activityLevel: e.target.value }))}
              >
                <option value="sedentary">Sedentary (desk job)</option>
                <option value="light">Light (1–3 days/wk)</option>
                <option value="moderate">Moderate (3–5 days/wk)</option>
                <option value="active">Active (6–7 days/wk)</option>
                <option value="very_active">Very Active</option>
              </Select>
              <Select
                label="Goal"
                value={profile.goalType}
                onChange={(e) => setProfile((p) => ({ ...p, goalType: e.target.value }))}
              >
                <option value="maintain">Maintaining</option>
                <option value="cut">Cutting (fat loss)</option>
                <option value="bulk">Bulking (muscle gain)</option>
              </Select>
            </div>

            <p className="text-[11px] text-[#9AA8A3]">
              Sex is only used by the Mifflin-St Jeor BMR equation. If skipped, we provide an estimated range instead.
            </p>

            <label className="flex items-center gap-2 text-xs text-[#9AA8A3] cursor-pointer">
              <input
                type="checkbox"
                checked={profile.hasHealthConsiderations}
                onChange={(e) => setProfile((p) => ({ ...p, hasHealthConsiderations: e.target.checked }))}
                className="rounded border-white/20"
              />
              I am pregnant, under 18, or have a medical condition affecting nutrition needs
            </label>

            {recommendation && (
              <div className="rounded-2xl border border-nt-accent/30 bg-nt-accent/10 p-4 space-y-2 text-xs">
                <p className="font-semibold text-nt-mint">
                  Estimated BMR (informational):{' '}
                  {recommendation.isRange
                    ? `${recommendation.bmr.low}–${recommendation.bmr.high} kcal/day`
                    : `${recommendation.bmr.low} kcal/day`}
                </p>
                <p className="text-[#F5F7F6]">
                  Estimated Maintenance:{' '}
                  <strong>
                    {recommendation.isRange
                      ? `${recommendation.maintenance.low}–${recommendation.maintenance.high} kcal/day`
                      : `${recommendation.maintenance.low} kcal/day`}
                  </strong>
                </p>
                {recommendation.cautionRequired && (
                  <p className="text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Weight-change deficits/surpluses are disabled. Please consult a healthcare professional.
                  </p>
                )}
                <p className="text-[#F5F7F6]">
                  Recommended: <strong>{recommendation.goals.calories} kcal</strong> • P {recommendation.goals.protein}g • C {recommendation.goals.carbs}g • F {recommendation.goals.fat}g
                </p>
                <p className="text-[11px] text-[#9AA8A3]">Estimate only, not medical advice.</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={targetMode === 'recommended' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTargetMode('recommended')}
              >
                <Check className="h-3.5 w-3.5" />
                Use recommended targets
              </Button>
              <Button
                type="button"
                variant={targetMode === 'custom' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTargetMode('custom')}
              >
                Set my own targets
              </Button>
            </div>

            {targetMode === 'custom' && (
              <div className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-3.5">
                {customWarnings.length > 0 && (
                  <p className="text-xs text-amber-300">{customWarnings.join(' ')}</p>
                )}
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4">
                  <Input
                    label="Calories"
                    type="number"
                    min="0"
                    value={customGoals.calories}
                    onChange={(e) => setCustomGoals((p) => ({ ...p, calories: e.target.value }))}
                  />
                  <Input
                    label="Protein (g)"
                    type="number"
                    min="0"
                    value={customGoals.protein}
                    onChange={(e) => setCustomGoals((p) => ({ ...p, protein: e.target.value }))}
                  />
                  <Input
                    label="Carbs (g)"
                    type="number"
                    min="0"
                    value={customGoals.carbs}
                    onChange={(e) => setCustomGoals((p) => ({ ...p, carbs: e.target.value }))}
                  />
                  <Input
                    label="Fat (g)"
                    type="number"
                    min="0"
                    value={customGoals.fat}
                    onChange={(e) => setCustomGoals((p) => ({ ...p, fat: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => handleFinalSubmit(true)} disabled={loading}>
                  Skip for now
                </Button>
                <Button type="button" onClick={() => handleFinalSubmit(false)} loading={loading}>
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#9AA8A3]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-nt-mint hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
