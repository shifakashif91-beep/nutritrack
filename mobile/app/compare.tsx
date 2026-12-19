import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api from '../src/services/api';
import { NUTRIENT_META } from '../src/utils/nutrition';

export default function CompareFoodsScreen() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Record<string, unknown>[]>([]);
  const [slot, setSlot] = useState<'A' | 'B'>('A');
  const [foodA, setFoodA] = useState<Record<string, unknown> | null>(null);
  const [foodB, setFoodB] = useState<Record<string, unknown> | null>(null);

  const search = async () => {
    if (!query.trim()) return;
    const { data } = await api.get('/nutrition/search', { params: { q: query.trim(), includeExternal: 'true' } });
    setResults((data.foods || []).slice(0, 8));
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <View style={styles.row}>
          <Button title="Pick Food A" variant={slot === 'A' ? 'primary' : 'secondary'} onPress={() => setSlot('A')} style={styles.flex1} />
          <Button title="Pick Food B" variant={slot === 'B' ? 'primary' : 'secondary'} onPress={() => setSlot('B')} style={styles.flex1} />
        </View>
        <View style={styles.row}>
          <View style={styles.flex1}><Input value={query} onChangeText={setQuery} placeholder="Search foods..." onSubmitEditing={search} /></View>
          <Button title="Search" onPress={search} />
        </View>
        {results.map((f, idx) => (
          <Pressable
            key={String(f._id || idx)}
            onPress={() => {
              if (slot === 'A') { setFoodA(f); setSlot('B'); } else { setFoodB(f); }
              setResults([]);
            }}
            style={styles.pickRow}
          >
            <Text style={styles.pickText}>Set {slot}: {String(f.name)}</Text>
          </Pressable>
        ))}
      </Card>

      {foodA && foodB ? (
        <Card style={styles.card}>
          <Text style={styles.title}>{String(foodA.name)} vs {String(foodB.name)}</Text>
          {NUTRIENT_META.map((m) => {
            const nA = (foodA.nutritionPerBase as Record<string, number | null>) || {};
            const nB = (foodB.nutritionPerBase as Record<string, number | null>) || {};
            const fmt = (val: number | null | undefined) =>
              m.key === 'addedSugar' && (val === null || val === undefined) ? 'Unknown' : `${val ?? 0} ${m.unit}`;
            return (
              <View key={m.key} style={styles.compRow}>
                <Text style={styles.label}>{m.label}</Text>
                <Text style={styles.valA}>{fmt(nA[m.key])}</Text>
                <Text style={styles.valB}>{fmt(nB[m.key])}</Text>
              </View>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  flex1: { flex: 1 },
  pickRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  pickText: { color: COLORS.mint, fontSize: 13, fontWeight: '600' },
  title: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  compRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  label: { color: COLORS.muted, fontSize: 12, flex: 1.2 },
  valA: { color: COLORS.mint, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
  valB: { color: COLORS.info, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
});
