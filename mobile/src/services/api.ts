import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const TOKEN_STORAGE_KEY = 'nutritrack_auth_token';

function resolveBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('10.0.2.2')) {
    return envUrl.replace(/\/$/, '');
  }

  // When running inside Expo Go on a physical device, infer the dev machine LAN IP
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:5000/api`;
    }
  }

  if (envUrl) return envUrl.replace(/\/$/, '');
  if (Platform.OS === 'android') return 'http://10.0.2.2:5000/api';
  return 'http://localhost:5000/api';
}

export const API_BASE_URL = resolveBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

let onUnauthorizedCallback: (() => void) | null = null;
export function setOnUnauthorized(cb: (() => void) | null) {
  onUnauthorizedCallback = cb;
}

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err?.response?.status;
    if (status === 401 && !err?.config?.url?.includes('/auth/login') && !err?.config?.url?.includes('/auth/register')) {
      await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
      onUnauthorizedCallback?.();
    }
    return Promise.reject(err);
  }
);

export function getApiErrorMessage(err: unknown): string {
  const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
  if (anyErr?.response?.data?.message) return anyErr.response.data.message;
  if (anyErr?.message?.includes('Network Error')) {
    return `Cannot reach NutriTrack server (${API_BASE_URL}). Check your internet or EXPO_PUBLIC_API_URL.`;
  }
  return anyErr?.message || 'Something went wrong.';
}

export default api;
