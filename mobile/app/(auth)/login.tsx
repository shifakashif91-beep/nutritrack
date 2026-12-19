import React, { useState, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';
import { useAuthStore } from '../../src/store/useAuthStore';
import { t } from '../../src/i18n/translations';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const router = useRouter();
  const { setSession, language } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const googleClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
  const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: googleClientId || 'not-configured',
    androidClientId: googleAndroidClientId || undefined,
    redirectUri: process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI || 'https://auth.expo.io/@subhan_kashif7/nutritrack',
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) {
        setLoading(true);
        api
          .post('/auth/google', { credential: idToken })
          .then(async ({ data }) => {
            await setSession(data.user, data.token);
            router.replace(data.isNewUser ? '/(tabs)/profile' : '/(tabs)');
          })
          .catch((err) => setError(getApiErrorMessage(err)))
          .finally(() => setLoading(false));
      }
    }
  }, [response, setSession, router]);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      await setSession(data.user, data.token);
      router.replace('/(tabs)');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.container}>
      <View style={styles.brand}>
        <View style={styles.logoBox}>
          <Ionicons name="leaf" size={26} color={COLORS.accentDark} />
        </View>
        <Text style={styles.brandTitle}>{t(language, 'appName')}</Text>
        <Text style={styles.brandSub}>{t(language, 'tagline')}</Text>
      </View>

      <Card style={styles.card}>
        <Text style={styles.heading}>{t(language, 'login')}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
        />
        <Input
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Your password"
        />

        <Link href="/(auth)/forgot-password" asChild>
          <Pressable style={styles.forgotWrap}>
            <Text style={styles.link}>{t(language, 'forgotPassword')}</Text>
          </Pressable>
        </Link>

        <Button title={t(language, 'login')} onPress={handleLogin} loading={loading} />

        <Button
          title={t(language, 'continueWithGoogle')}
          variant="secondary"
          disabled={!googleClientId || !request || loading}
          onPress={() => {
            if (!googleClientId) {
              setError('Set EXPO_PUBLIC_GOOGLE_CLIENT_ID to enable Google Sign-In.');
              return;
            }
            promptAsync();
          }}
          icon={<Ionicons name="logo-google" size={16} color={COLORS.text} />}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={styles.muted}>Don&apos;t have an account? </Text>
        <Link href="/(auth)/register" asChild>
          <Pressable>
            <Text style={styles.link}>{t(language, 'register')}</Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 18 },
  brand: { alignItems: 'center', gap: 6 },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  brandSub: { color: COLORS.muted, fontSize: 13 },
  card: { gap: 14 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  error: {
    color: COLORS.danger,
    backgroundColor: 'rgba(251,113,133,0.12)',
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
  },
  forgotWrap: { alignSelf: 'flex-end' },
  link: { color: COLORS.mint, fontSize: 13, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center' },
  muted: { color: COLORS.muted, fontSize: 13 },
});
