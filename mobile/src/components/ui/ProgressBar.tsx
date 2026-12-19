import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';

interface ProgressBarProps {
  label: string;
  value: number;
  target: number;
  unit: string;
  color?: string;
  rangeText?: string;
  warnOnExceed?: boolean;
}

export function ProgressBar({
  label,
  value,
  target,
  unit,
  color = COLORS.accent,
  rangeText,
  warnOnExceed = false,
}: ProgressBarProps) {
  const safeTarget = target > 0 ? target : 1;
  const pct = Math.min(100, Math.round((value / safeTarget) * 100));
  const exceeded = warnOnExceed && value > safeTarget;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, exceeded && styles.warnText]}>
          {rangeText ?? `${Math.round(value * 10) / 10}`} / {target} {unit}
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${pct}%`, backgroundColor: exceeded ? COLORS.warn : color },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  value: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  warnText: { color: COLORS.warn },
  track: {
    height: 8,
    backgroundColor: COLORS.secondary,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 999 },
});
