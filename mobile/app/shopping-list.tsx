import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../src/theme/colors';
import { Screen } from '../src/components/ui/Screen';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import api, { getApiErrorMessage } from '../src/services/api';

interface ShoppingItem {
  _id?: string;
  name: string;
  quantity: number;
  unit: string;
  purchased: boolean;
}

interface ShoppingListDoc {
  _id: string;
  name: string;
  items: ShoppingItem[];
}

export default function ShoppingListScreen() {
  const queryClient = useQueryClient();
  const [listName, setListName] = useState('');
  const [itemName, setItemName] = useState('');

  const listsQuery = useQuery({
    queryKey: ['shopping-lists'],
    queryFn: async () => (await api.get('/shopping-lists')).data,
  });

  const recipesQuery = useQuery({
    queryKey: ['recipes'],
    queryFn: async () => (await api.get('/recipes')).data,
  });

  const createList = useMutation({
    mutationFn: () => api.post('/shopping-lists', { name: listName.trim(), items: itemName.trim() ? [{ name: itemName.trim(), quantity: 1, unit: 'piece' }] : [] }),
    onSuccess: () => {
      setListName('');
      setItemName('');
      queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
    },
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const generateFromAllRecipes = useMutation({
    mutationFn: () => {
      const ids = (recipesQuery.data?.recipes || []).map((r: { _id: string }) => r._id);
      return api.post('/shopping-lists/from-recipes', { recipeIds: ids, name: 'Recipe Shopping List' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shopping-lists'] }),
    onError: (err) => Alert.alert('Error', getApiErrorMessage(err)),
  });

  const togglePurchased = async (list: ShoppingListDoc, index: number) => {
    const updated = list.items.map((item, idx) => (idx === index ? { ...item, purchased: !item.purchased } : item));
    await api.put(`/shopping-lists/${list._id}`, { items: updated });
    queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
  };

  const deleteList = async (id: string) => {
    await api.delete(`/shopping-lists/${id}`);
    queryClient.invalidateQueries({ queryKey: ['shopping-lists'] });
  };

  const lists: ShoppingListDoc[] = listsQuery.data?.lists || [];

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>New Shopping List</Text>
        <Input label="List Name" value={listName} onChangeText={setListName} placeholder="Weekly Groceries" />
        <Input label="Initial Item (optional)" value={itemName} onChangeText={setItemName} placeholder="Chicken breast" />
        <Button title="Create List" onPress={() => listName.trim() && createList.mutate()} loading={createList.isPending} />
        {(recipesQuery.data?.recipes || []).length > 0 ? (
          <Button title="Generate from My Recipes" variant="secondary" onPress={() => generateFromAllRecipes.mutate()} />
        ) : null}
      </Card>

      {lists.map((list) => (
        <Card key={list._id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>{list.name}</Text>
            <Pressable onPress={() => deleteList(list._id)}>
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </Pressable>
          </View>
          {list.items.map((item, idx) => (
            <Pressable key={`${item._id || idx}`} onPress={() => togglePurchased(list, idx)} style={styles.itemRow}>
              <Ionicons name={item.purchased ? 'checkbox' : 'square-outline'} size={18} color={item.purchased ? COLORS.accent : COLORS.muted} />
              <Text style={[styles.itemText, item.purchased && styles.doneText]}>
                {item.name} ({item.quantity} {item.unit})
              </Text>
            </Pressable>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  itemText: { color: COLORS.text, fontSize: 14 },
  doneText: { textDecorationLine: 'line-through', color: COLORS.muted },
});
