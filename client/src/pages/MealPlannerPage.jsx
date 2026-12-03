import { useState, useEffect, useCallback } from 'react';
import { CalendarDays, Plus, Trash2, ArrowRightCircle, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO, formatReadableDate } from '../utils/dateUtils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function MealPlannerPage() {
  const { addToast } = useToast();
  const [plans, setPlans] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('Lunch');
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [servingsConsumed, setServingsConsumed] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [plansRes, recipesRes] = await Promise.all([api.get('/plans'), api.get('/recipes')]);
      setPlans(plansRes.data.plans || []);
      const rList = recipesRes.data.recipes || [];
      setRecipes(rList);
      if (rList.length > 0 && !selectedRecipeId) {
        setSelectedRecipeId(rList[0]._id);
      }
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, selectedRecipeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddPlan = async (e) => {
    e.preventDefault();
    if (!selectedRecipeId) {
      addToast('Create a recipe first in My Recipes to schedule it here.', 'error');
      return;
    }
    const recipe = recipes.find((r) => r._id === selectedRecipeId);
    if (!recipe) return;

    setSubmitting(true);
    try {
      await api.post('/plans', {
        date,
        mealName: recipe.name,
        category,
        recipeRef: recipe._id,
        servingsConsumed: Number(servingsConsumed) || 1,
      });
      addToast(`Planned "${recipe.name}" for ${date}!`);
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveItem = async (planId, itemId) => {
    try {
      await api.delete(`/plans/${planId}`, { params: { itemId } });
      addToast('Planned meal removed.');
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleMoveToLog = async (planId, itemId) => {
    try {
      await api.post(`/plans/${planId}/log/${itemId}`);
      addToast('Moved planned meal to your Daily Food Log!');
      loadData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Meal Planner</h1>
        <p className="text-sm text-[var(--nt-muted)]">
          Schedule upcoming meals from your recipes and move them to your daily log when ready.
        </p>
      </div>

      <Card>
        <CardHeader title="Schedule a Meal" subtitle="Pick a future date, category, and one of your saved recipes" />
        <form onSubmit={handleAddPlan} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Dinner">Dinner</option>
            <option value="Snacks">Snacks</option>
          </Select>
          <Select label="Saved Recipe" value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)}>
            {recipes.length === 0 ? (
              <option value="">No recipes yet</option>
            ) : (
              recipes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name} ({r.perServingNutrition?.calories} kcal/srv)
                </option>
              ))
            )}
          </Select>
          <Input
            label="Servings"
            type="number"
            min="0.25"
            step="any"
            value={servingsConsumed}
            onChange={(e) => setServingsConsumed(e.target.value)}
          />
          <Button type="submit" loading={submitting} disabled={recipes.length === 0}>
            <Plus className="h-4 w-4" />
            Add to Plan
          </Button>
        </form>
      </Card>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--nt-muted)]">Loading meal plans...</div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No upcoming meals planned"
          description="Use the form above to plan your breakfast, lunch, or dinner ahead of time."
        />
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => (
            <Card key={plan._id}>
              <CardHeader title={formatReadableDate(plan.date)} subtitle={`${plan.plannedMeals?.length || 0} planned meals`} />
              <div className="grid gap-3 md:grid-cols-2">
                {(plan.plannedMeals || []).map((item) => {
                  const n = item.loggedNutrition || item.totalNutrition || {};
                  return (
                    <div
                      key={item._id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="accent">{item.category}</Badge>
                            {item.isLoggedToDay && (
                              <Badge variant="info">
                                <CheckCircle2 className="h-3 w-3" />
                                Logged
                              </Badge>
                            )}
                          </div>
                          <h4 className="mt-1.5 font-bold">{item.mealName}</h4>
                          <p className="text-xs text-[var(--nt-muted)] font-mono mt-0.5">
                            {item.servingsConsumed} serving(s) • P {n.protein}g • C {n.carbs}g • F {n.fat}g
                          </p>
                        </div>
                        <span className="font-mono text-base font-bold text-nt-mint">{n.calories} kcal</span>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-[var(--nt-border)]">
                        {!item.isLoggedToDay && (
                          <Button size="sm" onClick={() => handleMoveToLog(plan._id, item._id)}>
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            Move to Daily Log
                          </Button>
                        )}
                        <Button variant="danger" size="sm" onClick={() => handleRemoveItem(plan._id, item._id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
