import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';
import { useAuthStore } from '../../src/store/useAuthStore';

const ACTIVITY_FACTORS: Record<string, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export default function RegisterScreen() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [sex, setSex] = useState<'' | 'male' | 'female'>('');
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [goalType, setGoalType] = useState<'maintain' | 'cut' | 'bulk'>('maintain');
  const [targetMode, setTargetMode] = useState<'recommended' | 'custom'>('recommended');
  const [customCalories, setCustomCalories] = useState('2000');
  const [customProtein, setCustomProtein] = useState('120');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const rec = useMemo(() => {
    const a = Number(age);
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!a || a < 10 || a > 120 || !h || h < 50 || h > 280 || !w || w < 20 || w > 400) return null;
    const base = 10 * w + 6.25 * h - 5 * a;
    const bmrLow = sex === 'male' ? Math.round(base + 5) : Math.round(base - 161);
    const bmrHigh = sex === 'female' ? bmrLow : Math.round(base + 5);
    const f = ACTIVITY_FACTORS[activityLevel] || 1.55;
    const maintLow = Math.round(bmrLow * f);
    const maintHigh = Math.round(bmrHigh * f);
    const maintMid = Math.round((maintLow + maintHigh) / 2);
    let calories = maintMid;
    if (a >= 18) {
      if (goalType === 'cut') calories = Math.max(1200, maintMid - 400);
      if (goalType === 'bulk') calories = maintMid + 300;
    }
    const protein = Math.round(w * (goalType === 'maintain' ? 1.2 : 1.6));
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.round(Math.max(0, calories - protein * 4 - fat * 9) / 4);
    return {
      isRange: !sex,
      caution: a < 18,
      bmrLow,
      bmrHigh,
      maintLow,
      maintHigh,
      goals: { calories, protein, carbs, fat, fibre: Math.round((calories / 1000) * 14), addedSugar: 36, sodium: 2300, waterMl: Math.round(w * 35) },
    };
  }, [age, heightCm, weightKg, sex, activityLevel, goalType]);

  const handleNext = () => {
    setError('');
    if (!name.trim() || !email.trim()) return setError('Name and email are required.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    setStep(2);
  };

  const submit = async (skipSetup: boolean) => {
    setError('');
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      };
      if (!skipSetup) {
        payload.profile = {
          ...(age ? { age: Number(age) } : {}),
          ...(heightCm ? { heightCm: Number(heightCm) } : {}),
          ...(weightKg ? { weightKg: Number(weightKg) } : {}),
          sex: sex || null,
          activityLevel,
          goalType,
        };
        if (targetMode === 'custom') {
          payload.nutritionGoals = { calories: Number(customCalories) || 2000, protein: Number(customProtein) || 120 };
        } else if (rec?.goals) {
          payload.nutritionGoals = rec.goals;
        }
      }
      const { data } = await api.post('/auth/register', payload);
      await setSession(data.user, data.token);
      router.replace('/(tabs)');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Text style={styles.title}>{step === 1 ? 'Create Account' : 'Goal Setup (Optional)'}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === 1 ? (
          <>
            <Input label="Full Name" value={name} onChangeText={setName} placeholder="Ayesha Khan" />
            <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
            <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Min 6 characters" />
            <Input label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Repeat password" />
            <Button title="Continue" onPress={handleNext} />
          </>
        ) : (
          <>
            <View style={styles.row3}>
              <View style={styles.flex1}><Input label="Age" value={age} onChangeText={setAge} keyboardType="numeric" placeholder="22" /></View>
              <View style={styles.flex1}><Input label="Height (cm)" value={heightCm} onChangeText={setHeightCm} keyboardType="numeric" placeholder="170" /></View>
              <View style={styles.flex1}><Input label="Weight (kg)" value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" placeholder="68" /></View>
            </View>

            <Text style={styles.subLabel}>Sex (optional for BMR — skip for range)</Text>
            <View style={styles.chipRow}>
              {(['', 'male', 'female'] as const).map((s) => (
                <Pressable key={s || 'skip'} onPress={() => setSex(s)} style={[styles.chip, sex === s && styles.chipActive]}>
                  <Text style={styles.chipText}>{s === '' ? 'Skip' : s}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.subLabel}>Activity Level</Text>
            <View style={styles.chipRow}>
              {(['sedentary', 'light', 'moderate', 'active'] as const).map((lvl) => (
                <Pressable key={lvl} onPress={() => setActivityLevel(lvl)} style={[styles.chip, activityLevel === lvl && styles.chipActive]}>
                  <Text style={styles.chipText}>{lvl}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.subLabel}>Goal</Text>
            <View style={styles.chipRow}>
              {(['maintain', 'cut', 'bulk'] as const).map((g) => (
                <Pressable key={g} onPress={() => setGoalType(g)} style={[styles.chip, goalType === g && styles.chipActive]}>
                  <Text style={styles.chipText}>{g}</Text>
                </Pressable>
              ))}
            </View>

            {rec ? (
              <View style={styles.recBox}>
                <Text style={styles.recTitle}>
                  Estimated BMR (info): {rec.isRange ? `${rec.bmrLow}–${rec.bmrHigh}` : rec.bmrLow} kcal
                </Text>
                <Text style={styles.recText}>
                  Estimated Maintenance: {rec.isRange ? `${rec.maintLow}–${rec.maintHigh}` : rec.maintLow} kcal
                </Text>
                <Text style={styles.recText}>
                  Recommended: {rec.goals.calories} kcal • P {rec.goals.protein}g • C {rec.goals.carbs}g • F {rec.goals.fat}g
                </Text>
                <Text style={styles.disclaimer}>Estimate only, not medical advice.</Text>
              </View>
            ) : null}

            <View style={styles.chipRow}>
              <Pressable onPress={() => setTargetMode('recommended')} style={[styles.chip, targetMode === 'recommended' && styles.chipActive]}>
                <Text style={styles.chipText}>Use recommended</Text>
              </Pressable>
              <Pressable onPress={() => setTargetMode('custom')} style={[styles.chip, targetMode === 'custom' && styles.chipActive]}>
                <Text style={styles.chipText}>Set my own</Text>
              </Pressable>
            </View>

            {targetMode === 'custom' ? (
              <View style={styles.row3}>
                <View style={styles.flex1}><Input label="Calories" value={customCalories} onChangeText={setCustomCalories} keyboardType="numeric" /></View>
                <View style={styles.flex1}><Input label="Protein (g)" value={customProtein} onChangeText={setCustomProtein} keyboardType="numeric" /></View>
              </View>
            ) : null}

            <View style={styles.row3}>
              <View style={styles.flex1}><Button title="Skip" variant="secondary" onPress={() => submit(true)} disabled={loading} /></View>
              <View style={styles.flex1}><Button title="Create Account" onPress={() => submit(false)} loading={loading} /></View>
            </View>
            <Button title="Back" variant="ghost" onPress={() => setStep(1)} />
          </>
        )}
      </Card>

      <View style={styles.footer}>
        <Text style={styles.muted}>Already have an account? </Text>
        <Link href="/(auth)/login" asChild><Pressable><Text style={styles.link}>Sign In</Text></Pressable></Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 18, gap: 16 },
  card: { gap: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  error: { color: COLORS.danger, backgroundColor: 'rgba(251,113,133,0.12)', padding: 10, borderRadius: 10, fontSize: 13 },
  row3: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  subLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  recBox: { backgroundColor: 'rgba(55,201,137,0.1)', borderColor: COLORS.borderStrong, borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  recTitle: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
  recText: { color: COLORS.text, fontSize: 12 },
  disclaimer: { color: COLORS.muted, fontSize: 11 },
  footer: { flexDirection: 'row', justifyContent: 'center' },
  muted: { color: COLORS.muted, fontSize: 13 },
  link: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
});
