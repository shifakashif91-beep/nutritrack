import React, { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';

export default function FoodDatabaseScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [foods, setFoods] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/nutrition/search', {
        params: { q: query.trim(), source, includeExternal: query.trim().length >= 2 ? 'true' : 'false' },
      });
      setFoods(data.foods || []);
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Input label="Search Foods" value={query} onChangeText={setQuery} placeholder="Chicken, oats, banana..." onSubmitEditing={search} />
        <View style={styles.row}>
          {['all', 'local', 'usda', 'cnf', 'openfoodfacts'].map((s) => (
            <Pressable key={s} onPress={() => setSource(s)} style={[styles.chip, source === s && styles.chipActive]}>
              <Text style={styles.chipText}>{s}</Text>
            </Pressable>
          ))}
        </View>
        <Button title="Search Database & APIs" onPress={search} loading={loading} />
      </Card>

      {foods.map((f, idx) => {
        const n = (f.nutritionPerBase as Record<string, number | null>) || {};
        const img = String(f.imageUrl || '');
        return (
          <Card key={String(f._id || f.externalId || idx)} style={styles.foodCard}>
            <View style={styles.foodHeader}>
              {img ? (
                <Image source={{ uri: img }} style={styles.thumb} />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Ionicons name="restaurant-outline" size={20} color={COLORS.mint} />
                </View>
              )}
              <View style={styles.flex1}>
                <Text style={styles.name}>{String(f.name)}</Text>
                <Text style={styles.sub}>
                  {String(f.source)} • {String(f.category)} • Per {String(f.baseQuantity)}{String(f.baseUnit)}
                </Text>
              </View>
            </View>
            <Text style={styles.macros}>
              {n.calories ?? 0} kcal • P {n.protein ?? 0}g • C {n.carbs ?? 0}g • F {n.fat ?? 0}g • Added Sugar: {n.addedSugar === null || n.addedSugar === undefined ? 'Unknown' : `${n.addedSugar}g`}
            </Text>
            <Button
              title="Use in Meal Calculator"
              variant="secondary"
              onPress={() => router.push({ pathname: '/calculator', params: { prefillFood: JSON.stringify(f) } })}
            />
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 11, fontWeight: '600' },
  foodCard: { gap: 8 },
  foodHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex1: { flex: 1 },
  thumb: { width: 46, height: 46, borderRadius: 12, backgroundColor: COLORS.secondary },
  thumbPlaceholder: { width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(55,201,137,0.12)', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  macros: { color: COLORS.mint, fontSize: 12, fontWeight: '600' },
});
