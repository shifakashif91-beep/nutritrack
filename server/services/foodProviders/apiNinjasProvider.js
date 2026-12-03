const axios = require('axios');
const { normalizeNutrition } = require('../../utils/nutritionCalculator');
const { createTtlCache, mapFoodCategory } = require('./providerUtils');

const API_NINJAS_URL = 'https://api.api-ninjas.com/v1/nutrition';
const searchCache = createTtlCache(15 * 60 * 1000, 100);

const numOrZero = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

async function searchApiNinjas(query, limit = 6) {
  const apiKey = process.env.API_NINJAS_KEY;
  if (!apiKey) {
    return { items: [], status: 'not_configured', provider: 'API Ninjas' };
  }

  const trimmed = String(query || '').trim().toLowerCase();
  if (trimmed.length < 2) {
    return { items: [], status: 'ok', provider: 'API Ninjas' };
  }

  const cacheKey = `${trimmed}:${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  try {
    const response = await axios.get(API_NINJAS_URL, {
      params: { query: trimmed },
      headers: { 'X-Api-Key': apiKey },
      timeout: 7000,
    });

    const rows = Array.isArray(response.data) ? response.data.slice(0, limit) : [];
    const items = rows
      .map((item) => {
        const servingGrams = numOrZero(item.serving_size_g) || 100;
        const scaleTo100g = servingGrams > 0 ? 100 / servingGrams : 1;

        const nutritionPerBase = normalizeNutrition({
          calories: numOrZero(item.calories) * scaleTo100g,
          protein: numOrZero(item.protein_g) * scaleTo100g,
          carbs: numOrZero(item.carbohydrates_total_g) * scaleTo100g,
          fat: numOrZero(item.fat_total_g) * scaleTo100g,
          saturatedFat: numOrZero(item.fat_saturated_g) * scaleTo100g,
          fibre: numOrZero(item.fiber_g) * scaleTo100g,
          totalSugar: numOrZero(item.sugar_g) * scaleTo100g,
          addedSugar: null,
          sodium: numOrZero(item.sodium_mg) * scaleTo100g,
          cholesterol: numOrZero(item.cholesterol_mg) * scaleTo100g,
        });

        if (
          nutritionPerBase.calories === 0 &&
          nutritionPerBase.protein === 0 &&
          nutritionPerBase.carbs === 0 &&
          nutritionPerBase.fat === 0
        ) {
          return null;
        }

        const displayName = String(item.name || '').trim();
        return {
          externalId: displayName.toLowerCase().replace(/\s+/g, '-'),
          name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
          brand: '',
          category: mapFoodCategory(displayName),
          description: `API Ninjas Nutrition (scaled from ${servingGrams}g serving to 100g)`,
          imageUrl: '',
          baseQuantity: 100,
          baseUnit: 'g',
          nutritionPerBase,
          densityGPerMl: null,
          servingSizeGrams: servingGrams,
          servings: [{ label: `1 serving (${servingGrams}g)`, unit: 'serving', quantityInUnit: 1, weightGrams: servingGrams }],
          source: 'apininjas',
          isPublic: true,
          isDemoData: false,
        };
      })
      .filter(Boolean);

    const result = { items, status: 'ok', provider: 'API Ninjas' };
    searchCache.set(cacheKey, result);
    return result;
  } catch (err) {
    return {
      items: [],
      status: 'unavailable',
      provider: 'API Ninjas',
      error: 'Unable to reach API Ninjas Nutrition API.',
    };
  }
}

module.exports = { searchApiNinjas };
