import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setMessage('');
    if (!email.trim()) return setError('Please enter your email address.');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setMessage(data.message || 'If an account exists for this email, a reset link will be sent.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Text style={styles.title}>Forgot Password</Text>
        <Text style={styles.sub}>Enter your email to receive a single-use password reset link.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {message ? <Text style={styles.ok}>{message}</Text> : null}
        <Input label="Email Address" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
        <Button title="Send Reset Link" onPress={handleSubmit} loading={loading} />
        <Link href="/(auth)/reset-password" asChild>
          <Button title="I have a reset token" variant="secondary" onPress={() => {}} />
        </Link>
        <Link href="/(auth)/login" asChild>
          <Button title="Back to Sign In" variant="ghost" onPress={() => {}} />
        </Link>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { gap: 14 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 13 },
  error: { color: COLORS.danger, fontSize: 13 },
  ok: { color: COLORS.mint, fontSize: 13 },
});
