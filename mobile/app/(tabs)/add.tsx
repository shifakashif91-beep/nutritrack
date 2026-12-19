import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';

const ACTIONS = [
  { route: '/calculator', title: 'Meal Calculator', sub: 'Build a meal ingredient-by-ingredient', icon: 'calculator-outline' as const },
  { route: '/barcode', title: 'Scan Barcode', sub: 'Scan packaged foods via camera', icon: 'barcode-outline' as const },
  { route: '/ai-photo', title: 'AI Meal Photo', sub: 'Identify foods from camera or gallery', icon: 'camera-outline' as const },
  { route: '/water', title: 'Water Tracker', sub: 'Log water and track hydration goal', icon: 'water-outline' as const },
  { route: '/weight', title: 'Log Weight', sub: 'Record weight and view progress trend', icon: 'scale-outline' as const },
  { route: '/ingredients', title: 'My Ingredients', sub: 'Create or edit custom ingredients', icon: 'nutrition-outline' as const },
  { route: '/recipes', title: 'My Recipes', sub: 'Build multi-serving personal recipes', icon: 'book-outline' as const },
];

export default function AddHubScreen() {
  const router = useRouter();

  return (
    <Screen>
      <Text style={styles.title}>Quick Add</Text>
      <Text style={styles.sub}>Choose how you want to log nutrition today.</Text>
      <View style={styles.list}>
        {ACTIONS.map((a) => (
          <Pressable key={a.route} onPress={() => router.push(a.route as never)}>
            <Card style={styles.row}>
              <View style={styles.iconBox}>
                <Ionicons name={a.icon} size={22} color={COLORS.accent} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.itemTitle}>{a.title}</Text>
                <Text style={styles.sub}>{a.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12 },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBox: { width: 42, height: 42, borderRadius: 12, backgroundColor: 'rgba(55,201,137,0.14)', alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1, gap: 2 },
  itemTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
});
