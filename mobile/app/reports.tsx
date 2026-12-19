import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Svg, { Rect } from 'react-native-svg';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO, shiftDateISO } from '../src/utils/nutrition';

export default function ReportsScreen() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [exporting, setExporting] = useState(false);
  const today = getTodayISO();

  const reportQuery = useQuery({
    queryKey: ['report', period, today],
    queryFn: async () =>
      (await api.get(period === 'weekly' ? '/insights/weekly-report' : '/insights/monthly-report', { params: { endDate: today } })).data,
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const startDate = shiftDateISO(today, -29);
      const res = await api.get('/nutrition/export', { params: { startDate, endDate: today }, responseType: 'text' });
      const fileUri = `${FileSystem.documentDirectory}nutritrack-${startDate}-to-${today}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, String(res.data), { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Export NutriTrack CSV' });
      } else {
        Alert.alert('Saved', `CSV written to ${fileUri}`);
      }
    } catch (err) {
      Alert.alert('Export Failed', getApiErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const r = reportQuery.data?.report;
  const prev = reportQuery.data?.previousPeriodComparison;
  const chartDays = (r?.days || []).slice(-7);
  const maxCal = Math.max(2000, ...chartDays.map((d: { calories: number }) => d.calories || 0));

  return (
    <Screen>
      <View style={styles.row}>
        <View style={styles.flex1}><Button title="Weekly" variant={period === 'weekly' ? 'primary' : 'secondary'} onPress={() => setPeriod('weekly')} /></View>
        <View style={styles.flex1}><Button title="Monthly" variant={period === 'monthly' ? 'primary' : 'secondary'} onPress={() => setPeriod('monthly')} /></View>
      </View>

      {r ? (
        <>
          <Card style={styles.card}>
            <Text style={styles.title}>{period === 'weekly' ? 'Weekly Summary' : 'Monthly Summary'}</Text>
            <Text style={styles.sub}>Active Logged Days: {r.activeLoggedDays} / {r.totalDays} (unlogged days are not counted as goals met)</Text>
            <Text style={styles.metric}>Avg Calories: {r.averages.calories} kcal</Text>
            <Text style={styles.metric}>Avg Macros: P {r.averages.protein}g • C {r.averages.carbs}g • F {r.averages.fat}g</Text>
            <Text style={styles.metric}>Avg Score: {r.averages.score !== null ? `${r.averages.score}/100` : '—'}</Text>
            <Text style={styles.metric}>Goal Achievement: {r.goalAchievementPct}% • Water Consistency: {r.waterConsistencyPct}%</Text>
            {r.weightChangeKg !== null ? <Text style={styles.metric}>Weight Change: {r.weightChangeKg > 0 ? `+${r.weightChangeKg}` : r.weightChangeKg} kg</Text> : null}
            {prev ? (
              <Text style={styles.sub}>Previous 30d: {prev.averages.calories} kcal/day ({prev.activeLoggedDays} active days)</Text>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.title}>Last 7 Days Calorie Bars</Text>
            <Svg width="100%" height={110} viewBox="0 0 280 110">
              {chartDays.map((d: { date: string; calories: number }, idx: number) => {
                const barH = Math.max(4, Math.round(((d.calories || 0) / maxCal) * 85));
                return (
                  <Rect
                    key={d.date}
                    x={12 + idx * 38}
                    y={95 - barH}
                    width={24}
                    height={barH}
                    rx={4}
                    fill={d.calories > 0 ? COLORS.accent : COLORS.elevated}
                  />
                );
              })}
            </Svg>
          </Card>
        </>
      ) : null}

      <Button title="Export 30-Day CSV" variant="secondary" onPress={exportCsv} loading={exporting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  card: { gap: 8 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12 },
  metric: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
});
