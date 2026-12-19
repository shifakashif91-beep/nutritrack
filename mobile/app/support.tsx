import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';
import { useAuthStore } from '../src/store/useAuthStore';

export default function SupportAndPrivacyScreen() {
  const logout = useAuthStore((s) => s.logout);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sendFeedback = async () => {
    if (!subject.trim() || !message.trim()) return Alert.alert('Missing', 'Subject and message are required.');
    setSubmitting(true);
    try {
      await api.post('/users/support', { type: 'feedback', subject: subject.trim(), message: message.trim(), platform: 'mobile' });
      setSubject('');
      setMessage('');
      Alert.alert('Submitted', 'Thank you! Your feedback has been recorded.');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const exportPersonalData = async () => {
    try {
      const { data } = await api.get('/users/export-data');
      const uri = `${FileSystem.documentDirectory}nutritrack-personal-export.json`;
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(data, null, 2), { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
    } catch (err) {
      Alert.alert('Export Error', getApiErrorMessage(err));
    }
  };

  const deleteAccount = () => {
    Alert.alert(
      'Delete Account Permanently?',
      'This deletes your account, meals, photos, recipes, ingredients, plans, water logs, weight history, and notifications permanently.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/users/account');
              await logout();
            } catch (err) {
              Alert.alert('Error', getApiErrorMessage(err));
            }
          },
        },
      ]
    );
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>FAQs & Troubleshooting</Text>
        <Text style={styles.faqQ}>How does total vs added sugar work?</Text>
        <Text style={styles.sub}>Natural sugars in fruit or milk count toward Total Sugar. Daily sugar warnings only trigger on Added Sugar.</Text>
        <Text style={styles.faqQ}>Why does NutriAI show calorie ranges?</Text>
        <Text style={styles.sub}>When a food is missing from the database, NutriAI estimates a low–high range instead of inventing fake exact numbers.</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Report a Bug or Suggestion</Text>
        <Input label="Subject" value={subject} onChangeText={setSubject} placeholder="Brief summary" />
        <Input label="Details" value={message} onChangeText={setMessage} placeholder="Describe the issue or idea" multiline />
        <Button title="Submit Feedback" onPress={sendFeedback} loading={submitting} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Privacy & Data Management</Text>
        <Text style={styles.sub}>Your meal photos, logs, and targets are strictly tied to your account. Deleting your account removes all private records and photos.</Text>
        <View style={styles.rowGap}>
          <Button title="Export My Data (JSON)" variant="secondary" onPress={exportPersonalData} />
          <Button title="Delete Account Permanently" variant="danger" onPress={deleteAccount} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  faqQ: { color: COLORS.mint, fontSize: 13, fontWeight: '700', marginTop: 4 },
  sub: { color: COLORS.muted, fontSize: 12 },
  rowGap: { gap: 10, marginTop: 6 },
});
