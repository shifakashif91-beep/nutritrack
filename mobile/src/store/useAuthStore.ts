import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { I18nManager } from 'react-native';
import api, { TOKEN_STORAGE_KEY, setOnUnauthorized } from '../services/api';
import type { LanguageCode } from '../i18n/translations';

export interface UserProfile {
  heightCm?: number | null;
  weightKg?: number | null;
  age?: number | null;
  sex?: 'male' | 'female' | null;
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goalType?: 'maintain' | 'cut' | 'bulk';
  hasHealthConsiderations?: boolean;
  preferredUnitSystem?: 'metric' | 'imperial';
}

export interface NutritionGoals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  addedSugar: number;
  sodium: number;
  waterMl: number;
}

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  profile?: UserProfile;
  nutritionGoals?: NutritionGoals;
  preferences?: {
    language?: LanguageCode;
    biometricEnabled?: boolean;
    appLockTimeoutMinutes?: number;
    timezone?: string;
  };
  notificationSettings?: Record<string, unknown>;
}

interface AuthState {
  user: MobileUser | null;
  initialized: boolean;
  locked: boolean;
  language: LanguageCode;
  bootstrap: () => Promise<void>;
  setSession: (user: MobileUser, token?: string) => Promise<void>;
  updateUser: (user: MobileUser) => void;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setLocked: (locked: boolean) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setOnUnauthorized(() => {
    set({ user: null, locked: false });
  });

  return {
    user: null,
    initialized: false,
    locked: false,
    language: 'en',

    bootstrap: async () => {
      try {
        // Keep native I18nManager LTR so dynamic direction styles on Screen & Tabs always stay in sync
        if (I18nManager.isRTL) {
          I18nManager.allowRTL(false);
          I18nManager.forceRTL(false);
        }
        const token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
        if (!token) {
          set({ user: null, initialized: true, locked: false });
          return;
        }
        const { data } = await api.get('/auth/me');
        const user = data.user as MobileUser;
        const lang: LanguageCode = user?.preferences?.language === 'ur' ? 'ur' : 'en';
        const shouldLock = Boolean(user?.preferences?.biometricEnabled);
        set({ user, initialized: true, language: lang, locked: shouldLock });
      } catch {
        await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
        set({ user: null, initialized: true, locked: false });
      }
    },

    setSession: async (user, token) => {
      if (token) {
        await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token);
      }
      const lang: LanguageCode = user?.preferences?.language === 'ur' ? 'ur' : get().language;
      set({ user, language: lang, locked: false });
    },

    updateUser: (user) => {
      const lang: LanguageCode = user?.preferences?.language === 'ur' ? 'ur' : get().language;
      set({ user, language: lang });
    },

    setLanguage: async (lang) => {
      set({ language: lang });
      if (get().user) {
        try {
          const { data } = await api.put('/users/preferences', { language: lang });
          set({ user: data.user });
        } catch {
          // Keep UI preference even if sync fails briefly
        }
      }
    },

    setLocked: (locked) => set({ locked }),

    logout: async () => {
      try {
        await api.post('/auth/logout');
      } catch {
        // Proceed with local token deletion
      }
      await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
      set({ user: null, locked: false });
    },
  };
});
