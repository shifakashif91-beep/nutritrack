import { useState, useEffect } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Input, Select } from './ui/Input';
import { FOOD_CATEGORIES } from '../utils/nutritionCalculator';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

const INITIAL_FORM = {
  name: '',
  brand: '',
  category: 'Other',
  description: '',
  baseQuantity: 100,
  baseUnit: 'g',
  densityGPerMl: '',
  servingSizeGrams: '',
  servingLabel: '',
  servingUnit: 'piece',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  saturatedFat: '',
  fibre: '',
  totalSugar: '',
  addedSugar: '',
  sodium: '',
  cholesterol: '',
};

export function CustomIngredientModal({ open, onClose, onSaved, initialFood = null, isAdminMode = false }) {
  const { addToast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialFood) {
      const n = initialFood.nutritionPerBase || {};
      const firstServing = initialFood.servings?.[0];
      setForm({
        name: initialFood.name || '',
        brand: initialFood.brand || '',
        category: initialFood.category || 'Other',
        description: initialFood.description || '',
        baseQuantity: initialFood.baseQuantity ?? 100,
        baseUnit: initialFood.baseUnit || 'g',
        densityGPerMl: initialFood.densityGPerMl ?? '',
        servingSizeGrams: initialFood.servingSizeGrams ?? '',
        servingLabel: firstServing?.label || '',
        servingUnit: firstServing?.unit || 'piece',
        calories: n.calories ?? 0,
        protein: n.protein ?? 0,
        carbs: n.carbs ?? 0,
        fat: n.fat ?? 0,
        saturatedFat: n.saturatedFat ?? 0,
        fibre: n.fibre ?? 0,
        totalSugar: n.totalSugar ?? n.sugar ?? 0,
        addedSugar: n.addedSugar ?? '',
        sodium: n.sodium ?? 0,
        cholesterol: n.cholesterol ?? 0,
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError('');
  }, [initialFood, open]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Food name is required.');
      return;
    }

    const servings = [];
    if (Number(form.servingSizeGrams) > 0) {
      servings.push({
        label: form.servingLabel.trim() || `1 ${form.servingUnit} (${form.servingSizeGrams}g)`,
        unit: form.servingUnit || 'piece',
        quantityInUnit: 1,
        weightGrams: Number(form.servingSizeGrams),
      });
    }

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      description: form.description.trim(),
      baseQuantity: Number(form.baseQuantity) || 100,
      baseUnit: form.baseUnit,
      densityGPerMl: form.densityGPerMl ? Number(form.densityGPerMl) : null,
      servingSizeGrams: form.servingSizeGrams ? Number(form.servingSizeGrams) : null,
      servings,
      nutritionPerBase: {
        calories: Number(form.calories) || 0,
        protein: Number(form.protein) || 0,
        carbs: Number(form.carbs) || 0,
        fat: Number(form.fat) || 0,
        saturatedFat: Number(form.saturatedFat) || 0,
        fibre: Number(form.fibre) || 0,
        totalSugar: Number(form.totalSugar) || 0,
        addedSugar: form.addedSugar === '' || form.addedSugar === null ? null : Number(form.addedSugar),
        sodium: Number(form.sodium) || 0,
        cholesterol: Number(form.cholesterol) || 0,
      },
    };

    setSubmitting(true);
    try {
      const basePath = isAdminMode ? '/admin/foods' : '/foods';
      const response = initialFood?._id
        ? await api.put(`${basePath}/${initialFood._id}`, payload)
        : await api.post(basePath, payload);
      addToast(initialFood?._id ? 'Ingredient updated!' : 'Custom ingredient created!');
      onSaved(response.data.food);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialFood?._id ? 'Edit Ingredient' : 'Create Custom Ingredient'}
      subtitle="Enter nutrition values per 100g (or specify an alternative base quantity)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Food Name *" value={form.name} onChange={handleChange('name')} placeholder="e.g. Homemade Daal" required />
          <Select label="Category" value={form.category} onChange={handleChange('category')}>
            {FOOD_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Base Quantity *"
            type="number"
            step="0.01"
            min="0.01"
            value={form.baseQuantity}
            onChange={handleChange('baseQuantity')}
          />
          <Select label="Base Unit" value={form.baseUnit} onChange={handleChange('baseUnit')}>
            <option value="g">Grams (g)</option>
            <option value="ml">Millilitres (ml)</option>
            <option value="serving">Serving</option>
          </Select>
          <Input
            label="Density (g/ml, optional)"
            type="number"
            step="0.01"
            min="0.05"
            max="5"
            value={form.densityGPerMl}
            onChange={handleChange('densityGPerMl')}
            placeholder="e.g. 0.91 for oil"
          />
        </div>

        <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3.5">
          <p className="text-xs font-semibold text-nt-mint mb-3">
            Nutrition per {form.baseQuantity || 100} {form.baseUnit}
          </p>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
            <Input label="Calories (kcal)" type="number" step="0.1" min="0" value={form.calories} onChange={handleChange('calories')} required />
            <Input label="Protein (g)" type="number" step="0.1" min="0" value={form.protein} onChange={handleChange('protein')} />
            <Input label="Carbohydrates (g)" type="number" step="0.1" min="0" value={form.carbs} onChange={handleChange('carbs')} />
            <Input label="Fat (g)" type="number" step="0.1" min="0" value={form.fat} onChange={handleChange('fat')} />
            <Input label="Saturated Fat (g)" type="number" step="0.1" min="0" value={form.saturatedFat} onChange={handleChange('saturatedFat')} />
            <Input label="Fibre (g)" type="number" step="0.1" min="0" value={form.fibre} onChange={handleChange('fibre')} />
            <Input label="Total Sugar (g)" type="number" step="0.1" min="0" value={form.totalSugar} onChange={handleChange('totalSugar')} />
            <Input label="Added Sugar (g, optional)" type="number" step="0.1" min="0" value={form.addedSugar} onChange={handleChange('addedSugar')} placeholder="Blank if unknown" />
            <Input label="Sodium (mg)" type="number" step="0.1" min="0" value={form.sodium} onChange={handleChange('sodium')} />
            <Input label="Cholesterol (mg)" type="number" step="0.1" min="0" value={form.cholesterol} onChange={handleChange('cholesterol')} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Serving Weight (g, optional)"
            type="number"
            step="0.1"
            min="0"
            value={form.servingSizeGrams}
            onChange={handleChange('servingSizeGrams')}
            placeholder="e.g. 40 for 1 roti"
          />
          <Select label="Serving Unit" value={form.servingUnit} onChange={handleChange('servingUnit')}>
            <option value="piece">Piece</option>
            <option value="serving">Serving</option>
            <option value="cup">Cup</option>
            <option value="tbsp">Tablespoon</option>
            <option value="tsp">Teaspoon</option>
          </Select>
          <Input
            label="Serving Label"
            value={form.servingLabel}
            onChange={handleChange('servingLabel')}
            placeholder="e.g. 1 medium roti"
          />
        </div>

        <Input
          label="Description / Notes (optional)"
          value={form.description}
          onChange={handleChange('description')}
          placeholder="Optional source or preparation details"
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {initialFood?._id ? 'Save Changes' : 'Create Ingredient'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
