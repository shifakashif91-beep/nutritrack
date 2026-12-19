import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { syncLocalReminderSchedules } from '../src/services/notifications';

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
  });

  const [prefs, setPrefs] = useState({
    waterEnabled: true,
    waterIntervalMinutes: '120',
    mealEnabled: true,
    goalProgressEnabled: true,
    dailySummaryEnabled: true,
    weeklySummaryEnabled: true,
    achievementsEnabled: true,
    dailyCheckInEnabled: true,
    dailyCheckInTime: '21:00',
  });

  useEffect(() => {
    const p = query.data?.preferences;
    if (p) {
      setPrefs({
        waterEnabled: p.waterEnabled ?? true,
        waterIntervalMinutes: String(p.waterIntervalMinutes ?? 120),
        mealEnabled: p.mealEnabled ?? true,
        goalProgressEnabled: p.goalProgressEnabled ?? true,
        dailySummaryEnabled: p.dailySummaryEnabled ?? true,
        weeklySummaryEnabled: p.weeklySummaryEnabled ?? true,
        achievementsEnabled: p.achievementsEnabled ?? true,
        dailyCheckInEnabled: p.dailyCheckInEnabled ?? true,
        dailyCheckInTime: p.dailyCheckInTime ?? '21:00',
      });
    }
  }, [query.data]);

  const savePrefs = useMutation({
    mutationFn: async () => {
      const payload = { ...prefs, waterIntervalMinutes: Number(prefs.waterIntervalMinutes) || 120 };
      const { data } = await api.put('/notifications/preferences', payload);
      await syncLocalReminderSchedules(data.preferences);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      Alert.alert('Saved', 'Notification preferences and local reminders updated.');
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const markOneRead = async (id: string, route?: string) => {
    await api.put(`/notifications/${id}/read`);
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    if (route) router.push(route as never);
  };

  const notifications = query.data?.notifications || [];

  const toggles: Array<[keyof typeof prefs, string]> = [
    ['waterEnabled', 'Water Reminders'],
    ['mealEnabled', 'Meal Reminders'],
    ['goalProgressEnabled', 'Goal Progress Alerts'],
    ['dailySummaryEnabled', 'Daily Summaries'],
    ['weeklySummaryEnabled', 'Weekly Summaries'],
    ['achievementsEnabled', 'Achievements'],
    ['dailyCheckInEnabled', 'Daily Check-In'],
  ];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Notification Controls</Text>
        {toggles.map(([key, label]) => (
          <View key={key} style={styles.toggleRow}>
            <Text style={styles.label}>{label}</Text>
            <Switch
              value={Boolean(prefs[key])}
              onValueChange={(v) => setPrefs((p) => ({ ...p, [key]: v }))}
              trackColor={{ true: COLORS.accent, false: COLORS.elevated }}
            />
          </View>
        ))}
        <Input
          label="Water Reminder Interval (minutes)"
          value={prefs.waterIntervalMinutes}
          onChangeText={(v) => setPrefs((p) => ({ ...p, waterIntervalMinutes: v }))}
          keyboardType="numeric"
        />
        <Input
          label="Daily Check-In Time (HH:MM)"
          value={prefs.dailyCheckInTime}
          onChangeText={(v) => setPrefs((p) => ({ ...p, dailyCheckInTime: v }))}
        />
        <Button title="Save Preferences & Sync Reminders" onPress={() => savePrefs.mutate()} loading={savePrefs.isPending} />
      </Card>

      <Card style={styles.card}>
        <View style={styles.toggleRow}>
          <Text style={styles.title}>Notification Centre ({query.data?.unreadCount ?? 0} unread)</Text>
          <Button title="Mark All Read" variant="ghost" onPress={markAllRead} />
        </View>
        {notifications.length === 0 ? (
          <Text style={styles.sub}>No notifications yet.</Text>
        ) : (
          notifications.map((n: { _id: string; title: string; body: string; read: boolean; route?: string }) => (
            <Pressable key={n._id} onPress={() => markOneRead(n._id, n.route)} style={[styles.notifRow, !n.read && styles.unread]}>
              <Text style={styles.notifTitle}>{n.title}</Text>
              <Text style={styles.sub}>{n.body}</Text>
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  label: { color: COLORS.text, fontSize: 13 },
  sub: { color: COLORS.muted, fontSize: 12 },
  notifRow: { padding: 10, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary, gap: 4 },
  unread: { borderColor: COLORS.accent },
  notifTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
});
