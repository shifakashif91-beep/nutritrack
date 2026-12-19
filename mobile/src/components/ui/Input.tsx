import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { COLORS } from '../../theme/colors';
import { useAuthStore } from '../../store/useAuthStore';

interface InputProps extends TextInputProps {
  label?: string;
}

export function Input({ label, style, ...rest }: InputProps) {
  const language = useAuthStore((s) => s.language);
  const textAlign = language === 'ur' ? 'right' : 'left';

  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { textAlign }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="rgba(154,168,163,0.55)"
        style={[styles.input, { textAlign }, style]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: COLORS.secondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
});
