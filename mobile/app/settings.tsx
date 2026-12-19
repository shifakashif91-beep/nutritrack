import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { useAuthStore } from '../src/store/useAuthStore';
import { t } from '../src/i18n/translations';

export default function SettingsScreen() {
  const { user, updateUser, language, setLanguage } = useAuthStore();
  const g = user?.nutritionGoals || { calories: 2000, protein: 120, carbs: 250, fat: 65, fibre: 28, addedSugar: 36, sodium: 2300, waterMl: 2500 };

  const [calories, setCalories] = useState(String(g.calories));
  const [protein, setProtein] = useState(String(g.protein));
  const [carbs, setCarbs] = useState(String(g.carbs));
  const [fat, setFat] = useState(String(g.fat));
  const [addedSugar, setAddedSugar] = useState(String(g.addedSugar));
  const [waterMl, setWaterMl] = useState(String(g.waterMl));
  const [biometric, setBiometric] = useState(Boolean(user?.preferences?.biometricEnabled));
  const [timeoutMin, setTimeoutMin] = useState(String(user?.preferences?.appLockTimeoutMinutes ?? 0));
  const [saving, setSaving] = useState(false);

  const saveGoals = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/users/goals', {
        calories: Number(calories),
        protein: Number(protein),
        carbs: Number(carbs),
        fat: Number(fat),
        addedSugar: Number(addedSugar),
        waterMl: Number(waterMl),
      });
      updateUser(data.user);
      const warnText = data.warnings?.length ? `\n\nNote: ${data.warnings.join(' ')}` : '';
      Alert.alert('Saved', `Nutrition targets updated.${warnText}`);
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleBiometric = async (nextVal: boolean) => {
    if (nextVal) {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hw || !enrolled) {
        return Alert.alert('Unavailable', 'Set up fingerprint or Face ID in device settings first.');
      }
    }
    setBiometric(nextVal);
    const { data } = await api.put('/users/preferences', {
      biometricEnabled: nextVal,
      appLockTimeoutMinutes: Number(timeoutMin) || 0,
    });
    updateUser(data.user);
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Nutrition Targets</Text>
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Calories (kcal)" value={calories} onChangeText={setCalories} keyboardType="numeric" /></View>
          <View style={styles.flex1}><Input label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="numeric" /></View>
        </View>
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Carbs (g)" value={carbs} onChangeText={setCarbs} keyboardType="numeric" /></View>
          <View style={styles.flex1}><Input label="Fat (g)" value={fat} onChangeText={setFat} keyboardType="numeric" /></View>
        </View>
        <View style={styles.row2}>
          <View style={styles.flex1}><Input label="Added Sugar (g)" value={addedSugar} onChangeText={setAddedSugar} keyboardType="numeric" /></View>
          <View style={styles.flex1}><Input label="Water (ml)" value={waterMl} onChangeText={setWaterMl} keyboardType="numeric" /></View>
        </View>
        <Button title="Save Targets" onPress={saveGoals} loading={saving} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>{t(language, 'language')}</Text>
        <Text style={styles.sub}>NutriAI always responds in English regardless of UI language.</Text>
        <View style={styles.row2}>
          <Pressable onPress={() => setLanguage('en')} style={[styles.chip, language === 'en' && styles.chipActive]}>
            <Text style={styles.chipText}>{t(language, 'english')}</Text>
          </Pressable>
          <Pressable onPress={() => setLanguage('ur')} style={[styles.chip, language === 'ur' && styles.chipActive]}>
            <Text style={styles.chipText}>{t(language, 'urdu')}</Text>
          </Pressable>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Biometric App Lock</Text>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>Fingerprint / Face ID Unlock</Text>
          <Switch value={biometric} onValueChange={toggleBiometric} trackColor={{ true: COLORS.accent, false: COLORS.elevated }} />
        </View>
        <Input
          label="Lock Timeout (minutes, 0 = immediate)"
          value={timeoutMin}
          onChangeText={setTimeoutMin}
          keyboardType="numeric"
        />
        <Button
          title="Save Lock Timeout"
          variant="secondary"
          onPress={async () => {
            const { data } = await api.put('/users/preferences', { appLockTimeoutMinutes: Number(timeoutMin) || 0 });
            updateUser(data.user);
            Alert.alert('Saved', 'App lock timeout updated.');
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12 },
  label: { color: COLORS.text, fontSize: 13 },
  row2: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flex1: { flex: 1 },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.secondary },
  chipActive: { borderColor: COLORS.accent, backgroundColor: 'rgba(55,201,137,0.16)' },
  chipText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
});
