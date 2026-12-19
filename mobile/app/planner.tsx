import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO } from '../src/utils/nutrition';

export default function MealPlannerScreen() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('Lunch');
  const [selectedRecipeId, setSelectedRecipeId] = useState('');

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: async () => (await api.get('/plans')).data,
  });

  const recipesQuery = useQuery({
    queryKey: ['recipes'],
    queryFn: async () => (await api.get('/recipes')).data,
  });

  const addMutation = useMutation({
    mutationFn: () => api.post('/plans', { date, category, recipeId: selectedRecipeId, servingsConsumed: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      Alert.alert('Planned', 'Meal added to plan.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const logMutation = useMutation({
    mutationFn: ({ planId, itemId }: { planId: string; itemId: string }) => api.post(`/plans/${planId}/log/${itemId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      Alert.alert('Logged', 'Planned meal moved to your daily food log.');
    },
  });

  const deletePlan = useMutation({
    mutationFn: (id: string) => api.delete(`/plans/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plans'] }),
  });

  const recipes = recipesQuery.data?.recipes || [];
  const plans = plansQuery.data?.plans || [];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Plan a Meal</Text>
        <Input label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        <View style={styles.row}>
          {['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map((c) => (
            <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}>
              <Text style={styles.chipText}>{c}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.sub}>Select Recipe:</Text>
        {recipes.map((r: { _id: string; name: string }) => (
          <Pressable key={r._id} onPress={() => setSelectedRecipeId(r._id)} style={[styles.chip, selectedRecipeId === r._id && styles.chipActive]}>
            <Text style={styles.chipText}>{r.name}</Text>
          </Pressable>
        ))}
        <Button title="Add to Meal Plan" onPress={() => selectedRecipeId && addMutation.mutate()} loading={addMutation.isPending} />
      </Card>

      {plans.map((p: { _id: string; date: string; plannedMeals: Array<{ _id: string; mealName: string; category: string }> }) => (
        <Card key={p._id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>{p.date}</Text>
            <Button title="Delete Day" variant="danger" onPress={() => deletePlan.mutate(p._id)} style={styles.smallBtn} />
          </View>
          {(p.plannedMeals || []).map((item) => (
            <View key={item._id} style={styles.planRow}>
              <View style={styles.flex1}>
                <Text style={styles.itemTitle}>{item.mealName}</Text>
                <Text style={styles.sub}>{item.category}</Text>
              </View>
              <Button title="Log Now" variant="secondary" onPress={() => logMutation.mutate({ planId: p._id, itemId: item._id })} style={styles.smallBtn} />
            </View>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  planRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8 },
  flex1: { flex: 1 },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 10 },
});
