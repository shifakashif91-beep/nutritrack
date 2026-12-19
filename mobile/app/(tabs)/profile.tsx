import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';
import { useAuthStore } from '../../src/store/useAuthStore';
import { t } from '../../src/i18n/translations';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, updateUser, logout, language } = useAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState(user?.profile?.age ? String(user.profile.age) : '');
  const [heightCm, setHeightCm] = useState(user?.profile?.heightCm ? String(user.profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState(user?.profile?.weightKg ? String(user.profile.weightKg) : '');
  const [goalType, setGoalType] = useState<'maintain' | 'cut' | 'bulk'>(user?.profile?.goalType || 'maintain');
  const [activityLevel, setActivityLevel] = useState(user?.profile?.activityLevel || 'moderate');
  const [saving, setSaving] = useState(false);
  const [pendingRec, setPendingRec] = useState<{ explanation: string; recommendedGoals: Record<string, number> } | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAge(user.profile?.age ? String(user.profile.age) : '');
      setHeightCm(user.profile?.heightCm ? String(user.profile.heightCm) : '');
      setWeightKg(user.profile?.weightKg ? String(user.profile.weightKg) : '');
      setGoalType(user.profile?.goalType || 'maintain');
      setActivityLevel(user.profile?.activityLevel || 'moderate');
    }
  }, [user]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', {
        name,
        age: age ? Number(age) : null,
        heightCm: heightCm ? Number(heightCm) : null,
        weightKg: weightKg ? Number(weightKg) : null,
        goalType,
        activityLevel,
      });
      updateUser(data.user);
      if (data.recommendation?.ready) setPendingRec(data.recommendation);
      Alert.alert('Saved', 'Profile updated. Your existing nutrition targets were kept unchanged.');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const applyRec = async () => {
    if (!pendingRec?.recommendedGoals) return;
    const { data } = await api.put('/users/goals', pendingRec.recommendedGoals);
    updateUser(data.user);
    setPendingRec(null);
    Alert.alert('Applied', 'Recommended nutrition targets saved.');
  };

  const menuItems = [
    { route: '/foods', label: t(language, 'foodDatabase'), icon: 'search-outline' as const },
    { route: '/ingredients', label: t(language, 'myIngredients'), icon: 'nutrition-outline' as const },
    { route: '/recipes', label: t(language, 'myRecipes'), icon: 'book-outline' as const },
    { route: '/planner', label: t(language, 'mealPlanner'), icon: 'calendar-outline' as const },
    { route: '/shopping-list', label: t(language, 'shoppingList'), icon: 'cart-outline' as const },
    { route: '/compare', label: t(language, 'foodComparison'), icon: 'git-compare-outline' as const },
    { route: '/water', label: t(language, 'waterTracker'), icon: 'water-outline' as const },
    { route: '/weight', label: t(language, 'weight'), icon: 'scale-outline' as const },
    { route: '/reports', label: t(language, 'weeklyProgress'), icon: 'bar-chart-outline' as const },
    { route: '/notifications', label: t(language, 'notifications'), icon: 'notifications-outline' as const },
    { route: '/settings', label: t(language, 'settings'), icon: 'settings-outline' as const },
    { route: '/support', label: `${t(language, 'helpSupport')} & ${t(language, 'privacyData')}`, icon: 'shield-checkmark-outline' as const },
    ...(user?.role === 'admin' ? [{ route: '/admin', label: t(language, 'adminPanel'), icon: 'key-outline' as const }] : []),
  ];

  return (
    <Screen>
      <Text style={styles.title}>{t(language, 'profile')}</Text>

      <Card style={styles.card}>
        <Input label="Name" value={name} onChangeText={setName} />
        <View style={styles.row3}>
          <View style={styles.flex1}><Input label="Age" value={age} onChangeText={setAge} keyboardType="numeric" /></View>
          <View style={styles.flex1}><Input label="Height (cm)" value={heightCm} onChangeText={setHeightCm} keyboardType="numeric" /></View>
          <View style={styles.flex1}><Input label="Weight (kg)" value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" /></View>
        </View>
        <View style={styles.chipRow}>
          {(['maintain', 'cut', 'bulk'] as const).map((g) => (
            <Pressable key={g} onPress={() => setGoalType(g)} style={[styles.chip, goalType === g && styles.chipActive]}>
              <Text style={styles.chipText}>{g}</Text>
            </Pressable>
          ))}
        </View>
        <Button title="Save Profile" onPress={saveProfile} loading={saving} />
      </Card>

      {pendingRec ? (
        <Card style={styles.recCard}>
          <Text style={styles.recTitle}>Updated Recommendation Ready</Text>
          <Text style={styles.sub}>{pendingRec.explanation}</Text>
          <Text style={styles.recTitle}>{pendingRec.recommendedGoals.calories} kcal • P {pendingRec.recommendedGoals.protein}g</Text>
          <View style={styles.row3}>
            <View style={styles.flex1}><Button title="Keep Current" variant="secondary" onPress={() => setPendingRec(null)} /></View>
            <View style={styles.flex1}><Button title="Apply New" onPress={applyRec} /></View>
          </View>
        </Card>
      ) : null}

      <Card style={styles.menuCard}>
        {menuItems.map((m) => (
          <Pressable key={m.route} onPress={() => router.push(m.route as never)} style={styles.menuRow}>
            <View style={styles.menuLeft}>
              <Ionicons name={m.icon} size={18} color={COLORS.mint} />
              <Text style={styles.menuText}>{m.label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
          </Pressable>
        ))}
      </Card>

      <Button title={t(language, 'logout')} variant="danger" onPress={logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  card: { gap: 12 },
  row3: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  recCard: { gap: 10, borderColor: COLORS.borderStrong, backgroundColor: 'rgba(55,201,137,0.08)' },
  recTitle: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  menuCard: { paddingVertical: 4 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuText: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
});
