import React, { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { Button } from '../../src/components/ui/Button';
import api from '../../src/services/api';
import { getTodayISO, NUTRIENT_META } from '../../src/utils/nutrition';
import { useAuthStore } from '../../src/store/useAuthStore';
import { t } from '../../src/i18n/translations';
import { successHaptic } from '../../src/utils/haptics';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, language } = useAuthStore();
  const today = getTodayISO();

  const dailyQuery = useQuery({
    queryKey: ['daily', today],
    queryFn: async () => (await api.get('/nutrition/daily', { params: { date: today } })).data,
  });

  const waterQuery = useQuery({
    queryKey: ['water', today],
    queryFn: async () => (await api.get('/water', { params: { date: today } })).data,
  });

  const insightsQuery = useQuery({
    queryKey: ['insights', today],
    queryFn: async () => (await api.get('/insights/dashboard', { params: { date: today } })).data,
  });

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
  });

  useFocusEffect(
    useCallback(() => {
      dailyQuery.refetch();
      waterQuery.refetch();
      insightsQuery.refetch();
      notifQuery.refetch();
    }, [])
  );

  const waterMutation = useMutation({
    mutationFn: (amountMl: number) => api.post('/water', { date: today, amountMl }),
    onSuccess: () => {
      successHaptic();
      queryClient.invalidateQueries({ queryKey: ['water', today] });
      queryClient.invalidateQueries({ queryKey: ['insights', today] });
    },
  });

  const daily = dailyQuery.data;
  const totals = daily?.totals || {};
  const totalRanges = daily?.totalRanges;
  const hasEstimated = Boolean(totalRanges?.hasEstimated);
  const goals = daily?.goals || user?.nutritionGoals || { calories: 2000, protein: 120, carbs: 250, fat: 65, addedSugar: 36, sodium: 2300, waterMl: 2500 };
  const meals = daily?.meals || [];
  const waterMl = waterQuery.data?.currentLog?.totalAmountMl ?? 0;
  const waterTarget = waterQuery.data?.currentLog?.targetMl ?? goals.waterMl ?? 2500;
  const insights = insightsQuery.data;
  const unreadCount = notifQuery.data?.unreadCount ?? 0;

  const formatMetric = (key: string) => {
    if (!hasEstimated || !totalRanges?.low || !totalRanges?.high) {
      return `${totals[key] ?? 0}`;
    }
    const lo = totalRanges.low[key] ?? 0;
    const hi = totalRanges.high[key] ?? 0;
    return lo === hi ? `${lo}` : `${lo}–${hi}`;
  };

  const calVal = totals.calories ?? 0;
  const calRemaining = Math.round(((goals.calories || 2000) - calVal) * 10) / 10;

  return (
    <Screen scroll={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={dailyQuery.isRefetching}
            onRefresh={() => {
              dailyQuery.refetch();
              waterQuery.refetch();
              insightsQuery.refetch();
            }}
            tintColor={COLORS.accent}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hi, {user?.name?.split(' ')[0] || 'there'}</Text>
            <Text style={styles.date}>{today}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={() => router.push('/reports')} style={styles.iconBtn}>
              <Ionicons name="bar-chart-outline" size={20} color={COLORS.mint} />
            </Pressable>
            <Pressable onPress={() => router.push('/notifications')} style={styles.iconBtn}>
              <Ionicons name="notifications-outline" size={20} color={COLORS.text} />
              {unreadCount > 0 ? <View style={styles.badgeDot} /> : null}
            </Pressable>
          </View>
        </View>

        {/* Motivational Banner */}
        {insights?.motivationalMessage ? (
          <Card style={styles.motivationCard}>
            <Ionicons name="sparkles" size={18} color={COLORS.mint} />
            <Text style={styles.motivationText}>{insights.motivationalMessage}</Text>
          </Card>
        ) : null}

        {/* Added Sugar / Sodium Warning */}
        {((totals.addedSugar ?? 0) > (goals.addedSugar ?? 36) || (totals.sodium ?? 0) > (goals.sodium ?? 2300)) ? (
          <Card style={styles.warnCard}>
            <Text style={styles.warnTitle}>Daily Target Heads-Up</Text>
            {(totals.addedSugar ?? 0) > (goals.addedSugar ?? 36) ? (
              <Text style={styles.warnBody}>
                Your added sugar intake ({totals.addedSugar} g) exceeds your daily target of {goals.addedSugar} g.
              </Text>
            ) : null}
            {(totals.sodium ?? 0) > (goals.sodium ?? 2300) ? (
              <Text style={styles.warnBody}>
                Sodium intake ({totals.sodium} mg) is above your {goals.sodium} mg target.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {/* Uncertain Range Attribution */}
        {hasEstimated && totalRanges?.uncertainMeals?.length > 0 ? (
          <Card style={styles.infoCard}>
            <Text style={styles.infoTitle}>Estimated Range Totals</Text>
            <Text style={styles.infoBody}>
              Contributors: {totalRanges.uncertainMeals.map((m: { mealName: string; caloriesLow: number; caloriesHigh: number }) => `${m.mealName} (${m.caloriesLow}–${m.caloriesHigh} kcal)`).join(', ')}
            </Text>
          </Card>
        ) : null}

        {/* Daily Nutrition Card */}
        <Card style={styles.gap12}>
          <View style={styles.calHeader}>
            <View>
              <Text style={styles.muted}>{t(language, 'calories')}</Text>
              <Text style={styles.calNumber}>
                {formatMetric('calories')} <Text style={styles.unit}>kcal</Text>
              </Text>
            </View>
            <View style={styles.calRight}>
              <Text style={styles.calMeta}>Target: {goals.calories} kcal</Text>
              <Text style={styles.calRemain}>
                {calRemaining >= 0 ? `${calRemaining} kcal ${t(language, 'remaining')}` : `${Math.abs(calRemaining)} kcal ${t(language, 'overTarget')}`}
              </Text>
            </View>
          </View>

          <ProgressBar label={t(language, 'calories')} value={calVal} target={goals.calories || 2000} unit="kcal" rangeText={formatMetric('calories')} />
          <ProgressBar label={t(language, 'protein')} value={totals.protein || 0} target={goals.protein || 120} unit="g" color={COLORS.protein} rangeText={formatMetric('protein')} />
          <ProgressBar label={t(language, 'carbs')} value={totals.carbs || 0} target={goals.carbs || 250} unit="g" color={COLORS.carbs} rangeText={formatMetric('carbs')} />
          <ProgressBar label={t(language, 'fat')} value={totals.fat || 0} target={goals.fat || 65} unit="g" color={COLORS.fat} rangeText={formatMetric('fat')} />
          <ProgressBar label="Added Sugar" value={totals.addedSugar || 0} target={goals.addedSugar || 36} unit="g" color={COLORS.addedSugar} warnOnExceed rangeText={formatMetric('addedSugar')} />

          <View style={styles.microGrid}>
            {NUTRIENT_META.slice(4).map((n) => (
              <View key={n.key} style={styles.microPill}>
                <Text style={styles.microLabel}>{n.label}</Text>
                <Text style={styles.microVal}>{formatMetric(n.key)} {n.unit}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Score, Streaks & NutriAI Shortcut */}
        <View style={styles.grid2}>
          <Card style={styles.halfCard}>
            <Text style={styles.muted}>{t(language, 'nutritionScore')}</Text>
            <Text style={styles.bigNum}>
              {insights?.dailyScore?.score !== null && insights?.dailyScore?.score !== undefined ? `${insights.dailyScore.score}/100` : '—'}
            </Text>
            <Text style={styles.tiny}>
              {insights?.streaks?.mealStreakDays || 0} {t(language, 'streakDays')}
            </Text>
          </Card>

          <Pressable style={styles.halfPressable} onPress={() => router.push('/(tabs)/ai')}>
            <Card style={styles.aiCard}>
              <Ionicons name="sparkles" size={20} color={COLORS.accent} />
              <Text style={styles.aiTitle}>{t(language, 'nutriAi')}</Text>
              <Text style={styles.tiny}>Ask about goals or snap a meal photo</Text>
            </Card>
          </Pressable>
        </View>

        {/* Water & Weight Quick Cards */}
        <Card style={styles.gap10}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.cardTitle}>{t(language, 'water')}</Text>
              <Text style={styles.tiny}>{waterMl} / {waterTarget} ml</Text>
            </View>
            <View style={styles.row8}>
              <Button title="+250ml" variant="secondary" onPress={() => waterMutation.mutate(250)} style={styles.smallBtn} />
              <Button title="+500ml" variant="secondary" onPress={() => waterMutation.mutate(500)} style={styles.smallBtn} />
            </View>
          </View>
          <ProgressBar label="Hydration" value={waterMl} target={waterTarget} unit="ml" color={COLORS.info} />
        </Card>

        <Pressable onPress={() => router.push('/weight')}>
          <Card style={styles.rowBetween}>
            <View>
              <Text style={styles.cardTitle}>{t(language, 'weight')}</Text>
              <Text style={styles.tiny}>
                Latest: {insights?.latestWeight ? `${insights.latestWeight.weightKg} kg (${insights.latestWeight.date})` : user?.profile?.weightKg ? `${user.profile.weightKg} kg` : 'Tap to log weight'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </Card>
        </Pressable>

        {/* Recent Achievements */}
        {insights?.achievements?.some((a: { unlocked: boolean }) => a.unlocked) ? (
          <Card style={styles.gap8}>
            <Text style={styles.cardTitle}>{t(language, 'achievements')}</Text>
            <View style={styles.rowWrap}>
              {insights.achievements
                .filter((a: { unlocked: boolean }) => a.unlocked)
                .map((a: { key: string; title: string }) => (
                  <View key={a.key} style={styles.achieveBadge}>
                    <Ionicons name="trophy-outline" size={13} color={COLORS.mint} />
                    <Text style={styles.achieveText}>{a.title}</Text>
                  </View>
                ))}
            </View>
          </Card>
        ) : null}

        {/* Today's Meals Timeline */}
        <Card style={styles.gap10}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{t(language, 'todaysMeals')} ({meals.length})</Text>
            <Pressable onPress={() => router.push('/calculator')}>
              <Text style={styles.link}>+ {t(language, 'addMeal')}</Text>
            </Pressable>
          </View>
          {meals.length === 0 ? (
            <Text style={styles.muted}>{t(language, 'noMealsToday')}</Text>
          ) : (
            meals.map((meal: { _id: string; mealName: string; category: string; isEstimated?: boolean; loggedNutrition?: { calories: number; protein: number } }) => (
              <Pressable
                key={meal._id}
                onPress={() => router.push({ pathname: '/calculator', params: { editId: meal._id } })}
                style={styles.mealRow}
              >
                <View style={styles.flex1}>
                  <Text style={styles.mealName}>{meal.mealName}</Text>
                  <Text style={styles.tiny}>
                    {meal.category}
                    {meal.isEstimated ? ' • Estimated' : ''}
                  </Text>
                </View>
                <Text style={styles.mealKcal}>{meal.loggedNutrition?.calories ?? 0} kcal</Text>
              </Pressable>
            ))
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  date: { color: COLORS.muted, fontSize: 12 },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.accent },
  motivationCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderColor: COLORS.borderStrong, backgroundColor: 'rgba(55,201,137,0.09)' },
  motivationText: { color: COLORS.mint, fontSize: 13, fontWeight: '600', flex: 1 },
  warnCard: { borderColor: 'rgba(251,191,36,0.4)', backgroundColor: 'rgba(251,191,36,0.1)', gap: 4 },
  warnTitle: { color: COLORS.warn, fontWeight: '700', fontSize: 13 },
  warnBody: { color: COLORS.text, fontSize: 12 },
  infoCard: { borderColor: 'rgba(56,189,248,0.35)', backgroundColor: 'rgba(56,189,248,0.1)', gap: 4 },
  infoTitle: { color: COLORS.info, fontWeight: '700', fontSize: 13 },
  infoBody: { color: COLORS.text, fontSize: 12 },
  gap12: { gap: 12 },
  gap10: { gap: 10 },
  gap8: { gap: 8 },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  calNumber: { color: COLORS.mint, fontSize: 28, fontWeight: '800' },
  unit: { color: COLORS.muted, fontSize: 14, fontWeight: '500' },
  calRight: { alignItems: 'flex-end' },
  calMeta: { color: COLORS.muted, fontSize: 12 },
  calRemain: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  microGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  microPill: { backgroundColor: COLORS.secondary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  microLabel: { color: COLORS.muted, fontSize: 10 },
  microVal: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  grid2: { flexDirection: 'row', gap: 12 },
  halfCard: { flex: 1, gap: 4 },
  halfPressable: { flex: 1 },
  aiCard: { flex: 1, gap: 4, borderColor: COLORS.borderStrong },
  aiTitle: { color: COLORS.mint, fontSize: 15, fontWeight: '800' },
  bigNum: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  muted: { color: COLORS.muted, fontSize: 12 },
  tiny: { color: COLORS.muted, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row8: { flexDirection: 'row', gap: 8 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallBtn: { paddingVertical: 7, paddingHorizontal: 10 },
  achieveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.secondary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.borderStrong },
  achieveText: { color: COLORS.mint, fontSize: 11, fontWeight: '600' },
  mealRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  flex1: { flex: 1 },
  mealName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  mealKcal: { color: COLORS.mint, fontSize: 14, fontWeight: '700' },
  link: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
});
