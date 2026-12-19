import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { ProgressBar } from '../src/components/ui/ProgressBar';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO } from '../src/utils/nutrition';

export default function WaterTrackerScreen() {
  const queryClient = useQueryClient();
  const [date] = useState(getTodayISO());
  const [customMl, setCustomMl] = useState('300');

  const waterQuery = useQuery({
    queryKey: ['water', date],
    queryFn: async () => (await api.get('/water', { params: { date } })).data,
  });

  const addMutation = useMutation({
    mutationFn: (amountMl: number) => api.post('/water', { date, amountMl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['water', date] });
      queryClient.invalidateQueries({ queryKey: ['insights', date] });
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const current = waterQuery.data?.currentLog;
  const totalMl = current?.totalAmountMl ?? 0;
  const targetMl = current?.targetMl ?? 2500;
  const history = waterQuery.data?.history || [];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Today&apos;s Hydration ({date})</Text>
        <ProgressBar label="Water" value={totalMl} target={targetMl} unit="ml" color={COLORS.info} />
        <View style={styles.row}>
          <View style={styles.flex1}><Button title="+250 ml" variant="secondary" onPress={() => addMutation.mutate(250)} /></View>
          <View style={styles.flex1}><Button title="+500 ml" variant="secondary" onPress={() => addMutation.mutate(500)} /></View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex1}><Input label="Custom (ml)" value={customMl} onChangeText={setCustomMl} keyboardType="numeric" /></View>
          <Button title="Add" onPress={() => Number(customMl) > 0 && addMutation.mutate(Number(customMl))} loading={addMutation.isPending} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Recent Records</Text>
        {history.map((h: { _id: string; date: string; totalAmountMl: number; targetMl: number }) => (
          <View key={h._id} style={styles.histRow}>
            <Text style={styles.text}>{h.date}</Text>
            <Text style={styles.val}>{h.totalAmountMl} / {h.targetMl} ml</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  flex1: { flex: 1 },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  text: { color: COLORS.text, fontSize: 13 },
  val: { color: COLORS.info, fontSize: 13, fontWeight: '700' },
});
