import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';
import { getTodayISO, shiftDateISO } from '../../src/utils/nutrition';

interface MealItem {
  _id: string;
  date: string;
  mealName: string;
  category: string;
  hasPhoto?: boolean;
  isEstimated?: boolean;
  isUncertain?: boolean;
  loggedNutrition?: { calories: number; protein: number; carbs: number; fat: number };
  nutritionRange?: { low?: { calories: number }; high?: { calories: number } };
}

function MealPhotoPreview({ mealId, hasPhoto }: { mealId: string; hasPhoto?: boolean }) {
  const query = useQuery({
    queryKey: ['meal-photo', mealId],
    enabled: Boolean(hasPhoto),
    queryFn: async () => (await api.get(`/meals/${mealId}/photo`)).data,
  });

  if (!hasPhoto || !query.data?.dataBase64) return null;
  return (
    <Image
      source={{ uri: `data:${query.data.mimeType};base64,${query.data.dataBase64}` }}
      style={styles.photo}
      resizeMode="cover"
    />
  );
}

export default function DiaryScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayISO());
  const [mode, setMode] = useState<'calendar' | 'timeline'>('calendar');

  const dailyQuery = useQuery({
    queryKey: ['daily', date],
    queryFn: async () => (await api.get('/nutrition/daily', { params: { date } })).data,
  });

  const waterQuery = useQuery({
    queryKey: ['water', date],
    queryFn: async () => (await api.get('/water', { params: { date } })).data,
  });

  const timelineQuery = useQuery({
    queryKey: ['weekly-diary', date],
    enabled: mode === 'timeline',
    queryFn: async () => (await api.get('/nutrition/weekly', { params: { endDate: date } })).data,
  });

  const deleteMeal = useMutation({
    mutationFn: (id: string) => api.delete(`/meals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      queryClient.invalidateQueries({ queryKey: ['weekly-diary'] });
    },
  });

  const duplicateMeal = useMutation({
    mutationFn: ({ id, targetDate }: { id: string; targetDate: string }) =>
      api.post(`/meals/${id}/duplicate`, { date: targetDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      Alert.alert('Copied', 'Meal duplicated.');
    },
  });

  const copyPreviousDay = useMutation({
    mutationFn: () => api.post('/meals/copy-day', { sourceDate: shiftDateISO(date, -1), targetDate: date }),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['daily', date] });
      Alert.alert('Day Copied', `Copied ${data.copiedCount} meal(s) from yesterday.`);
    },
    onError: (err) => Alert.alert('Notice', getApiErrorMessage(err)),
  });

  const handleAttachPhoto = async (mealId: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission required', 'Please allow photo library access.');
    const res = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6 });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    try {
      await api.post(`/meals/${mealId}/photo`, { mimeType: 'image/jpeg', dataBase64: res.assets[0].base64 });
      queryClient.invalidateQueries({ queryKey: ['daily', date] });
      queryClient.invalidateQueries({ queryKey: ['meal-photo', mealId] });
    } catch (err) {
      Alert.alert('Upload Failed', getApiErrorMessage(err));
    }
  };

  const handleDeletePhoto = async (mealId: string) => {
    await api.delete(`/meals/${mealId}/photo`);
    queryClient.invalidateQueries({ queryKey: ['daily', date] });
    queryClient.invalidateQueries({ queryKey: ['meal-photo', mealId] });
  };

  const meals: MealItem[] = dailyQuery.data?.meals || [];
  const totals = dailyQuery.data?.totals || {};
  const ranges = dailyQuery.data?.totalRanges;

  return (
    <Screen scroll={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.title}>Diary</Text>
          <View style={styles.toggleRow}>
            <Pressable onPress={() => setMode('calendar')} style={[styles.toggleBtn, mode === 'calendar' && styles.toggleActive]}>
              <Text style={styles.toggleText}>Calendar</Text>
            </Pressable>
            <Pressable onPress={() => setMode('timeline')} style={[styles.toggleBtn, mode === 'timeline' && styles.toggleActive]}>
              <Text style={styles.toggleText}>Timeline</Text>
            </Pressable>
          </View>
        </View>

        {/* Date Selector */}
        <Card style={styles.dateBar}>
          <Pressable onPress={() => setDate((d) => shiftDateISO(d, -1))} style={styles.navBtn}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text} />
          </Pressable>
          <Pressable onPress={() => setDate(getTodayISO())}>
            <Text style={styles.dateText}>{date === getTodayISO() ? `Today (${date})` : date}</Text>
          </Pressable>
          <Pressable onPress={() => setDate((d) => shiftDateISO(d, 1))} style={styles.navBtn}>
            <Ionicons name="chevron-forward" size={20} color={COLORS.text} />
          </Pressable>
        </Card>

        {mode === 'calendar' ? (
          <>
            <Card style={styles.summaryCard}>
              <Text style={styles.cardTitle}>
                Totals: {ranges?.hasEstimated && ranges.low.calories !== ranges.high.calories ? `${ranges.low.calories}–${ranges.high.calories}` : totals.calories ?? 0} kcal
              </Text>
              <Text style={styles.sub}>
                P {totals.protein ?? 0}g • C {totals.carbs ?? 0}g • F {totals.fat ?? 0}g • Water {waterQuery.data?.currentLog?.totalAmountMl ?? 0} ml
              </Text>
              <View style={styles.rowGap}>
                <Button title="Copy Yesterday" variant="secondary" onPress={() => copyPreviousDay.mutate()} loading={copyPreviousDay.isPending} style={styles.flex1} />
                <Button title="+ Add Meal" onPress={() => router.push({ pathname: '/calculator', params: { date } })} style={styles.flex1} />
              </View>
            </Card>

            {meals.map((meal) => (
              <Card key={meal._id} style={styles.mealCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={styles.cat}>{meal.category}{meal.isEstimated ? ' • Estimated' : ''}</Text>
                    <Text style={styles.mealName}>{meal.mealName}</Text>
                    <Text style={styles.sub}>
                      {meal.isEstimated && meal.nutritionRange?.low
                        ? `${meal.nutritionRange.low.calories}–${meal.nutritionRange.high?.calories} kcal`
                        : `${meal.loggedNutrition?.calories ?? 0} kcal`}{' '}
                      • P {meal.loggedNutrition?.protein ?? 0}g
                    </Text>
                  </View>
                </View>

                <MealPhotoPreview mealId={meal._id} hasPhoto={meal.hasPhoto} />

                <View style={styles.actions}>
                  <Pressable onPress={() => router.push({ pathname: '/calculator', params: { editId: meal._id } })} style={styles.actionPill}>
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => duplicateMeal.mutate({ id: meal._id, targetDate: getTodayISO() })} style={styles.actionPill}>
                    <Text style={styles.actionText}>Repeat Today</Text>
                  </Pressable>
                  <Pressable onPress={() => handleAttachPhoto(meal._id)} style={styles.actionPill}>
                    <Text style={styles.actionText}>{meal.hasPhoto ? 'Replace Photo' : 'Add Photo'}</Text>
                  </Pressable>
                  {meal.hasPhoto ? (
                    <Pressable onPress={() => handleDeletePhoto(meal._id)} style={styles.actionPill}>
                      <Text style={styles.dangerText}>Remove Photo</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => deleteMeal.mutate(meal._id)} style={styles.actionPill}>
                    <Text style={styles.dangerText}>Delete</Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          </>
        ) : (
          (timelineQuery.data?.days || []).slice().reverse().map((day: { date: string; mealCount: number; calories: number; protein: number; carbs: number; fat: number }) => (
            <Pressable key={day.date} onPress={() => { setDate(day.date); setMode('calendar'); }}>
              <Card style={styles.rowBetween}>
                <View>
                  <Text style={styles.mealName}>{day.date}</Text>
                  <Text style={styles.sub}>{day.mealCount} meals • P {day.protein}g • C {day.carbs}g • F {day.fat}g</Text>
                </View>
                <Text style={styles.kcalText}>{day.calories} kcal</Text>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  toggleRow: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: 12, padding: 3, borderWidth: 1, borderColor: COLORS.border },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9 },
  toggleActive: { backgroundColor: COLORS.accent },
  toggleText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  dateBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  navBtn: { padding: 6 },
  dateText: { color: COLORS.mint, fontSize: 14, fontWeight: '700' },
  summaryCard: { gap: 10 },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  rowGap: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  mealCard: { gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cat: { color: COLORS.mint, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  mealName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  kcalText: { color: COLORS.mint, fontSize: 14, fontWeight: '800' },
  photo: { width: '100%', height: 150, borderRadius: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionPill: { backgroundColor: COLORS.secondary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  actionText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  dangerText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
});
