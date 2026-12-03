const Food = require('../models/Food');
const AppError = require('../utils/AppError');
const { cacheExternalFood } = require('./foodService');
const { EXTERNAL_SOURCES } = require('./foodProviders/providerUtils');
const {
  calculateIngredientNutrition,
  sumNutritions,
  divideNutrition,
  scaleNutrition,
  normalizeNutrition,
} = require('../utils/nutritionCalculator');

/**
 * Authoritatively resolves every ingredient against MongoDB (or caches verified external
 * food data) and calculates exact nutrition values on the server.
 */
async function resolveAndCalculateIngredients(rawIngredients = [], userId) {
  const calculatedEntries = [];

  for (const raw of rawIngredients) {
    let foodDoc = null;

    if (raw.foodId) {
      foodDoc = await Food.findById(raw.foodId);
      if (!foodDoc) {
        throw new AppError(`Food "${raw.foodName || raw.foodId}" was not found.`, 404, 'FOOD_NOT_FOUND');
      }
      // Enforce ownership check on private custom foods
      if (!foodDoc.isPublic && String(foodDoc.owner) !== String(userId)) {
        throw new AppError(`You do not have permission to use private food "${foodDoc.name}".`, 403, 'FORBIDDEN');
      }
    } else if (raw.externalId && EXTERNAL_SOURCES.includes(raw.foodSource) && raw.nutritionPerBase) {
      foodDoc = await cacheExternalFood({
        externalId: raw.externalId,
        source: raw.foodSource,
        name: raw.foodName,
        brand: raw.brand || '',
        category: raw.category || 'Other',
        imageUrl: raw.imageUrl || '',
        baseQuantity: raw.baseQuantity || 100,
        baseUnit: raw.baseUnit || 'g',
        nutritionPerBase: normalizeNutrition(raw.nutritionPerBase),
        servingSizeGrams: raw.servingSizeGrams || null,
        servings: raw.servings || [],
      });
    } else if (raw.nutritionPerBase && raw.foodName) {
      // Inline snapshot fallback (still computed authoritatively server-side)
      foodDoc = {
        _id: null,
        name: raw.foodName,
        source: raw.foodSource || 'custom',
        externalId: raw.externalId || null,
        imageUrl: raw.imageUrl || '',
        baseQuantity: Number(raw.baseQuantity) || 100,
        baseUnit: raw.baseUnit || 'g',
        densityGPerMl: raw.densityGPerMl || null,
        servingSizeGrams: raw.servingSizeGrams || null,
        servings: raw.servings || [],
        nutritionPerBase: normalizeNutrition(raw.nutritionPerBase),
      };
    } else {
      throw new AppError(`Ingredient "${raw.foodName || 'Unknown'}" is missing food reference or nutrition data.`, 400, 'INVALID_INGREDIENT');
    }

    const calcResult = calculateIngredientNutrition(foodDoc, raw.quantity, raw.unit);
    if (!calcResult.ok) {
      throw new AppError(calcResult.message, 400, calcResult.code);
    }

    calculatedEntries.push({
      foodId: foodDoc._id || null,
      foodName: foodDoc.name,
      foodSource: foodDoc.source || raw.foodSource || 'custom',
      externalId: foodDoc.externalId || raw.externalId || null,
      imageUrl: foodDoc.imageUrl || raw.imageUrl || '',
      quantity: Number(raw.quantity),
      unit: raw.unit,
      resolvedGrams: calcResult.resolvedGrams,
      baseQuantity: foodDoc.baseQuantity,
      baseUnit: foodDoc.baseUnit,
      densityGPerMl: foodDoc.densityGPerMl || null,
      servingSizeGrams: foodDoc.servingSizeGrams || null,
      servings: foodDoc.servings || [],
      nutritionPerBase: normalizeNutrition(foodDoc.nutritionPerBase),
      calculatedNutrition: calcResult.calculatedNutrition,
    });
  }

  return calculatedEntries;
}

function computeMealTotals(ingredients, servings = 1, servingsConsumed = null) {
  const safeServings = Number(servings) >= 0.25 ? Number(servings) : 1;
  const safeConsumed =
    servingsConsumed !== null && servingsConsumed !== undefined && Number(servingsConsumed) > 0
      ? Number(servingsConsumed)
      : safeServings;

  const totalNutrition = sumNutritions(ingredients.map((i) => i.calculatedNutrition));
  const perServingNutrition = divideNutrition(totalNutrition, safeServings);
  const loggedNutrition =
    safeConsumed === safeServings
      ? totalNutrition
      : scaleNutrition(perServingNutrition, safeConsumed);

  return {
    servings: safeServings,
    servingsConsumed: safeConsumed,
    totalNutrition,
    perServingNutrition,
    loggedNutrition,
  };
}

module.exports = {
  resolveAndCalculateIngredients,
  computeMealTotals,
};
