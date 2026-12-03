import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Calculator, GitCompare, Plus } from 'lucide-react';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SourceBadge } from '../components/ui/Badge';
import { FoodSearchPanel } from '../components/FoodSearchPanel';
import { NutritionSummaryGrid } from '../components/NutritionSummaryGrid';
import { CustomIngredientModal } from '../components/CustomIngredientModal';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export function FoodDatabasePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const initialQuery = searchParams.get('q') || '';
  const [selectedFood, setSelectedFood] = useState(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const handleUseInCalculator = async (food) => {
    try {
      let foodId = food._id;
      if (!foodId && food.externalId) {
        const { data } = await api.post('/foods/cache-external', food);
        foodId = data.food._id;
      }
      navigate(`/calculator?foodId=${foodId}`);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Food Database</h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Browse Pakistani &amp; international foods, custom ingredients, USDA FoodData Central, Health Canada CNF, and Open Food Facts.
          </p>
        </div>
        <Button onClick={() => setCustomModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Custom Food
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Search Combined Food Database"
          subtitle="Seeded foods are labeled as Demo/Reference data; live results stream from USDA, Health Canada CNF & Open Food Facts"
        />
        <FoodSearchPanel
          initialQuery={initialQuery}
          actionLabel="Inspect"
          onSelectFood={(food) => setSelectedFood(food)}
          onCreateCustomClick={() => setCustomModalOpen(true)}
        />
      </Card>

      <Modal
        open={Boolean(selectedFood)}
        onClose={() => setSelectedFood(null)}
        title={selectedFood?.name || 'Food Details'}
        subtitle={
          selectedFood
            ? `${selectedFood.category}${selectedFood.brand ? ` • ${selectedFood.brand}` : ''} • Base: ${selectedFood.baseQuantity}${selectedFood.baseUnit}`
            : ''
        }
      >
        {selectedFood && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <SourceBadge source={selectedFood.source} isDemoData={selectedFood.isDemoData} />
              {selectedFood.densityGPerMl && (
                <span className="text-xs text-[var(--nt-muted)] font-mono">
                  Density: {selectedFood.densityGPerMl} g/ml
                </span>
              )}
              {selectedFood.servings?.map((s, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-2.5 py-1 text-xs text-[var(--nt-muted)]"
                >
                  {s.label}
                </span>
              ))}
            </div>

            {selectedFood.description && (
              <p className="text-sm text-[var(--nt-muted)]">{selectedFood.description}</p>
            )}

            <NutritionSummaryGrid nutrition={selectedFood.nutritionPerBase} />

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => navigate('/compare')}>
                <GitCompare className="h-4 w-4" />
                Compare Foods
              </Button>
              <Button onClick={() => handleUseInCalculator(selectedFood)}>
                <Calculator className="h-4 w-4" />
                Add to Meal Calculator
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <CustomIngredientModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSaved={(food) => setSelectedFood(food)}
      />
    </div>
  );
}
