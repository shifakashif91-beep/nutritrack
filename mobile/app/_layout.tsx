import React, { useEffect, useRef } from 'react';
import { AppState, ActivityIndicator, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { COLORS } from '../src/theme/colors';
import { useAuthStore } from '../src/store/useAuthStore';
import { BiometricLockModal } from '../src/components/BiometricLockModal';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, initialized, bootstrap, setLocked } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Refetch React Query queries & enforce biometric app-lock timeout on foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'background' || state === 'inactive') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active') {
        const currentUser = useAuthStore.getState().user;
        const bio = currentUser?.preferences?.biometricEnabled;
        const timeoutMin = currentUser?.preferences?.appLockTimeoutMinutes ?? 0;
        if (bio && backgroundedAt.current) {
          const elapsedMin = (Date.now() - backgroundedAt.current) / 60000;
          if (timeoutMin === 0 || elapsedMin >= timeoutMin) {
            setLocked(true);
          }
        }
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [setLocked]);

  // Handle tapping notifications to navigate cleanly
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const route = resp.notification.request.content.data?.route;
      if (typeof route === 'string' && useAuthStore.getState().user) {
        router.push(route as never);
      }
    });
    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    if (!initialized) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, initialized, segments, router]);

  if (!initialized) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <>
      {children}
      <BiometricLockModal />
    </>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <AuthGate>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.secondary },
            headerTintColor: COLORS.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: COLORS.bg },
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="calculator" options={{ title: 'Meal Calculator' }} />
          <Stack.Screen name="barcode" options={{ title: 'Scan Barcode' }} />
          <Stack.Screen name="ai-photo" options={{ title: 'AI Meal Photo Analysis' }} />
          <Stack.Screen name="foods" options={{ title: 'Food Database' }} />
          <Stack.Screen name="ingredients" options={{ title: 'My Ingredients' }} />
          <Stack.Screen name="recipes" options={{ title: 'My Recipes' }} />
          <Stack.Screen name="planner" options={{ title: 'Meal Planner' }} />
          <Stack.Screen name="shopping-list" options={{ title: 'Shopping Lists' }} />
          <Stack.Screen name="water" options={{ title: 'Water Tracker' }} />
          <Stack.Screen name="weight" options={{ title: 'Weight Tracker' }} />
          <Stack.Screen name="compare" options={{ title: 'Food Comparison' }} />
          <Stack.Screen name="reports" options={{ title: 'Nutrition Reports' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings" options={{ title: 'Goals & Settings' }} />
          <Stack.Screen name="support" options={{ title: 'Help & Privacy' }} />
          <Stack.Screen name="admin" options={{ title: 'Admin Dashboard' }} />
        </Stack>
      </AuthGate>
    </QueryClientProvider>
  );
}
