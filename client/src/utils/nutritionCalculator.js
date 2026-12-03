export const FOOD_CATEGORIES = [
  'Grains',
  'Meat',
  'Poultry',
  'Seafood',
  'Dairy',
  'Fruits',
  'Vegetables',
  'Legumes',
  'Nuts and seeds',
  'Oils and fats',
  'Beverages',
  'Snacks',
  'Pakistani foods',
  'Other',
];

export const MEASUREMENT_UNITS = [
  { value: 'g', label: 'Grams (g)' },
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'mg', label: 'Milligrams (mg)' },
  { value: 'ml', label: 'Millilitres (ml)' },
  { value: 'l', label: 'Litres (l)' },
  { value: 'cup', label: 'Cups' },
  { value: 'tbsp', label: 'Tablespoons (tbsp)' },
  { value: 'tsp', label: 'Teaspoons (tsp)' },
  { value: 'piece', label: 'Pieces' },
  { value: 'serving', label: 'Servings' },
];

export const NUTRIENT_META = [
  { key: 'calories', label: 'Calories', unit: 'kcal', color: '#37C989' },
  { key: 'protein', label: 'Protein', unit: 'g', color: '#60A5FA' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: '#FBBF24' },
  { key: 'fat', label: 'Fat', unit: 'g', color: '#F472B6' },
  { key: 'saturatedFat', label: 'Saturated Fat', unit: 'g', color: '#FB7185' },
  { key: 'fibre', label: 'Fibre', unit: 'g', color: '#34D399' },
  { key: 'totalSugar', label: 'Total Sugar', unit: 'g', color: '#A78BFA' },
  { key: 'addedSugar', label: 'Added Sugar', unit: 'g', color: '#E879F9' },
  { key: 'sodium', label: 'Sodium', unit: 'mg', color: '#38BDF8' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', color: '#F59E0B' },
];

const WEIGHT_TO_GRAMS = { g: 1, kg: 1000, mg: 0.001 };
const VOLUME_TO_ML = { ml: 1, l: 1000, cup: 240, tbsp: 15, tsp: 5 };

export const roundNutrient = (val, key) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (key === 'calories' || key === 'sodium' || key === 'cholesterol') {
    return Math.round(num * 10) / 10;
  }
  return Math.round(num * 100) / 100;
};

export const emptyNutrition = () => ({
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  saturatedFat: 0,
  fibre: 0,
  totalSugar: 0,
  addedSugar: 0,
  sodium: 0,
  cholesterol: 0,
});

export function resolveConversionFactor(food, quantity, unit) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty < 0) {
    return { ok: false, message: 'Enter a valid non-negative quantity.' };
  }

  const baseQty = Number(food.baseQuantity) > 0 ? Number(food.baseQuantity) : 100;
  const baseUnit = food.baseUnit || 'g';
  const servings = Array.isArray(food.servings) ? food.servings : [];

  if (unit === 'serving' && baseUnit === 'serving') {
    return { ok: true, factor: qty / baseQty, resolvedGrams: null };
  }

  const matchingServing = servings.find((s) => s.unit === unit);
  if (matchingServing) {
    const perUnitQty = Number(matchingServing.quantityInUnit) > 0 ? Number(matchingServing.quantityInUnit) : 1;
    const count = qty / perUnitQty;
    if (baseUnit === 'g' && Number(matchingServing.weightGrams) > 0) {
      const grams = count * Number(matchingServing.weightGrams);
      return { ok: true, factor: grams / baseQty, resolvedGrams: Math.round(grams * 100) / 100 };
    }
    if (baseUnit === 'ml' && Number(matchingServing.volumeMl) > 0) {
      const ml = count * Number(matchingServing.volumeMl);
      return { ok: true, factor: ml / baseQty, resolvedGrams: null };
    }
  }

  if (WEIGHT_TO_GRAMS[unit] !== undefined) {
    const grams = qty * WEIGHT_TO_GRAMS[unit];
    if (baseUnit === 'g') {
      return { ok: true, factor: grams / baseQty, resolvedGrams: Math.round(grams * 100) / 100 };
    }
    if (baseUnit === 'ml') {
      if (Number(food.densityGPerMl) > 0) {
        const ml = grams / Number(food.densityGPerMl);
        return { ok: true, factor: ml / baseQty, resolvedGrams: Math.round(grams * 100) / 100 };
      }
      return {
        ok: false,
        message: `No density data for "${food.foodName || food.name}" to convert ${unit} to ${baseUnit}. Use ml/l instead.`,
      };
    }
  }

  if (VOLUME_TO_ML[unit] !== undefined) {
    const ml = qty * VOLUME_TO_ML[unit];
    if (baseUnit === 'ml') {
      return { ok: true, factor: ml / baseQty, resolvedGrams: null };
    }
    if (baseUnit === 'g') {
      if (Number(food.densityGPerMl) > 0) {
        const grams = ml * Number(food.densityGPerMl);
        return { ok: true, factor: grams / baseQty, resolvedGrams: Math.round(grams * 100) / 100 };
      }
      return {
        ok: false,
        message: `No volume-to-weight density or ${unit} serving defined for "${food.foodName || food.name}". Use grams (g/kg) or select a defined unit.`,
      };
    }
  }

  if ((unit === 'piece' || unit === 'serving') && Number(food.servingSizeGrams) > 0 && baseUnit === 'g') {
    const grams = qty * Number(food.servingSizeGrams);
    return { ok: true, factor: grams / baseQty, resolvedGrams: Math.round(grams * 100) / 100 };
  }

  return {
    ok: false,
    message: `Unit "${unit}" is not configured for "${food.foodName || food.name}". Please switch to grams (g/kg) or a defined serving.`,
  };
}

export function calculateIngredientPreview(food, quantity, unit) {
  const conversion = resolveConversionFactor(food, quantity, unit);
  if (!conversion.ok) {
    return { ok: false, error: conversion.message, calculatedNutrition: emptyNutrition(), resolvedGrams: null };
  }
  const base = food.nutritionPerBase || {};
  const calculated = emptyNutrition();
  for (const { key } of NUTRIENT_META) {
    if (key === 'addedSugar') {
      calculated.addedSugar =
        base.addedSugar === null || base.addedSugar === undefined
          ? null
          : roundNutrient((Number(base.addedSugar) || 0) * conversion.factor, 'addedSugar');
    } else if (key === 'totalSugar') {
      calculated.totalSugar = roundNutrient((Number(base.totalSugar ?? base.sugar) || 0) * conversion.factor, 'totalSugar');
    } else {
      calculated[key] = roundNutrient((Number(base[key]) || 0) * conversion.factor, key);
    }
  }
  return { ok: true, error: null, calculatedNutrition: calculated, resolvedGrams: conversion.resolvedGrams };
}

export function sumNutritions(items = []) {
  const total = emptyNutrition();
  for (const item of items) {
    if (!item) continue;
    for (const { key } of NUTRIENT_META) {
      if (key === 'totalSugar') {
        total.totalSugar += Number(item.totalSugar ?? item.sugar) || 0;
      } else if (key === 'addedSugar') {
        if (item.addedSugar !== null && item.addedSugar !== undefined) {
          total.addedSugar += Number(item.addedSugar) || 0;
        }
      } else {
        total[key] += Number(item[key]) || 0;
      }
    }
  }
  for (const { key } of NUTRIENT_META) {
    total[key] = roundNutrient(total[key], key);
  }
  return total;
}

export function divideNutrition(total, divisor) {
  const d = Number(divisor) > 0 ? Number(divisor) : 1;
  const result = emptyNutrition();
  for (const { key } of NUTRIENT_META) {
    if (key === 'addedSugar' && (total?.addedSugar === null || total?.addedSugar === undefined)) {
      result.addedSugar = null;
    } else if (key === 'totalSugar') {
      result.totalSugar = roundNutrient((Number(total?.totalSugar ?? total?.sugar) || 0) / d, 'totalSugar');
    } else {
      result[key] = roundNutrient((Number(total?.[key]) || 0) / d, key);
    }
  }
  return result;
}

export function scaleNutrition(nutrition, factor) {
  const f = Number(factor) >= 0 ? Number(factor) : 1;
  const result = emptyNutrition();
  for (const { key } of NUTRIENT_META) {
    if (key === 'addedSugar' && (nutrition?.addedSugar === null || nutrition?.addedSugar === undefined)) {
      result.addedSugar = null;
    } else if (key === 'totalSugar') {
      result.totalSugar = roundNutrient((Number(nutrition?.totalSugar ?? nutrition?.sugar) || 0) * f, 'totalSugar');
    } else {
      result[key] = roundNutrient((Number(nutrition?.[key]) || 0) * f, key);
    }
  }
  return result;
}

export function getAvailableUnitsForFood(food) {
  const baseUnit = food?.baseUnit || 'g';
  const units = new Set();
  if (baseUnit === 'g') {
    units.add('g');
    units.add('kg');
    units.add('mg');
    if (Number(food?.densityGPerMl) > 0) {
      units.add('ml');
      units.add('l');
      units.add('cup');
      units.add('tbsp');
      units.add('tsp');
    }
  } else if (baseUnit === 'ml') {
    units.add('ml');
    units.add('l');
    units.add('cup');
    units.add('tbsp');
    units.add('tsp');
    if (Number(food?.densityGPerMl) > 0) {
      units.add('g');
      units.add('kg');
    }
  } else if (baseUnit === 'serving') {
    units.add('serving');
  }

  if (Number(food?.servingSizeGrams) > 0) {
    units.add('serving');
  }
  if (Array.isArray(food?.servings)) {
    food.servings.forEach((s) => units.add(s.unit));
  }
  return MEASUREMENT_UNITS.filter((u) => units.has(u.value));
}
