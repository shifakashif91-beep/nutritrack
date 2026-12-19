import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import api from '../src/services/api';
import { useAuthStore } from '../src/store/useAuthStore';

export default function AdminScreen() {
  const user = useAuthStore((s) => s.user);
  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    enabled: user?.role === 'admin',
    queryFn: async () => (await api.get('/admin/users')).data,
  });

  if (user?.role !== 'admin') {
    return (
      <Screen>
        <Card><Text style={styles.title}>Admin access required.</Text></Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Registered Users ({usersQuery.data?.users?.length ?? 0})</Text>
        {(usersQuery.data?.users || []).map((u: { _id: string; name: string; email: string; role: string }) => (
          <Text key={u._id} style={styles.sub}>{u.name} • {u.email} ({u.role})</Text>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12 },
});
