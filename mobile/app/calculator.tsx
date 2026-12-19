import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO, MEASUREMENT_UNITS, NUTRIENT_META } from '../src/utils/nutrition';

interface IngredientDraft {
  foodId: string | null;
  foodName: string;
  foodSource: string;
  externalId: string | null;
  imageUrl?: string;
  quantity: string;
  unit: string;
  baseQuantity: number;
  baseUnit: string;
  densityGPerMl?: number | null;
  servingSizeGrams?: number | null;
  servings?: unknown[];
  nutritionPerBase: Record<string, number | null>;
}

export default function MealCalculatorScreen() {
  const params = useLocalSearchParams<{ date?: string; editId?: string; prefillFood?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mealName, setMealName] = useState('');
  const [date, setDate] = useState(params.date || getTodayISO());
  const [category, setCategory] = useState('Lunch');
  const [servings, setServings] = useState('1');
  const [servingsConsumed, setServingsConsumed] = useState('1');
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState('all');
  const [searchResults, setSearchResults] = useState<Record<string, unknown>[]>([]);
  const [searching, setSearching] = useState(false);
  const [previewTotals, setPreviewTotals] = useState<Record<string, number | null> | null>(null);
  const [calcError, setCalcError] = useState('');

  useEffect(() => {
    if (params.editId) {
      api.get(`/meals/${params.editId}`).then(({ data }) => {
        const m = data.meal;
        setMealName(m.mealName);
        setDate(m.date);
        setCategory(m.category);
        setServings(String(m.servings || 1));
        setServingsConsumed(String(m.servingsConsumed || 1));
        setIngredients(
          (m.ingredients || []).map((i: Record<string, unknown>) => ({
            foodId: (i.foodId as string) || null,
            foodName: String(i.foodName),
            foodSource: String(i.foodSource || 'custom'),
            externalId: (i.externalId as string) || null,
            imageUrl: String(i.imageUrl || ''),
            quantity: String(i.quantity),
            unit: String(i.unit || 'g'),
            baseQuantity: Number(i.baseQuantity) || 100,
            baseUnit: String(i.baseUnit || 'g'),
            densityGPerMl: (i.densityGPerMl as number) || null,
            servingSizeGrams: (i.servingSizeGrams as number) || null,
            servings: (i.servings as unknown[]) || [],
            nutritionPerBase: (i.nutritionPerBase as Record<string, number | null>) || {},
          }))
        );
      });
    } else if (params.prefillFood) {
      try {
        const food = JSON.parse(params.prefillFood);
        addFood(food);
      } catch {
        // Ignore malformed param
      }
    }
  }, [params.editId, params.prefillFood]);

  const runSearch = async (sourceOverride?: string) => {
    const activeSource = sourceOverride ?? searchSource;
    if (!searchQuery.trim() && activeSource === 'all') return;
    setSearching(true);
    try {
      const { data } = await api.get('/nutrition/search', {
        params: {
          q: searchQuery.trim(),
          source: activeSource,
          includeExternal: searchQuery.trim().length >= 2 ? 'true' : 'false',
        },
      });
      setSearchResults((data.foods || []).slice(0, 30));
    } catch (err) {
      Alert.alert('Search failed', getApiErrorMessage(err));
    } finally {
      setSearching(false);
    }
  };

  const addFood = (food: Record<string, unknown>) => {
    setIngredients((prev) => [
      ...prev,
      {
        foodId: (food._id as string) || null,
        foodName: String(food.name),
        foodSource: String(food.source || 'custom'),
        externalId: (food.externalId as string) || null,
        imageUrl: String(food.imageUrl || ''),
        quantity: String(food.baseQuantity || 100),
        unit: String(food.baseUnit || 'g'),
        baseQuantity: Number(food.baseQuantity) || 100,
        baseUnit: String(food.baseUnit || 'g'),
        densityGPerMl: (food.densityGPerMl as number) || null,
        servingSizeGrams: (food.servingSizeGrams as number) || null,
        servings: (food.servings as unknown[]) || [],
        nutritionPerBase: (food.nutritionPerBase as Record<string, number | null>) || {},
      },
    ]);
    setSearchResults([]);
  };

  // Authoritative server-side preview via existing /api/nutrition/calculate endpoint
  useEffect(() => {
    if (ingredients.length === 0) {
      setPreviewTotals(null);
      setCalcError('');
      return;
    }
    const timer = setTimeout(async () => {
      setCalcError('');
      try {
        const { data } = await api.post('/nutrition/calculate', {
          servings: Number(servings) || 1,
          servingsConsumed: Number(servingsConsumed) || 1,
          ingredients: ingredients.map((i) => ({ ...i, quantity: Number(i.quantity) || 0 })),
        });
        setPreviewTotals(data.loggedNutrition || data.totalNutrition);
      } catch (err) {
        setCalcError(getApiErrorMessage(err));
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [ingredients, servings, servingsConsumed]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        mealName: mealName.trim(),
        date,
        category,
        servings: Number(servings) || 1,
        servingsConsumed: Number(servingsConsumed) || 1,
        ingredients: ingredients.map((i) => ({ ...i, quantity: Number(i.quantity) || 0 })),
      };
      if (params.editId) {
        return api.put(`/meals/${params.editId}`, payload);
      }
      return api.post('/meals', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      Alert.alert('Saved', 'Meal logged and daily totals updated.');
      router.back();
    },
    onError: (err) => Alert.alert('Cannot Save', getApiErrorMessage(err)),
  });

  return (
    <Screen>
      <Card style={styles.card}>
        <Input label="Meal Name" value={mealName} onChangeText={setMealName} placeholder="e.g. Chicken Rice Bowl" />
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} /></View>
          <View style={styles.flex1}><Input label="Servings Eaten" value={servingsConsumed} onChangeText={setServingsConsumed} keyboardType="decimal-pad" /></View>
        </View>
        <View style={styles.chipRow}>
          {['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map((c) => (
            <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}>
              <Text style={styles.chipText}>{c}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Add Ingredients</Text>
        <View style={styles.searchRow}>
          <View style={styles.flex1}>
            <Input value={searchQuery} onChangeText={setSearchQuery} placeholder="Search chicken, banana, milk..." onSubmitEditing={() => runSearch()} />
          </View>
          <Button title="Search" onPress={() => runSearch()} loading={searching} />
        </View>
        <View style={styles.chipRow}>
          {['all', 'local', 'usda', 'cnf', 'openfoodfacts'].map((src) => (
            <Pressable
              key={src}
              onPress={() => {
                setSearchSource(src);
                if (searchQuery.trim()) runSearch(src);
              }}
              style={[styles.unitChip, searchSource === src && styles.chipActive]}
            >
              <Text style={styles.unitText}>{src}</Text>
            </Pressable>
          ))}
        </View>

        {searchResults.map((food, idx) => {
          const n = (food.nutritionPerBase as Record<string, number>) || {};
          const img = String(food.imageUrl || '');
          return (
            <Pressable key={String(food._id || food.externalId || idx)} onPress={() => addFood(food)} style={styles.resultRow}>
              {img ? (
                <Image source={{ uri: img }} style={styles.thumb} />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Ionicons name="restaurant-outline" size={18} color={COLORS.mint} />
                </View>
              )}
              <View style={styles.flex1}>
                <Text style={styles.foodName}>{String(food.name)}</Text>
                <Text style={styles.sub}>{String(food.source)} • {n.calories ?? 0} kcal / {String(food.baseQuantity)}{String(food.baseUnit)}</Text>
              </View>
              <Ionicons name="add-circle" size={22} color={COLORS.accent} />
            </Pressable>
          );
        })}
      </Card>

      {ingredients.map((ing, idx) => (
        <Card key={`${ing.foodName}-${idx}`} style={styles.ingCard}>
          <View style={styles.rowBetween}>
            <View style={styles.ingHeader}>
              {ing.imageUrl ? (
                <Image source={{ uri: ing.imageUrl }} style={styles.thumbSmall} />
              ) : (
                <View style={styles.thumbSmallPlaceholder}>
                  <Ionicons name="nutrition-outline" size={16} color={COLORS.mint} />
                </View>
              )}
              <Text style={[styles.foodName, styles.flex1]}>{ing.foodName}</Text>
            </View>
            <Pressable onPress={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}>
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </Pressable>
          </View>
          <View style={styles.row2}>
            <View style={styles.flex1}>
              <Input
                label="Quantity"
                value={ing.quantity}
                onChangeText={(v) => setIngredients((prev) => prev.map((item, i) => (i === idx ? { ...item, quantity: v } : item)))}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.unitBox}>
              <Text style={styles.unitLabel}>Unit: {ing.unit}</Text>
              <View style={styles.chipRow}>
                {MEASUREMENT_UNITS.slice(0, 6).map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => setIngredients((prev) => prev.map((item, i) => (i === idx ? { ...item, unit: u } : item)))}
                    style={[styles.unitChip, ing.unit === u && styles.chipActive]}
                  >
                    <Text style={styles.unitText}>{u}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </Card>
      ))}

      {calcError ? <Text style={styles.error}>{calcError}</Text> : null}

      {previewTotals ? (
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Server-Calculated Nutrition</Text>
          <View style={styles.grid}>
            {NUTRIENT_META.map((m) => (
              <View key={m.key} style={styles.pill}>
                <Text style={styles.sub}>{m.label}</Text>
                <Text style={styles.pillVal}>
                  {m.key === 'addedSugar' && previewTotals[m.key] === null ? 'Unknown' : `${previewTotals[m.key] ?? 0} ${m.unit}`}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Button
        title={params.editId ? 'Update Meal' : 'Save Meal'}
        onPress={() => {
          if (!mealName.trim()) return Alert.alert('Missing', 'Please enter a meal name.');
          if (ingredients.length === 0) return Alert.alert('Missing', 'Add at least one ingredient.');
          saveMutation.mutate();
        }}
        loading={saveMutation.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  ingCard: { gap: 10 },
  row2: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flex1: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  thumb: { width: 42, height: 42, borderRadius: 10, backgroundColor: COLORS.secondary },
  thumbPlaceholder: { width: 42, height: 42, borderRadius: 10, backgroundColor: 'rgba(55,201,137,0.12)', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  ingHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 },
  thumbSmall: { width: 34, height: 34, borderRadius: 8, backgroundColor: COLORS.secondary },
  thumbSmallPlaceholder: { width: 34, height: 34, borderRadius: 8, backgroundColor: 'rgba(55,201,137,0.12)', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  foodName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 11 },
  unitBox: { flex: 1.5, gap: 4 },
  unitLabel: { color: COLORS.muted, fontSize: 11 },
  unitChip: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  unitText: { color: COLORS.text, fontSize: 11 },
  error: { color: COLORS.warn, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { backgroundColor: COLORS.secondary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  pillVal: { color: COLORS.mint, fontSize: 12, fontWeight: '700' },
});
