import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';

export default function MyIngredientsScreen() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [totalSugar, setTotalSugar] = useState('');
  const [addedSugar, setAddedSugar] = useState('');

  const query = useQuery({
    queryKey: ['my-ingredients'],
    queryFn: async () => (await api.get('/foods', { params: { mineOnly: 'true' } })).data,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/foods', {
        name: name.trim(),
        baseQuantity: 100,
        baseUnit: 'g',
        nutritionPerBase: {
          calories: Number(calories) || 0,
          protein: Number(protein) || 0,
          carbs: Number(carbs) || 0,
          fat: Number(fat) || 0,
          totalSugar: Number(totalSugar) || 0,
          addedSugar: addedSugar.trim() === '' ? null : Number(addedSugar),
        },
      }),
    onSuccess: () => {
      setName('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setTotalSugar('');
      setAddedSugar('');
      queryClient.invalidateQueries({ queryKey: ['my-ingredients'] });
      Alert.alert('Saved', 'Custom ingredient created.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/foods/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-ingredients'] }),
  });

  const items = query.data?.foods || [];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Create Custom Ingredient (per 100g)</Text>
        <Input label="Food Name *" value={name} onChangeText={setName} placeholder="e.g. Homemade Daal" />
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Calories" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" /></View>
          <View style={styles.flex1}><Input label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" /></View>
        </View>
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Carbs (g)" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" /></View>
          <View style={styles.flex1}><Input label="Fat (g)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" /></View>
        </View>
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Total Sugar (g)" value={totalSugar} onChangeText={setTotalSugar} keyboardType="decimal-pad" /></View>
          <View style={styles.flex1}><Input label="Added Sugar (optional)" value={addedSugar} onChangeText={setAddedSugar} keyboardType="decimal-pad" placeholder="Blank if unknown" /></View>
        </View>
        <Button title="Save Ingredient" onPress={() => name.trim() && createMutation.mutate()} loading={createMutation.isPending} />
      </Card>

      {items.map((f: { _id: string; name: string; nutritionPerBase?: { calories: number; protein: number } }) => (
        <Card key={f._id} style={styles.rowBetween}>
          <View>
            <Text style={styles.foodName}>{f.name}</Text>
            <Text style={styles.sub}>{f.nutritionPerBase?.calories ?? 0} kcal • P {f.nutritionPerBase?.protein ?? 0}g</Text>
          </View>
          <Pressable onPress={() => deleteMutation.mutate(f._id)}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  row2: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  foodName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
});
