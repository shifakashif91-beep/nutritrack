import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { Button } from './ui/Button';
import { useAuthStore } from '../store/useAuthStore';
import { t } from '../i18n/translations';

export function BiometricLockModal() {
  const { user, locked, setLocked, logout, language } = useAuthStore();
  const [error, setError] = useState('');

  const authenticate = async () => {
    setError('');
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        setError('Biometric authentication is unavailable on this device. Use password sign-in.');
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t(language, 'unlockApp'),
        fallbackLabel: t(language, 'usePasswordInstead'),
        cancelLabel: 'Cancel',
      });

      if (result.success) {
        setLocked(false);
      } else {
        setError('Authentication cancelled or failed. Try again or sign in with password.');
      }
    } catch {
      setError('Unable to run biometric authentication. Use password sign-in.');
    }
  };

  useEffect(() => {
    if (locked && user) {
      authenticate();
    }
  }, [locked, user]);

  if (!user || !locked) return null;

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="finger-print" size={38} color={COLORS.accent} />
          </View>
          <Text style={styles.title}>{t(language, 'unlockApp')}</Text>
          <Text style={styles.sub}>{user.email}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title={t(language, 'useBiometrics')} onPress={authenticate} />
          <Button title={t(language, 'usePasswordInstead')} variant="ghost" onPress={logout} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 15, 16, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 24,
    gap: 14,
  },
  iconWrap: {
    alignSelf: 'center',
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: 'rgba(55, 201, 137, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  sub: { color: COLORS.muted, fontSize: 13, textAlign: 'center' },
  error: { color: COLORS.warn, fontSize: 12, textAlign: 'center' },
});
