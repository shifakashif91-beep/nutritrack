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

export default function RecipesScreen() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [servings, setServings] = useState('2');
  const [foodSearch, setFoodSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Record<string, unknown>[]>([]);
  const [ingredients, setIngredients] = useState<Record<string, unknown>[]>([]);

  const query = useQuery({
    queryKey: ['recipes'],
    queryFn: async () => (await api.get('/recipes')).data,
  });

  const searchFoods = async () => {
    if (!foodSearch.trim()) return;
    const { data } = await api.get('/nutrition/search', { params: { q: foodSearch.trim(), includeExternal: 'false' } });
    setSearchResults((data.foods || []).slice(0, 6));
  };

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/recipes', {
        name: name.trim(),
        servings: Number(servings) || 1,
        ingredients,
      }),
    onSuccess: () => {
      setName('');
      setIngredients([]);
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      Alert.alert('Saved', 'Recipe created.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const logToToday = useMutation({
    mutationFn: (recipe: { _id: string; name: string; servings: number }) =>
      api.post('/meals', {
        mealName: recipe.name,
        date: getTodayISO(),
        category: 'Lunch',
        recipeRef: recipe._id,
        servings: recipe.servings,
        servingsConsumed: 1,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      Alert.alert('Logged', '1 serving logged to today.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/recipes/${id}/duplicate`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recipes'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/recipes/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recipes'] }),
  });

  const recipes = query.data?.recipes || [];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Create Recipe</Text>
        <Input label="Recipe Name *" value={name} onChangeText={setName} placeholder="e.g. Protein Oats Bowl" />
        <Input label="Servings *" value={servings} onChangeText={setServings} keyboardType="decimal-pad" />
        <View style={styles.row}>
          <View style={styles.flex1}><Input label="Add Ingredient" value={foodSearch} onChangeText={setFoodSearch} placeholder="Search local foods" onSubmitEditing={searchFoods} /></View>
          <Button title="Find" onPress={searchFoods} />
        </View>
        {searchResults.map((f, idx) => (
          <Pressable
            key={String(f._id || idx)}
            onPress={() => {
              setIngredients((prev) => [...prev, {
                foodId: f._id || null,
                foodName: f.name,
                foodSource: f.source,
                quantity: f.baseQuantity || 100,
                unit: f.baseUnit || 'g',
                baseQuantity: f.baseQuantity || 100,
                baseUnit: f.baseUnit || 'g',
                nutritionPerBase: f.nutritionPerBase,
              }]);
              setSearchResults([]);
            }}
            style={styles.pickRow}
          >
            <Text style={styles.pickText}>+ {String(f.name)} ({String(f.baseQuantity)}{String(f.baseUnit)})</Text>
          </Pressable>
        ))}
        <Text style={styles.sub}>Selected ingredients: {ingredients.map((i) => String(i.foodName)).join(', ') || 'None'}</Text>
        <Button title="Save Recipe" onPress={() => name.trim() && ingredients.length > 0 && createMutation.mutate()} loading={createMutation.isPending} />
      </Card>

      {recipes.map((r: { _id: string; name: string; servings: number; perServingNutrition?: { calories: number; protein: number } }) => (
        <Card key={r._id} style={styles.card}>
          <Text style={styles.title}>{r.name}</Text>
          <Text style={styles.sub}>
            Makes {r.servings} servings • {r.perServingNutrition?.calories ?? 0} kcal / serving (P {r.perServingNutrition?.protein ?? 0}g)
          </Text>
          <View style={styles.actions}>
            <Button title="Log 1 Serving" onPress={() => logToToday.mutate(r)} style={styles.smallBtn} />
            <Button title="Duplicate" variant="secondary" onPress={() => duplicateMutation.mutate(r._id)} style={styles.smallBtn} />
            <Button title="Delete" variant="danger" onPress={() => deleteMutation.mutate(r._id)} style={styles.smallBtn} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  flex1: { flex: 1 },
  pickRow: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  pickText: { color: COLORS.mint, fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallBtn: { paddingVertical: 8, paddingHorizontal: 12 },
});
