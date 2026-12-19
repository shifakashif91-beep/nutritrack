import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Svg, { Polyline, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO } from '../src/utils/nutrition';

interface WeightEntry {
  _id: string;
  date: string;
  weightKg: number;
  note?: string;
}

export default function WeightTrackerScreen() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayISO());
  const [weightKg, setWeightKg] = useState('');
  const [note, setNote] = useState('');

  const weightQuery = useQuery({
    queryKey: ['weight'],
    queryFn: async () => (await api.get('/weight')).data,
  });

  const addMutation = useMutation({
    mutationFn: () => api.post('/weight', { date, weightKg: Number(weightKg), note }),
    onSuccess: () => {
      setWeightKg('');
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['weight'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      Alert.alert('Saved', 'Weight recorded and synced.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/weight/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['weight'] }),
  });

  const logs: WeightEntry[] = weightQuery.data?.logs || [];
  const chartLogs = logs.slice(0, 10).reverse();

  const renderChart = () => {
    if (chartLogs.length < 2) return null;
    const width = 300;
    const height = 110;
    const vals = chartLogs.map((l) => l.weightKg);
    const min = Math.min(...vals) - 1;
    const max = Math.max(...vals) + 1;
    const span = max - min || 1;
    const coords = chartLogs.map((l, idx) => {
      const x = 16 + (idx / (chartLogs.length - 1)) * (width - 32);
      const y = height - 16 - ((l.weightKg - min) / span) * (height - 32);
      return { x, y };
    });
    const points = coords.map((c) => `${c.x},${c.y}`).join(' ');
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>Weight Trend (kg)</Text>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          <Polyline fill="none" stroke={COLORS.accent} strokeWidth={3} points={points} />
          {coords.map((c, idx) => (
            <Circle key={idx} cx={c.x} cy={c.y} r={4} fill={COLORS.mint} />
          ))}
        </Svg>
      </Card>
    );
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Log Weight</Text>
        <View style={styles.row}>
          <View style={styles.flex1}><Input label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} /></View>
          <View style={styles.flex1}><Input label="Weight (kg)" value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" placeholder="70.5" /></View>
        </View>
        <Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="Morning fasted" />
        <Button title="Record Weight" onPress={() => weightKg && addMutation.mutate()} loading={addMutation.isPending} />
      </Card>

      {renderChart()}

      <Card style={styles.card}>
        <Text style={styles.title}>Weight History</Text>
        {logs.length === 0 ? (
          <Text style={styles.sub}>No weight entries logged yet.</Text>
        ) : (
          logs.map((l) => (
            <View key={l._id} style={styles.logRow}>
              <View>
                <Text style={styles.weightVal}>{l.weightKg} kg</Text>
                <Text style={styles.sub}>{l.date}{l.note ? ` • ${l.note}` : ''}</Text>
              </View>
              <Pressable onPress={() => deleteMutation.mutate(l._id)}>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  weightVal: { color: COLORS.mint, fontSize: 15, fontWeight: '800' },
});
