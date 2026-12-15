const { NUTRIENT_KEYS, MEASUREMENT_UNITS, RANGE_WIDE_THRESHOLDS } = require('../config/constants');

const WEIGHT_TO_GRAMS = {
  g: 1,
  kg: 1000,
  mg: 0.001,
};

const VOLUME_TO_ML = {
  ml: 1,
  l: 1000,
  cup: 240,
  tbsp: 15,
  tsp: 5,
};

const roundNutrient = (val, key) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (key === 'calories' || key === 'sodium' || key === 'cholesterol') {
    return Math.round(num * 10) / 10;
  }
  return Math.round(num * 100) / 100;
};

const emptyNutrition = () => ({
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

const normalizeNutrition = (raw = {}) => {
  const result = emptyNutrition();
  for (const key of NUTRIENT_KEYS) {
    if (key === 'addedSugar') {
      const v = raw.addedSugar;
      result.addedSugar = v === null || v === undefined || v === '' ? null : roundNutrient(v, 'addedSugar');
    } else if (key === 'totalSugar') {
      result.totalSugar = roundNutrient(raw.totalSugar ?? raw.sugar ?? 0, 'totalSugar');
    } else {
      result[key] = roundNutrient(raw[key] ?? 0, key);
    }
  }
  return result;
};

/**
 * Resolve the multiplier relative to the food's baseQuantity & baseUnit.
 * Never invents 1ml = 1g for arbitrary foods: volume -> weight requires
 * either food.densityGPerMl or an explicit serving conversion in food.servings.
 */
function resolveConversionFactor(food, quantity, unit) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty < 0) {
    return { ok: false, code: 'INVALID_QUANTITY', message: 'Quantity must be a non-negative number.' };
  }
  if (!MEASUREMENT_UNITS.includes(unit)) {
    return { ok: false, code: 'INVALID_UNIT', message: `Unsupported unit "${unit}".` };
  }

  const baseQty = Number(food.baseQuantity) > 0 ? Number(food.baseQuantity) : 100;
  const baseUnit = food.baseUnit || 'g';
  const servings = Array.isArray(food.servings) ? food.servings : [];

  // 1. Direct match on baseUnit === 'serving'
  if (unit === 'serving' && baseUnit === 'serving') {
    return { ok: true, factor: qty / baseQty, resolvedGrams: null, note: 'Scaled by base serving' };
  }

  // 2. Check explicit serving entry matching the requested unit (e.g., piece, serving, cup, tbsp, tsp)
  const matchingServing = servings.find((s) => s.unit === unit);
  if (matchingServing) {
    const perUnitQty = Number(matchingServing.quantityInUnit) > 0 ? Number(matchingServing.quantityInUnit) : 1;
    const count = qty / perUnitQty;
    if (baseUnit === 'g' && Number(matchingServing.weightGrams) > 0) {
      const grams = count * Number(matchingServing.weightGrams);
      return {
        ok: true,
        factor: grams / baseQty,
        resolvedGrams: Math.round(grams * 100) / 100,
        note: `Using serving conversion (${matchingServing.label || unit})`,
      };
    }
    if (baseUnit === 'ml' && Number(matchingServing.volumeMl) > 0) {
      const ml = count * Number(matchingServing.volumeMl);
      return {
        ok: true,
        factor: ml / baseQty,
        resolvedGrams: food.densityGPerMl ? Math.round(ml * food.densityGPerMl * 100) / 100 : null,
        note: `Using volume serving (${matchingServing.label || unit})`,
      };
    }
  }

  // 3. Weight units (g, kg, mg)
  if (WEIGHT_TO_GRAMS[unit] !== undefined) {
    const grams = qty * WEIGHT_TO_GRAMS[unit];
    if (baseUnit === 'g') {
      return {
        ok: true,
        factor: grams / baseQty,
        resolvedGrams: Math.round(grams * 100) / 100,
        note: 'Exact weight conversion',
      };
    }
    if (baseUnit === 'ml') {
      if (Number(food.densityGPerMl) > 0) {
        const ml = grams / Number(food.densityGPerMl);
        return {
          ok: true,
          factor: ml / baseQty,
          resolvedGrams: Math.round(grams * 100) / 100,
          note: `Converted weight to ml using density (${food.densityGPerMl} g/ml)`,
        };
      }
      return {
        ok: false,
        code: 'CONVERSION_UNAVAILABLE',
        message: `"${food.name}" is measured by volume (${baseQty}${baseUnit}) and has no density data to convert from ${unit}. Please use ml/l or add density.`,
      };
    }
  }

  // 4. Volume units (ml, l, cup, tbsp, tsp)
  if (VOLUME_TO_ML[unit] !== undefined) {
    const ml = qty * VOLUME_TO_ML[unit];
    if (baseUnit === 'ml') {
      return {
        ok: true,
        factor: ml / baseQty,
        resolvedGrams: Number(food.densityGPerMl) > 0 ? Math.round(ml * Number(food.densityGPerMl) * 100) / 100 : null,
        note: 'Exact volume conversion',
      };
    }
    if (baseUnit === 'g') {
      if (Number(food.densityGPerMl) > 0) {
        const grams = ml * Number(food.densityGPerMl);
        return {
          ok: true,
          factor: grams / baseQty,
          resolvedGrams: Math.round(grams * 100) / 100,
          note: `Converted volume using ingredient density (${food.densityGPerMl} g/ml)`,
        };
      }
      return {
        ok: false,
        code: 'CONVERSION_UNAVAILABLE',
        message: `Cannot reliably convert "${unit}" to grams for "${food.name}" because no density or cup/spoon weight is defined. Please enter weight (g/kg) or edit the ingredient's density/servings.`,
      };
    }
  }

  // 5. Fallback for piece/serving if food has servingSizeGrams
  if ((unit === 'piece' || unit === 'serving') && Number(food.servingSizeGrams) > 0 && baseUnit === 'g') {
    const grams = qty * Number(food.servingSizeGrams);
    return {
      ok: true,
      factor: grams / baseQty,
      resolvedGrams: Math.round(grams * 100) / 100,
      note: `Using serving weight (${food.servingSizeGrams}g)`,
    };
  }

  return {
    ok: false,
    code: 'CONVERSION_UNAVAILABLE',
    message: `No "${unit}" conversion is defined for "${food.name}". Please use grams (g/kg) or define a serving size.`,
  };
}

function calculateIngredientNutrition(food, quantity, unit) {
  const conversion = resolveConversionFactor(food, quantity, unit);
  if (!conversion.ok) {
    return conversion;
  }

  const base = food.nutritionPerBase || {};
  const calculated = emptyNutrition();
  for (const key of NUTRIENT_KEYS) {
    if (key === 'addedSugar') {
      calculated.addedSugar =
        base.addedSugar === null || base.addedSugar === undefined
          ? null
          : roundNutrient(Number(base.addedSugar) * conversion.factor, 'addedSugar');
    } else if (key === 'totalSugar') {
      calculated.totalSugar = roundNutrient((Number(base.totalSugar ?? base.sugar) || 0) * conversion.factor, 'totalSugar');
    } else {
      calculated[key] = roundNutrient((Number(base[key]) || 0) * conversion.factor, key);
    }
  }

  return {
    ok: true,
    calculatedNutrition: calculated,
    resolvedGrams: conversion.resolvedGrams,
    conversionNote: conversion.note,
  };
}

function sumNutritions(items = []) {
  const raw = emptyNutrition();
  for (const item of items) {
    if (!item) continue;
    for (const key of NUTRIENT_KEYS) {
      if (key === 'totalSugar') {
        raw.totalSugar += Number(item.totalSugar ?? item.sugar) || 0;
      } else if (key === 'addedSugar') {
        // Only sum known addedSugar values; unknown (null) ingredients do not inflate added sugar
        if (item.addedSugar !== null && item.addedSugar !== undefined) {
          raw.addedSugar += Number(item.addedSugar) || 0;
        }
      } else {
        raw[key] += Number(item[key]) || 0;
      }
    }
  }
  return normalizeNutrition(raw);
}

function divideNutrition(total, divisor) {
  const d = Number(divisor) > 0 ? Number(divisor) : 1;
  const result = emptyNutrition();
  for (const key of NUTRIENT_KEYS) {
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

function scaleNutrition(nutrition, factor) {
  const f = Number(factor) >= 0 ? Number(factor) : 1;
  const result = emptyNutrition();
  for (const key of NUTRIENT_KEYS) {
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

function normalizeNutritionRange(rawLow = {}, rawHigh = {}) {
  const low = normalizeNutrition(rawLow);
  const high = normalizeNutrition(rawHigh);
  for (const key of NUTRIENT_KEYS) {
    if (key === 'addedSugar') {
      if (low.addedSugar === null && high.addedSugar === null) continue;
      const l = low.addedSugar ?? 0;
      const h = high.addedSugar ?? l;
      low.addedSugar = Math.min(l, h);
      high.addedSugar = Math.max(l, h);
    } else {
      const l = Number(low[key]) || 0;
      const h = Number(high[key]) || 0;
      low[key] = Math.min(l, h);
      high[key] = Math.max(l, h);
    }
  }
  return { low, high };
}

function checkRangeUncertainty(low = {}, high = {}, thresholds = RANGE_WIDE_THRESHOLDS) {
  const wideNutrients = [];
  for (const key of NUTRIENT_KEYS) {
    const l = Number(low?.[key]) || 0;
    const h = Number(high?.[key]) || 0;
    const spread = Math.max(0, h - l);
    const limit = thresholds[key];
    if (limit !== undefined && spread > limit) {
      wideNutrients.push({ key, spread: roundNutrient(spread, key), threshold: limit });
    }
  }
  return {
    isTooWide: wideNutrients.length > 0,
    wideNutrients,
  };
}

function sumNutritionRanges(entries = []) {
  const lowItems = [];
  const highItems = [];
  let hasEstimated = false;
  let hasUncertain = false;
  const uncertainMeals = [];

  for (const entry of entries) {
    if (!entry) continue;
    const exact = entry.loggedNutrition || entry.totalNutrition || entry;
    const hasRange = Boolean(entry.isEstimated && entry.nutritionRange?.low && entry.nutritionRange?.high);

    if (hasRange) {
      hasEstimated = true;
      lowItems.push(entry.nutritionRange.low);
      highItems.push(entry.nutritionRange.high);
      if (entry.isUncertain) hasUncertain = true;
      uncertainMeals.push({
        mealId: entry._id ? String(entry._id) : null,
        mealName: entry.mealName || 'Estimated food',
        isUncertain: Boolean(entry.isUncertain),
        uncertaintyNote: entry.uncertaintyNote || '',
        caloriesLow: entry.nutritionRange.low.calories ?? 0,
        caloriesHigh: entry.nutritionRange.high.calories ?? 0,
      });
    } else {
      lowItems.push(exact);
      highItems.push(exact);
    }
  }

  return {
    low: sumNutritions(lowItems),
    high: sumNutritions(highItems),
    hasEstimated,
    hasUncertain,
    uncertainMeals,
  };
}

module.exports = {
  WEIGHT_TO_GRAMS,
  VOLUME_TO_ML,
  roundNutrient,
  emptyNutrition,
  normalizeNutrition,
  normalizeNutritionRange,
  checkRangeUncertainty,
  sumNutritionRanges,
  resolveConversionFactor,
  calculateIngredientNutrition,
  sumNutritions,
  divideNutrition,
  scaleNutrition,
};
