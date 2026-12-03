import { useState, useEffect, useCallback } from 'react';
import { ShoppingCart, Plus, Trash2, CheckSquare, Square, Sparkles } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { EmptyState } from '../components/ui/EmptyState';

export function ShoppingListPage() {
  const { addToast } = useToast();
  const [lists, setLists] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [selectedRecipeIds, setSelectedRecipeIds] = useState([]);
  const [newListName, setNewListName] = useState('');
  const [manualItemName, setManualItemName] = useState('');
  const [manualItemQty, setManualItemQty] = useState(1);
  const [manualItemUnit, setManualItemUnit] = useState('g');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listsRes, recipesRes] = await Promise.all([api.get('/shopping-lists'), api.get('/recipes')]);
      setLists(listsRes.data.lists || []);
      setRecipes(recipesRes.data.recipes || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    try {
      await api.post('/shopping-lists', { name: newListName.trim(), items: [] });
      setNewListName('');
      addToast('Shopping list created!');
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleGenerateFromRecipes = async () => {
    if (selectedRecipeIds.length === 0) {
      addToast('Select at least one recipe first.', 'error');
      return;
    }
    try {
      await api.post('/shopping-lists/from-recipes', { recipeIds: selectedRecipeIds });
      setSelectedRecipeIds([]);
      addToast('Generated combined shopping list from recipes!');
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleToggleItem = async (list, itemId) => {
    const updatedItems = list.items.map((item) =>
      item._id === itemId ? { ...item, purchased: !item.purchased } : item
    );
    try {
      await api.put(`/shopping-lists/${list._id}`, { items: updatedItems });
      setLists((prev) => prev.map((l) => (l._id === list._id ? { ...l, items: updatedItems } : l)));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleAddManualItem = async (list) => {
    if (!manualItemName.trim()) return;
    const updatedItems = [
      ...(list.items || []),
      {
        name: manualItemName.trim(),
        quantity: Number(manualItemQty) || 1,
        unit: manualItemUnit,
        purchased: false,
      },
    ];
    try {
      const { data } = await api.put(`/shopping-lists/${list._id}`, { items: updatedItems });
      setLists((prev) => prev.map((l) => (l._id === list._id ? data.list : l)));
      setManualItemName('');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRemoveItem = async (list, itemId) => {
    const updatedItems = list.items.filter((i) => i._id !== itemId);
    try {
      const { data } = await api.put(`/shopping-lists/${list._id}`, { items: updatedItems });
      setLists((prev) => prev.map((l) => (l._id === list._id ? data.list : l)));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteList = async (id) => {
    try {
      await api.delete(`/shopping-lists/${id}`);
      addToast('Shopping list deleted.');
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Shopping List</h1>
        <p className="text-sm text-[var(--nt-muted)]">
          Create grocery lists manually or auto-combine ingredients from your saved recipes.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Create Empty List" />
          <form onSubmit={handleCreateList} className="flex gap-2">
            <div className="flex-1">
              <Input
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="e.g. Weekly Groceries"
              />
            </div>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Generate from Recipes"
            subtitle="Combines matching ingredient quantities automatically"
          />
          {recipes.length === 0 ? (
            <p className="text-xs text-[var(--nt-muted)]">Save recipes first to generate a grocery list.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {recipes.map((r) => {
                  const selected = selectedRecipeIds.includes(r._id);
                  return (
                    <button
                      key={r._id}
                      type="button"
                      onClick={() =>
                        setSelectedRecipeIds((prev) =>
                          selected ? prev.filter((id) => id !== r._id) : [...prev, r._id]
                        )
                      }
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-nt-accent bg-nt-accent/15 text-nt-mint'
                          : 'border-[var(--nt-border)] bg-[var(--nt-secondary)] text-[var(--nt-muted)]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
              <Button size="sm" onClick={handleGenerateFromRecipes}>
                <Sparkles className="h-3.5 w-3.5" />
                Generate Combined List
              </Button>
            </div>
          )}
        </Card>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--nt-muted)]">Loading shopping lists...</div>
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No shopping lists yet"
          description="Create a list above or generate one from your recipes."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {lists.map((list) => (
            <Card key={list._id} className="space-y-4">
              <CardHeader
                title={list.name}
                subtitle={`${list.items.filter((i) => i.purchased).length} / ${list.items.length} purchased`}
                action={
                  <Button variant="danger" size="sm" onClick={() => handleDeleteList(list._id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                }
              />

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualItemName}
                  onChange={(e) => setManualItemName(e.target.value)}
                  placeholder="Add item..."
                  className="flex-1 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-2 text-xs outline-none focus:border-nt-accent"
                />
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={manualItemQty}
                  onChange={(e) => setManualItemQty(e.target.value)}
                  className="w-16 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-2 py-2 font-mono text-xs outline-none"
                />
                <input
                  type="text"
                  value={manualItemUnit}
                  onChange={(e) => setManualItemUnit(e.target.value)}
                  className="w-14 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-2 py-2 text-xs outline-none"
                />
                <Button size="sm" onClick={() => handleAddManualItem(list)}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="divide-y divide-[var(--nt-border)] max-h-64 overflow-y-auto">
                {list.items.map((item) => (
                  <div key={item._id} className="flex items-center justify-between py-2.5 text-sm">
                    <button
                      onClick={() => handleToggleItem(list, item._id)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                    >
                      {item.purchased ? (
                        <CheckSquare className="h-4 w-4 text-nt-accent shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-[var(--nt-muted)] shrink-0" />
                      )}
                      <span className={`truncate ${item.purchased ? 'line-through text-[var(--nt-muted)]' : ''}`}>
                        {item.name}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs text-[var(--nt-muted)]">
                        {item.quantity} {item.unit}
                      </span>
                      <button
                        onClick={() => handleRemoveItem(list, item._id)}
                        className="text-[var(--nt-muted)] hover:text-rose-400 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
