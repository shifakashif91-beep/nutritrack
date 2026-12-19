import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import api from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'NutriTrack Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  return true;
}

export async function syncLocalReminderSchedules(settings: {
  waterEnabled?: boolean;
  waterIntervalMinutes?: number;
  mealEnabled?: boolean;
  mealTimes?: { breakfast?: string; lunch?: string; dinner?: string };
  dailyCheckInEnabled?: boolean;
  dailyCheckInTime?: string;
}) {
  const granted = await requestNotificationPermissions();
  if (!granted) return false;

  await Notifications.cancelAllScheduledNotificationsAsync();

  if (settings.waterEnabled) {
    const mins = Number(settings.waterIntervalMinutes) || 120;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hydration Reminder',
        body: 'Time to log a glass of water in NutriTrack.',
        data: { route: '/water' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1800, mins * 60),
        repeats: true,
      },
    });
  }

  if (settings.mealEnabled && settings.mealTimes) {
    const entries: Array<[string, string | undefined]> = [
      ['Breakfast', settings.mealTimes.breakfast],
      ['Lunch', settings.mealTimes.lunch],
      ['Dinner', settings.mealTimes.dinner],
    ];
    for (const [label, hhmm] of entries) {
      if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) continue;
      const [hour, minute] = hhmm.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${label} Reminder`,
          body: `Don't forget to log your ${label.toLowerCase()} in NutriTrack.`,
          data: { route: '/(tabs)/add' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
    }
  }

  if (settings.dailyCheckInEnabled && settings.dailyCheckInTime && /^\d{2}:\d{2}$/.test(settings.dailyCheckInTime)) {
    const [hour, minute] = settings.dailyCheckInTime.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Daily Nutrition Check-In',
        body: 'Review today’s meals, water intake, and nutrition score.',
        data: { route: '/(tabs)' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
  }

  try {
    const pushRes = await Notifications.getExpoPushTokenAsync();
    if (pushRes?.data) {
      await api.post('/notifications/push-token', { token: pushRes.data });
    }
  } catch {
    // Expo push token requires EAS projectId in production builds; local reminders still work
  }

  return true;
}
