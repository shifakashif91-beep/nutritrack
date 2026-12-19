import React, { useState } from 'react';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import api, { getApiErrorMessage } from '../src/services/api';
import { getTodayISO } from '../src/utils/nutrition';

interface PhotoAnalysis {
  mealName: string;
  detectedFoods: string[];
  followUpQuestions: string[];
  uncertaintyNote: string;
  low: Record<string, number | null>;
  high: Record<string, number | null>;
  summary: string;
}

export default function AiPhotoScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
  const [mealName, setMealName] = useState('');
  const [logging, setLogging] = useState(false);

  const pickImage = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission required', 'Please grant camera/gallery access.');

    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6 });

    if (!res.canceled && res.assets?.[0]?.base64) {
      setImageBase64(res.assets[0].base64);
      setAnalysis(null);
    }
  };

  const runAnalysis = async () => {
    if (!imageBase64) return;
    setAnalyzing(true);
    try {
      const { data } = await api.post('/ai/analyze-photo', {
        mimeType: 'image/jpeg',
        imageBase64,
        notes,
      });
      setAnalysis(data.analysis);
      setMealName(data.analysis.mealName || 'Photo Meal');
    } catch (err) {
      Alert.alert('Analysis Failed', getApiErrorMessage(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const confirmAndLog = async () => {
    if (!analysis || !imageBase64) return;
    setLogging(true);
    try {
      // Prepare & confirm via explicit user tap on this screen
      const { data } = await api.post('/meals', {
        mealName: mealName.trim() || analysis.mealName,
        date: getTodayISO(),
        category: 'Lunch',
        ingredients: [
          {
            foodName: `${mealName.trim() || analysis.mealName} (Photo estimate)`,
            foodSource: 'custom',
            quantity: 1,
            unit: 'serving',
            baseQuantity: 1,
            baseUnit: 'serving',
            nutritionPerBase: analysis.low,
          },
        ],
      });
      const mealId = data.meal?._id;
      if (mealId) {
        await api.post(`/meals/${mealId}/photo`, { mimeType: 'image/jpeg', dataBase64: imageBase64 });
      }
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      Alert.alert('Logged', 'Photo meal saved to today’s diary.');
      router.replace('/(tabs)/diary');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setLogging(false);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Snap or Upload a Meal Photo</Text>
        <Text style={styles.sub}>NutriAI identifies possible foods, asks portion questions, and estimates ranges — never auto-logged.</Text>
        <View style={styles.row2}>
          <View style={styles.flex1}><Button title="Camera" onPress={() => pickImage(true)} /></View>
          <View style={styles.flex1}><Button title="Gallery" variant="secondary" onPress={() => pickImage(false)} /></View>
        </View>
        {imageBase64 ? (
          <>
            <Image source={{ uri: `data:image/jpeg;base64,${imageBase64}` }} style={styles.preview} />
            <Input label="Extra details (optional: cooking oil, portion size)" value={notes} onChangeText={setNotes} placeholder="e.g. 2 rotis and 1 cup salan" />
            <Button title="Analyze with NutriAI" onPress={runAnalysis} loading={analyzing} />
          </>
        ) : null}
      </Card>

      {analysis ? (
        <Card style={styles.card}>
          <Text style={styles.title}>Review Estimated Foods & Ranges</Text>
          <Input label="Editable Meal Name" value={mealName} onChangeText={setMealName} />
          <Text style={styles.sub}>Detected: {analysis.detectedFoods.join(', ')}</Text>
          <Text style={styles.range}>
            Estimated Energy: {analysis.low.calories ?? 0}–{analysis.high.calories ?? 0} kcal • Protein: {analysis.low.protein ?? 0}–{analysis.high.protein ?? 0} g
          </Text>
          <Text style={styles.warn}>{analysis.uncertaintyNote}</Text>
          {analysis.followUpQuestions.length > 0 ? (
            <View style={styles.qBox}>
              <Text style={styles.qTitle}>Details that would narrow this estimate:</Text>
              {analysis.followUpQuestions.map((q, i) => (
                <Text key={i} style={styles.sub}>• {q}</Text>
              ))}
            </View>
          ) : null}
          <Button title="Confirm & Log to Today's Diary" onPress={confirmAndLog} loading={logging} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  preview: { width: '100%', height: 200, borderRadius: 14 },
  range: { color: COLORS.mint, fontSize: 14, fontWeight: '700' },
  warn: { color: COLORS.warn, fontSize: 12 },
  qBox: { backgroundColor: COLORS.secondary, padding: 10, borderRadius: 10, gap: 4 },
  qTitle: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
});
