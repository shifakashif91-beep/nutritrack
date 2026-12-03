import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, BookOpen, Copy, Trash2, Pencil, CalendarPlus, Search } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO, formatReadableDate } from '../utils/dateUtils';
import {
  calculateIngredientPreview,
  sumNutritions,
  divideNutrition,
  getAvailableUnitsForFood,
} from '../utils/nutritionCalculator';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { FoodSearchPanel } from '../components/FoodSearchPanel';
import { NutritionSummaryGrid } from '../components/NutritionSummaryGrid';

export function MyRecipesPage() {
  const { addToast } = useToast();
  const [recipes, setRecipes] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState(2);
  const [ingredients, setIngredients] = useState([]);
  const [saving, setSaving] = useState(false);

  // Log to day modal state
  const [logTarget, setLogTarget] = useState(null);
  const [logDate, setLogDate] = useState(getTodayISO());
  const [logCategory, setLogCategory] = useState('Lunch');
  const [logServings, setLogServings] = useState(1);
  const [logging, setLogging] = useState(false);

  const loadRecipes = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/recipes');
      setRecipes(data.recipes || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setServings(2);
    setIngredients([]);
    setEditorOpen(true);
  };

  const openEdit = (recipe) => {
    setEditingId(recipe._id);
    setName(recipe.name);
    setDescription(recipe.description || '');
    setServings(recipe.servings || 1);
    setIngredients(
      (recipe.ingredients || []).map((ing, idx) => ({
        uid: `${ing._id || idx}-${Date.now()}`,
        foodId: ing.foodId || null,
        foodName: ing.foodName,
        foodSource: ing.foodSource || 'custom',
        externalId: ing.externalId || null,
        imageUrl: ing.imageUrl || '',
        quantity: ing.quantity,
        unit: ing.unit,
        baseQuantity: ing.baseQuantity || 100,
        baseUnit: ing.baseUnit || 'g',
        densityGPerMl: ing.densityGPerMl || null,
        servingSizeGrams: ing.servingSizeGrams || null,
        servings: ing.servings || [],
        nutritionPerBase: ing.nutritionPerBase,
      }))
    );
    setEditorOpen(true);
  };

  const handleAddFoodToRecipe = (food) => {
    setIngredients((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        foodId: food._id || null,
        foodName: food.name,
        foodSource: food.source || 'custom',
        externalId: food.externalId || null,
        imageUrl: food.imageUrl || '',
        brand: food.brand || '',
        category: food.category || 'Other',
        quantity: food.baseQuantity || 100,
        unit: food.baseUnit || 'g',
        baseQuantity: food.baseQuantity || 100,
        baseUnit: food.baseUnit || 'g',
        densityGPerMl: food.densityGPerMl || null,
        servingSizeGrams: food.servingSizeGrams || null,
        servings: food.servings || [],
        nutritionPerBase: food.nutritionPerBase,
      },
    ]);
  };

  const computedRows = useMemo(
    () =>
      ingredients.map((item) => {
        const calc = calculateIngredientPreview(item, item.quantity, item.unit);
        return { ...item, calcOk: calc.ok, calcError: calc.error, calculatedNutrition: calc.calculatedNutrition };
      }),
    [ingredients]
  );

  const totalNutrition = useMemo(
    () => sumNutritions(computedRows.map((r) => r.calculatedNutrition)),
    [computedRows]
  );
  const perServingNutrition = useMemo(
    () => divideNutrition(totalNutrition, Number(servings) >= 0.25 ? Number(servings) : 1),
    [totalNutrition, servings]
  );

  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    if (!name.trim() || ingredients.length === 0) {
      addToast('Recipe name and at least one ingredient are required.', 'error');
      return;
    }
    if (computedRows.some((r) => !r.calcOk)) {
      addToast('Fix unit conversion warnings before saving.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        servings: Number(servings) || 1,
        ingredients: computedRows.map((r) => ({
          foodId: r.foodId,
          foodName: r.foodName,
          foodSource: r.foodSource,
          externalId: r.externalId,
          brand: r.brand,
          category: r.category,
          imageUrl: r.imageUrl,
          quantity: Number(r.quantity),
          unit: r.unit,
          baseQuantity: r.baseQuantity,
          baseUnit: r.baseUnit,
          densityGPerMl: r.densityGPerMl,
          servingSizeGrams: r.servingSizeGrams,
          servings: r.servings,
          nutritionPerBase: r.nutritionPerBase,
        })),
      };

      if (editingId) {
        await api.put(`/recipes/${editingId}`, payload);
        addToast('Recipe updated!');
      } else {
        await api.post('/recipes', payload);
        addToast('Recipe saved!');
      }
      setEditorOpen(false);
      loadRecipes();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (id) => {
    try {
      await api.post(`/recipes/${id}/duplicate`);
      addToast('Recipe duplicated!');
      loadRecipes();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/recipes/${id}`);
      addToast('Recipe deleted.');
      loadRecipes();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleLogToDay = async (e) => {
    e.preventDefault();
    if (!logTarget || logging) return;
    setLogging(true);
    try {
      await api.post('/meals', {
        mealName: logTarget.name,
        date: logDate,
        category: logCategory,
        recipeRef: logTarget._id,
        servings: logTarget.servings,
        servingsConsumed: Number(logServings) || 1,
      });
      addToast(`Logged "${logTarget.name}" to ${logDate}!`);
      setLogTarget(null);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLogging(false);
    }
  };

  const filtered = recipes.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">My Recipes</h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Save multi-ingredient recipes, compute nutrition per serving, and log portions to any day.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Recipe
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--nt-muted)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your recipes..."
          className="w-full rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card)] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-nt-accent"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--nt-muted)]">Loading recipes...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No recipes saved yet"
          description="Create your first recipe (like Homemade Chicken Karahi or Overnight Oats) to automatically calculate per-serving nutrition."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create First Recipe
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((recipe) => {
            const per = recipe.perServingNutrition || {};
            const tot = recipe.totalNutrition || {};
            return (
              <Card key={recipe._id} hover className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="accent">{recipe.servings} servings</Badge>
                        <span className="text-xs text-[var(--nt-muted)]">
                          {recipe.ingredients?.length || 0} ingredients
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold">{recipe.name}</h3>
                      {recipe.description && (
                        <p className="text-xs text-[var(--nt-muted)] mt-0.5 line-clamp-2">{recipe.description}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-lg font-extrabold text-nt-mint">{per.calories} kcal</span>
                      <span className="block text-[11px] text-[var(--nt-muted)]">per serving</span>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl bg-[var(--nt-secondary)] p-3 font-mono text-xs tabular-nums space-y-1">
                    <div className="flex justify-between text-[var(--nt-muted)]">
                      <span>Per serving:</span>
                      <span className="text-[var(--nt-text)]">
                        P {per.protein}g • C {per.carbs}g • F {per.fat}g
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--nt-muted)]">
                      <span>Total batch ({recipe.servings}):</span>
                      <span>
                        {tot.calories} kcal (P {tot.protein}g • C {tot.carbs}g • F {tot.fat}g)
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] text-[var(--nt-muted)]">
                    Created {formatReadableDate(recipe.createdAt?.slice(0, 10))}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--nt-border)]">
                  <Button
                    size="sm"
                    onClick={() => {
                      setLogTarget(recipe);
                      setLogServings(1);
                    }}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Log to Day
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(recipe)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDuplicate(recipe._id)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(recipe._id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Recipe Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit Recipe' : 'Create New Recipe'}
        subtitle="Add ingredients and set servings to compute per-serving nutrition."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveRecipe} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Recipe Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Family Chicken Karahi"
                required
              />
            </div>
            <Input
              label="Servings *"
              type="number"
              min="0.25"
              step="any"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
            />
          </div>
          <Input
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Cooking notes or serving suggestions"
          />

          <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3">
            <p className="text-xs font-semibold text-nt-mint mb-2">Add Ingredients</p>
            <FoodSearchPanel compact actionLabel="Add" onSelectFood={handleAddFoodToRecipe} />
          </div>

          {computedRows.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--nt-muted)]">
                Recipe Ingredients ({computedRows.length})
              </p>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {computedRows.map((row) => (
                  <div
                    key={row.uid}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold flex-1 min-w-[140px]">{row.foodName}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={row.quantity}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((i) => (i.uid === row.uid ? { ...i, quantity: e.target.value } : i))
                        )
                      }
                      className="w-20 rounded-lg border border-[var(--nt-border)] bg-[var(--nt-bg)] px-2 py-1 font-mono"
                    />
                    <select
                      value={row.unit}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((i) => (i.uid === row.uid ? { ...i, unit: e.target.value } : i))
                        )
                      }
                      className="rounded-lg border border-[var(--nt-border)] bg-[var(--nt-bg)] px-2 py-1"
                    >
                      {getAvailableUnitsForFood(row).map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.value}
                        </option>
                      ))}
                    </select>
                    <span className="font-mono text-nt-mint w-20 text-right">
                      {row.calculatedNutrition.calories} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => setIngredients((prev) => prev.filter((i) => i.uid !== row.uid))}
                      className="text-rose-400 hover:text-rose-300 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <p className="text-xs font-semibold text-nt-mint mb-2">Per Serving Nutrition</p>
                <NutritionSummaryGrid nutrition={perServingNutrition} compact />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingId ? 'Save Recipe' : 'Create Recipe'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Log Recipe to Daily Meal Modal */}
      <Modal
        open={Boolean(logTarget)}
        onClose={() => setLogTarget(null)}
        title={`Log "${logTarget?.name || ''}"`}
        subtitle="Add this recipe to your daily meal log"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleLogToDay} className="space-y-4">
          <Input label="Date" type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} required />
          <Select label="Meal Category" value={logCategory} onChange={(e) => setLogCategory(e.target.value)}>
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Dinner">Dinner</option>
            <option value="Snacks">Snacks</option>
          </Select>
          <Input
            label={`Servings Eaten (recipe makes ${logTarget?.servings || 1})`}
            type="number"
            min="0.1"
            step="any"
            value={logServings}
            onChange={(e) => setLogServings(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setLogTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={logging}>
              Log Meal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
