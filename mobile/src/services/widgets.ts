import * as SecureStore from 'expo-secure-store';
import api, { TOKEN_STORAGE_KEY } from './api';
import { getTodayISO } from '../utils/nutrition';

export interface NutritionWidgetSnapshot {
  date: string;
  caloriesConsumed: number;
  caloriesTarget: number;
  caloriesRemaining: number;
  proteinConsumed: number;
  proteinTarget: number;
  waterMl: number;
  waterTargetMl: number;
  updatedAt: string;
}

/**
 * Fetches authenticated nutrition & water widget snapshot for native home-screen widgets
 * (Android AppWidget / iOS WidgetKit via EAS dev build). Returns null if unauthenticated
 * or session expired so private data is never exposed when logged out.
 */
export async function fetchWidgetSnapshot(): Promise<NutritionWidgetSnapshot | null> {
  const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  if (!token) return null;

  try {
    const today = getTodayISO();
    const [dailyRes, waterRes] = await Promise.all([
      api.get('/nutrition/daily', { params: { date: today } }),
      api.get('/water', { params: { date: today } }),
    ]);

    const totals = dailyRes.data?.totals || {};
    const goals = dailyRes.data?.goals || {};
    const calTarget = goals.calories || 2000;
    const calConsumed = totals.calories || 0;

    return {
      date: today,
      caloriesConsumed: calConsumed,
      caloriesTarget: calTarget,
      caloriesRemaining: Math.max(0, Math.round((calTarget - calConsumed) * 10) / 10),
      proteinConsumed: totals.protein || 0,
      proteinTarget: goals.protein || 120,
      waterMl: waterRes.data?.currentLog?.totalAmountMl ?? 0,
      waterTargetMl: waterRes.data?.currentLog?.targetMl ?? goals.waterMl ?? 2500,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
