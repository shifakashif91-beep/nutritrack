import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, Calculator, Carrot } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { CustomIngredientModal } from '../components/CustomIngredientModal';

export function MyIngredientsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [foods, setFoods] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState(null);

  const loadMyFoods = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/foods', { params: { mineOnly: 'true', search } });
      setFoods(data.foods || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, addToast]);

  useEffect(() => {
    const timer = setTimeout(loadMyFoods, 200);
    return () => clearTimeout(timer);
  }, [loadMyFoods]);

  const handleDelete = async (id) => {
    try {
      await api.delete(`/foods/${id}`);
      addToast('Custom ingredient deleted.');
      loadMyFoods();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">My Ingredients</h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Private custom ingredients linked exclusively to your account.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingFood(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Custom Ingredient
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--nt-muted)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your custom ingredients..."
          className="w-full rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card)] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-nt-accent"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--nt-muted)]">Loading your ingredients...</div>
      ) : foods.length === 0 ? (
        <EmptyState
          icon={Carrot}
          title="No custom ingredients yet"
          description="Create custom foods for family recipes, local brands, or homemade dishes with exact nutrition per 100g or custom serving."
          action={
            <Button
              onClick={() => {
                setEditingFood(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Your First Ingredient
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {foods.map((food) => {
            const n = food.nutritionPerBase || {};
            return (
              <Card key={food._id} hover className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="accent">{food.category}</Badge>
                      <h3 className="mt-2 text-base font-bold">{food.name}</h3>
                      <p className="text-xs text-[var(--nt-muted)]">
                        Per {food.baseQuantity}
                        {food.baseUnit}
                        {food.servings?.[0] ? ` • ${food.servings[0].label}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-base font-bold text-nt-mint">{n.calories} kcal</span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[var(--nt-secondary)] p-2.5 font-mono text-xs tabular-nums">
                    <div>
                      <span className="block text-[10px] text-[var(--nt-muted)]">Protein</span>
                      <strong>{n.protein}g</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--nt-muted)]">Carbs</span>
                      <strong>{n.carbs}g</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--nt-muted)]">Fat</span>
                      <strong>{n.fat}g</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--nt-border)]">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/calculator?foodId=${food._id}`)}
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Use
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingFood(food);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(food._id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CustomIngredientModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialFood={editingFood}
        onSaved={loadMyFoods}
      />
    </div>
  );
}
