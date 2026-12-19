import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useQueryClient } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO } from '../src/utils/nutrition';

export default function BarcodeScannerScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<{ found: boolean; food?: Record<string, unknown> } | null>(null);
  const [grams, setGrams] = useState('100');
  const [loading, setLoading] = useState(false);

  // Unknown barcode manual entry state
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');

  const handleBarcode = async (code: string) => {
    if (loading || scannedCode === code) return;
    setScannedCode(code);
    setLoading(true);
    try {
      const { data } = await api.get(`/foods/barcode/${encodeURIComponent(code)}`);
      setLookupResult(data);
    } catch (err) {
      Alert.alert('Lookup Error', getApiErrorMessage(err));
      setScannedCode(null);
    } finally {
      setLoading(false);
    }
  };

  const confirmLogScanned = async () => {
    if (!lookupResult?.food) return;
    const food = lookupResult.food;
    setLoading(true);
    try {
      await api.post('/meals', {
        mealName: String(food.name),
        date: getTodayISO(),
        category: 'Snacks',
        ingredients: [{
          foodId: food._id || null,
          foodName: food.name,
          foodSource: food.source,
          externalId: food.externalId || scannedCode,
          quantity: Number(grams) || 100,
          unit: 'g',
          baseQuantity: food.baseQuantity || 100,
          baseUnit: food.baseUnit || 'g',
          nutritionPerBase: food.nutritionPerBase,
        }],
      });
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      Alert.alert('Logged', `${food.name} added to today's diary.`);
      router.replace('/(tabs)/diary');
    } catch (err) {
      Alert.alert('Log Failed', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const saveUnknownToIngredients = async () => {
    if (!manualName.trim() || !manualCalories) {
      return Alert.alert('Missing', 'Product name and calories are required.');
    }
    setLoading(true);
    try {
      const { data } = await api.post('/foods', {
        name: manualName.trim(),
        externalId: scannedCode,
        baseQuantity: 100,
        baseUnit: 'g',
        nutritionPerBase: {
          calories: Number(manualCalories) || 0,
          protein: Number(manualProtein) || 0,
          carbs: Number(manualCarbs) || 0,
          fat: Number(manualFat) || 0,
        },
      });
      Alert.alert('Saved', 'Product saved to My Ingredients.');
      setLookupResult({ found: true, food: data.food });
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!permission) return <Screen><Text style={styles.text}>Checking camera permission...</Text></Screen>;
  if (!permission.granted) {
    return (
      <Screen>
        <Card style={styles.card}>
          <Text style={styles.title}>Camera Permission Required</Text>
          <Text style={styles.sub}>Allow camera access to scan packaged food barcodes.</Text>
          <Button title="Grant Camera Permission" onPress={requestPermission} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {!scannedCode ? (
        <View style={styles.cameraWrap}>
          <CameraView
            style={styles.camera}
            onBarcodeScanned={(res) => handleBarcode(res.data)}
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          />
          <Text style={styles.hint}>Point camera at product barcode</Text>
        </View>
      ) : lookupResult?.found && lookupResult.food ? (
        <Card style={styles.card}>
          <Text style={styles.title}>{String(lookupResult.food.name)}</Text>
          <Text style={styles.sub}>
            Source: {String(lookupResult.food.source)} • {String((lookupResult.food.nutritionPerBase as Record<string, unknown>)?.calories ?? 0)} kcal / {String(lookupResult.food.baseQuantity)}{String(lookupResult.food.baseUnit)}
          </Text>
          <Input label="Portion (grams)" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" />
          <Button title="Confirm & Log to Today" onPress={confirmLogScanned} loading={loading} />
          <Button title="Scan Another" variant="secondary" onPress={() => { setScannedCode(null); setLookupResult(null); }} />
        </Card>
      ) : (
        <Card style={styles.card}>
          <Text style={styles.title}>Barcode Not Found ({scannedCode})</Text>
          <Text style={styles.sub}>Enter nutrition values per 100g manually to save to My Ingredients:</Text>
          <Input label="Product Name" value={manualName} onChangeText={setManualName} />
          <Input label="Calories (kcal)" value={manualCalories} onChangeText={setManualCalories} keyboardType="decimal-pad" />
          <Input label="Protein (g)" value={manualProtein} onChangeText={setManualProtein} keyboardType="decimal-pad" />
          <Input label="Carbs (g)" value={manualCarbs} onChangeText={setManualCarbs} keyboardType="decimal-pad" />
          <Input label="Fat (g)" value={manualFat} onChangeText={setManualFat} keyboardType="decimal-pad" />
          <Button title="Save to My Ingredients" onPress={saveUnknownToIngredients} loading={loading} />
          <Button title="Scan Again" variant="ghost" onPress={() => { setScannedCode(null); setLookupResult(null); }} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraWrap: { height: 380, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000' },
  camera: { flex: 1 },
  hint: { color: COLORS.text, textAlign: 'center', padding: 12, backgroundColor: COLORS.card },
  card: { gap: 12 },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12 },
  text: { color: COLORS.text },
});
