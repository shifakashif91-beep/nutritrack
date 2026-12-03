import { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Save,
  Copy,
  BookOpen,
  AlertTriangle,
  Sparkles,
  Check,
  Utensils,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO } from '../utils/dateUtils';
import {
  calculateIngredientPreview,
  sumNutritions,
  divideNutrition,
  scaleNutrition,
  getAvailableUnitsForFood,
  MEASUREMENT_UNITS,
} from '../utils/nutritionCalculator';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { SourceBadge } from '../components/ui/Badge';
import { FoodSearchPanel } from '../components/FoodSearchPanel';
import { CustomIngredientModal } from '../components/CustomIngredientModal';
import { NutritionSummaryGrid } from '../components/NutritionSummaryGrid';

const CATEGORY_PRESETS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Pre-Workout', 'Post-Workout'];
const BREAKDOWN_COLORS = ['#37C989', '#60A5FA', '#FBBF24', '#F472B6', '#A78BFA', '#38BDF8', '#FB7185'];

export function MealCalculatorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const editId = searchParams.get('editId');
  const initialDate = searchParams.get('date') || getTodayISO();
  const prefillFoodId = searchParams.get('foodId');
  const prefillRecipeId = searchParams.get('recipeId');

  const [mealName, setMealName] = useState('');
  const [date, setDate] = useState(initialDate);
  const [categoryMode, setCategoryMode] = useState('Lunch');
  const [customCategory, setCustomCategory] = useState('');
  const [servings, setServings] = useState(1);
  const [servingsConsumed, setServingsConsumed] = useState(1);
  const [notes, setNotes] = useState('');
  const [recipeRef, setRecipeRef] = useState(null);

  const [ingredients, setIngredients] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidateQty, setCandidateQty] = useState(100);
  const [candidateUnit, setCandidateUnit] = useState('g');

  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingRecipe, setSavingRecipe] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(false);

  // Load meal for editing OR prefill food/recipe from query string
  useEffect(() => {
    let active = true;
    async function loadPrefill() {
      if (editId) {
        setLoadingInitial(true);
        try {
          const { data } = await api.get(`/meals/${editId}`);
          if (!active) return;
          const m = data.meal;
          setMealName(m.mealName);
          setDate(m.date);
          if (CATEGORY_PRESETS.includes(m.category)) {
            setCategoryMode(m.category);
          } else {
            setCategoryMode('__custom__');
            setCustomCategory(m.category);
          }
          setServings(m.servings || 1);
          setServingsConsumed(m.servingsConsumed ?? m.servings ?? 1);
          setNotes(m.notes || '');
          setRecipeRef(m.recipeRef || null);
          setIngredients(
            (m.ingredients || []).map((ing, idx) => ({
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
        } catch (err) {
          addToast(getApiErrorMessage(err), 'error');
        } finally {
          if (active) setLoadingInitial(false);
        }
      } else if (prefillFoodId) {
        try {
          const { data } = await api.get(`/foods/${prefillFoodId}`);
          if (!active) return;
          handleSelectCandidate(data.food);
        } catch (err) {
          addToast(getApiErrorMessage(err), 'error');
        }
      } else if (prefillRecipeId) {
        try {
          const { data } = await api.get(`/recipes/${prefillRecipeId}`);
          if (!active) return;
          const r = data.recipe;
          setMealName(r.name);
          setServings(r.servings || 1);
          setServingsConsumed(1);
          setRecipeRef(r._id);
          setIngredients(
            (r.ingredients || []).map((ing, idx) => ({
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
        } catch (err) {
          addToast(getApiErrorMessage(err), 'error');
        }
      }
    }
    loadPrefill();
    return () => {
      active = false;
    };
  }, [editId, prefillFoodId, prefillRecipeId, addToast]);

  const handleSelectCandidate = (food) => {
    setSelectedCandidate(food);
    setCandidateQty(food.baseQuantity || 100);
    setCandidateUnit(food.baseUnit || 'g');
  };

  const candidatePreview = useMemo(() => {
    if (!selectedCandidate) return null;
    return calculateIngredientPreview(selectedCandidate, candidateQty, candidateUnit);
  }, [selectedCandidate, candidateQty, candidateUnit]);

  const handleAddCandidateToMeal = () => {
    if (!selectedCandidate) return;
    if (!candidatePreview?.ok) {
      addToast(candidatePreview?.error || 'Please use a supported unit or quantity.', 'error');
      return;
    }

    setIngredients((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        foodId: selectedCandidate._id || null,
        foodName: selectedCandidate.name,
        foodSource: selectedCandidate.source || 'custom',
        externalId: selectedCandidate.externalId || null,
        imageUrl: selectedCandidate.imageUrl || '',
        brand: selectedCandidate.brand || '',
        category: selectedCandidate.category || 'Other',
        quantity: Number(candidateQty),
        unit: candidateUnit,
        baseQuantity: selectedCandidate.baseQuantity || 100,
        baseUnit: selectedCandidate.baseUnit || 'g',
        densityGPerMl: selectedCandidate.densityGPerMl || null,
        servingSizeGrams: selectedCandidate.servingSizeGrams || null,
        servings: selectedCandidate.servings || [],
        nutritionPerBase: selectedCandidate.nutritionPerBase,
      },
    ]);
    setSelectedCandidate(null);
    addToast(`Added ${selectedCandidate.name} to meal.`);
  };

  const handleUpdateIngredient = (uid, field, value) => {
    setIngredients((prev) =>
      prev.map((item) => {
        if (item.uid !== uid) return item;
        return { ...item, [field]: field === 'quantity' ? value : value };
      })
    );
  };

  const handleRemoveIngredient = (uid) => {
    setIngredients((prev) => prev.filter((i) => i.uid !== uid));
  };

  // Live per-ingredient & combined math
  const computedRows = useMemo(() => {
    return ingredients.map((item) => {
      const calc = calculateIngredientPreview(item, item.quantity, item.unit);
      return {
        ...item,
        calcOk: calc.ok,
        calcError: calc.error,
        resolvedGrams: calc.resolvedGrams,
        calculatedNutrition: calc.calculatedNutrition,
      };
    });
  }, [ingredients]);

  const hasConversionError = computedRows.some((r) => !r.calcOk);

  const totalNutrition = useMemo(
    () => sumNutritions(computedRows.map((r) => r.calculatedNutrition)),
    [computedRows]
  );

  const perServingNutrition = useMemo(
    () => divideNutrition(totalNutrition, Number(servings) >= 0.25 ? Number(servings) : 1),
    [totalNutrition, servings]
  );

  const loggedNutrition = useMemo(() => {
    const s = Number(servings) >= 0.25 ? Number(servings) : 1;
    const sc = Number(servingsConsumed) > 0 ? Number(servingsConsumed) : s;
    return sc === s ? totalNutrition : scaleNutrition(perServingNutrition, sc);
  }, [totalNutrition, perServingNutrition, servings, servingsConsumed]);

  const contributionData = useMemo(() => {
    const totalCal = totalNutrition.calories || 0;
    return computedRows.map((row) => ({
      name: row.foodName.length > 18 ? `${row.foodName.slice(0, 18)}...` : row.foodName,
      calories: row.calculatedNutrition.calories,
      protein: row.calculatedNutrition.protein,
      pct: totalCal > 0 ? Math.round((row.calculatedNutrition.calories / totalCal) * 100) : 0,
    }));
  }, [computedRows, totalNutrition.calories]);

  const finalCategory = categoryMode === '__custom__' ? customCategory.trim() || 'Custom' : categoryMode;

  const buildPayload = () => ({
    mealName: mealName.trim(),
    date,
    category: finalCategory,
    servings: Number(servings) >= 0.25 ? Number(servings) : 1,
    servingsConsumed: Number(servingsConsumed) > 0 ? Number(servingsConsumed) : 1,
    notes: notes.trim(),
    recipeRef,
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
  });

  const handleSaveMeal = async (asDuplicate = false) => {
    if (saving) return;
    if (!mealName.trim()) {
      addToast('Please give your meal a name (e.g. Chicken Rice Bowl).', 'error');
      return;
    }
    if (ingredients.length === 0) {
      addToast('Add at least one ingredient before saving.', 'error');
      return;
    }
    if (hasConversionError) {
      addToast('Please resolve the unit conversion warning on highlighted ingredients first.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload();
      if (asDuplicate) {
        payload.mealName = `${payload.mealName} (Copy)`;
      }

      if (editId && !asDuplicate) {
        await api.put(`/meals/${editId}`, payload);
        addToast('Meal updated and daily totals recalculated!');
      } else {
        await api.post('/meals', payload);
        addToast(asDuplicate ? 'Meal duplicated to your daily log!' : 'Meal saved to your daily log!');
      }
      navigate('/dashboard');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsRecipe = async () => {
    if (savingRecipe) return;
    if (!mealName.trim() || ingredients.length === 0 || hasConversionError) {
      addToast('Enter a meal name and valid ingredients before saving as a recipe.', 'error');
      return;
    }
    setSavingRecipe(true);
    try {
      const payload = buildPayload();
      await api.post('/recipes', {
        name: payload.mealName,
        description: payload.notes,
        servings: payload.servings,
        ingredients: payload.ingredients,
      });
      addToast('Saved to My Recipes!');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingRecipe(false);
    }
  };

  if (loadingInitial) {
    return <div className="py-16 text-center text-sm text-[var(--nt-muted)]">Loading meal in calculator...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-nt-mint mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            Live Ingredient Nutrition Engine
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            {editId ? 'Edit Meal' : 'Meal Calculator'}
          </h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Search or create ingredients, adjust quantities or units, and see real-time calculations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleSaveAsRecipe} loading={savingRecipe}>
            <BookOpen className="h-4 w-4" />
            Save as Recipe
          </Button>
          {editId && (
            <Button variant="secondary" size="sm" onClick={() => handleSaveMeal(true)} loading={saving}>
              <Copy className="h-4 w-4" />
              Duplicate Meal
            </Button>
          )}
          <Button size="sm" onClick={() => handleSaveMeal(false)} loading={saving}>
            <Save className="h-4 w-4" />
            {editId ? 'Update Meal' : 'Save Meal'}
          </Button>
        </div>
      </div>

      {/* Meal Details Card */}
      <Card>
        <CardHeader title="1. Meal Details & Servings" subtitle="Name your meal, choose any category, and set portion counts" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input
              label="Meal Name *"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="e.g. Chicken Rice Bowl"
            />
          </div>
          <Input label="Log Date *" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Select label="Meal Category" value={categoryMode} onChange={(e) => setCategoryMode(e.target.value)}>
            {CATEGORY_PRESETS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__custom__">Custom Category...</option>
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Total Servings"
              type="number"
              min="0.25"
              step="any"
              value={servings}
              onChange={(e) => {
                const v = e.target.value;
                setServings(v);
                setServingsConsumed(v);
              }}
            />
            <Input
              label="Servings Eaten"
              type="number"
              min="0.1"
              step="any"
              value={servingsConsumed}
              onChange={(e) => setServingsConsumed(e.target.value)}
            />
          </div>
        </div>
        {categoryMode === '__custom__' && (
          <div className="mt-3 max-w-xs">
            <Input
              label="Custom Category Name"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="e.g. Sehri, Iftar, Late Night"
            />
          </div>
        )}
      </Card>

      {/* Search & Select Ingredient */}
      <Card>
        <CardHeader
          title="2. Search & Add Ingredients"
          subtitle="Search local foods, Pakistani dishes, your custom ingredients, or Open Food Facts"
        />

        <FoodSearchPanel
          compact
          actionLabel="Select"
          onSelectFood={handleSelectCandidate}
          onCreateCustomClick={() => setCustomModalOpen(true)}
        />

        {selectedCandidate && (
          <div className="mt-4 rounded-2xl border border-nt-accent/40 bg-nt-accent/10 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {selectedCandidate.imageUrl ? (
                  <img
                    src={selectedCandidate.imageUrl}
                    alt={selectedCandidate.name}
                    className="h-12 w-12 rounded-xl object-cover border border-[var(--nt-border)]"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--nt-elevated)] text-nt-accent">
                    <Utensils className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-[var(--nt-text)]">{selectedCandidate.name}</h4>
                    <SourceBadge source={selectedCandidate.source} isDemoData={selectedCandidate.isDemoData} />
                  </div>
                  <p className="text-xs text-[var(--nt-muted)]">
                    Base: {selectedCandidate.nutritionPerBase?.calories} kcal, P{' '}
                    {selectedCandidate.nutritionPerBase?.protein}g, C {selectedCandidate.nutritionPerBase?.carbs}g, F{' '}
                    {selectedCandidate.nutritionPerBase?.fat}g per {selectedCandidate.baseQuantity}
                    {selectedCandidate.baseUnit}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <div className="w-28">
                  <Input
                    label="Quantity"
                    type="number"
                    min="0"
                    step="0.1"
                    value={candidateQty}
                    onChange={(e) => setCandidateQty(e.target.value)}
                  />
                </div>
                <div className="w-40">
                  <Select label="Unit" value={candidateUnit} onChange={(e) => setCandidateUnit(e.target.value)}>
                    {getAvailableUnitsForFood(selectedCandidate).map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button onClick={handleAddCandidateToMeal}>
                  <Plus className="h-4 w-4" />
                  Add to Meal
                </Button>
              </div>
            </div>

            {candidatePreview?.ok ? (
              <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-[var(--nt-text)] pt-2 border-t border-nt-accent/20">
                <span className="text-nt-mint font-bold">
                  Preview: {candidatePreview.calculatedNutrition.calories} kcal
                </span>
                <span>Protein: {candidatePreview.calculatedNutrition.protein}g</span>
                <span>Carbs: {candidatePreview.calculatedNutrition.carbs}g</span>
                <span>Fat: {candidatePreview.calculatedNutrition.fat}g</span>
                <span>Fibre: {candidatePreview.calculatedNutrition.fibre}g</span>
                <span>Sodium: {candidatePreview.calculatedNutrition.sodium}mg</span>
              </div>
            ) : (
              <p className="text-xs text-amber-300">{candidatePreview?.error}</p>
            )}
          </div>
        )}
      </Card>

      {/* Ingredient Table */}
      <Card>
        <CardHeader
          title={`3. Meal Ingredients (${computedRows.length})`}
          subtitle="Edit any quantity or unit inline — all nutrition values update live"
        />

        {computedRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--nt-border)] py-10 text-center text-sm text-[var(--nt-muted)]">
            No ingredients added yet. Search for foods above (e.g., Chicken Breast, Basmati Rice, Olive Oil) to build
            your meal.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--nt-border)] text-xs text-[var(--nt-muted)]">
                  <th className="pb-3 pr-3 font-medium">Ingredient</th>
                  <th className="pb-3 px-2 font-medium w-28">Quantity</th>
                  <th className="pb-3 px-2 font-medium w-40">Unit</th>
                  <th className="pb-3 px-2 font-medium">Calories</th>
                  <th className="pb-3 px-2 font-medium">Protein</th>
                  <th className="pb-3 px-2 font-medium">Carbs</th>
                  <th className="pb-3 px-2 font-medium">Fat</th>
                  <th className="pb-3 pl-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nt-border)]">
                {computedRows.map((row) => {
                  const unitOptions = getAvailableUnitsForFood(row);
                  const allUnits = unitOptions.some((u) => u.value === row.unit)
                    ? unitOptions
                    : [...unitOptions, ...MEASUREMENT_UNITS.filter((u) => u.value === row.unit)];

                  return (
                    <tr key={row.uid} className={!row.calcOk ? 'bg-amber-500/5' : ''}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--nt-text)]">{row.foodName}</span>
                          <SourceBadge source={row.foodSource} />
                        </div>
                        {row.resolvedGrams !== null && row.calcOk && (
                          <p className="text-[11px] text-[var(--nt-muted)] font-mono">
                            = {row.resolvedGrams}g equivalent
                          </p>
                        )}
                        {!row.calcOk && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {row.calcError}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={row.quantity}
                          onChange={(e) => handleUpdateIngredient(row.uid, 'quantity', e.target.value)}
                          className="w-24 rounded-lg border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-2.5 py-1.5 font-mono text-sm outline-none focus:border-nt-accent"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <select
                          value={row.unit}
                          onChange={(e) => handleUpdateIngredient(row.uid, 'unit', e.target.value)}
                          className="w-36 rounded-lg border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-2.5 py-1.5 text-xs outline-none focus:border-nt-accent"
                        >
                          {allUnits.map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-2 font-mono tabular-nums font-semibold text-nt-mint">
                        {row.calculatedNutrition.calories} kcal
                      </td>
                      <td className="py-3 px-2 font-mono tabular-nums">{row.calculatedNutrition.protein} g</td>
                      <td className="py-3 px-2 font-mono tabular-nums">{row.calculatedNutrition.carbs} g</td>
                      <td className="py-3 px-2 font-mono tabular-nums">{row.calculatedNutrition.fat} g</td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          onClick={() => handleRemoveIngredient(row.uid)}
                          className="rounded-lg p-1.5 text-[var(--nt-muted)] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                          title="Remove ingredient"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Combined Summary & Per-Ingredient Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-5">
          <CardHeader
            title="4. Combined Meal Nutrition Summary"
            subtitle="Authoritative total across all ingredients (and per serving)"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-nt-mint mb-2">
              Total Meal ({servings} {Number(servings) === 1 ? 'serving' : 'servings'})
            </p>
            <NutritionSummaryGrid nutrition={totalNutrition} />
          </div>

          {Number(servings) !== 1 && (
            <div className="pt-4 border-t border-[var(--nt-border)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-2">
                Per Serving (Total ÷ {servings})
              </p>
              <NutritionSummaryGrid nutrition={perServingNutrition} />
            </div>
          )}

          {Number(servingsConsumed) !== Number(servings) && (
            <div className="rounded-xl border border-nt-accent/30 bg-nt-accent/10 p-3 text-xs text-nt-mint flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              <span>
                Logging <strong>{servingsConsumed}</strong> of {servings} servings to {date}:{' '}
                <strong className="font-mono">{loggedNutrition.calories} kcal</strong> (P {loggedNutrition.protein}g • C{' '}
                {loggedNutrition.carbs}g • F {loggedNutrition.fat}g).
              </span>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Ingredient Contribution"
            subtitle="Calories contributed by each ingredient"
          />
          {contributionData.length === 0 ? (
            <div className="py-14 text-center text-xs text-[var(--nt-muted)]">
              Add ingredients to visualize each ingredient&apos;s contribution.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={contributionData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fill: '#9AA8A3', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#121819',
                        border: '1px solid rgba(145,229,186,0.2)',
                        borderRadius: '12px',
                        color: '#F5F7F6',
                      }}
                    />
                    <Bar dataKey="calories" name="Calories (kcal)" radius={[0, 6, 6, 0]}>
                      {contributionData.map((_, idx) => (
                        <Cell key={idx} fill={BREAKDOWN_COLORS[idx % BREAKDOWN_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {contributionData.map((c, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="text-[var(--nt-muted)] truncate">{c.name}</span>
                    <span className="font-mono tabular-nums text-[var(--nt-text)]">
                      {c.calories} kcal ({c.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <CustomIngredientModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSaved={(food) => handleSelectCandidate(food)}
      />
    </div>
  );
}
