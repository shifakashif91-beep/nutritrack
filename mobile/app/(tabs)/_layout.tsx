import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { useAuthStore } from '../../src/store/useAuthStore';
import { t } from '../../src/i18n/translations';
import { mediumImpact, selectionHaptic } from '../../src/utils/haptics';

export default function TabsLayout() {
  const language = useAuthStore((s) => s.language);

  return (
    <Tabs
      screenListeners={{
        tabPress: (e) => {
          if (e.target?.includes('add')) {
            mediumImpact();
          } else {
            selectionHaptic();
          }
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarStyle: [styles.tabBar, { direction: language === 'ur' ? 'rtl' : 'ltr' }],
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t(language, 'home'),
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="diary"
        options={{
          title: t(language, 'diary'),
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: t(language, 'add'),
          tabBarIcon: () => (
            <View style={styles.addBtn}>
              <Ionicons name="add" size={26} color={COLORS.accentDark} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: t(language, 'nutriAi'),
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t(language, 'profile'),
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.secondary,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    height: 66,
    paddingBottom: 8,
    paddingTop: 6,
  },
  label: { fontSize: 11, fontWeight: '600' },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
});
