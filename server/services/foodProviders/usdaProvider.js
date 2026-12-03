const axios = require('axios');
const { normalizeNutrition } = require('../../utils/nutritionCalculator');
const { createTtlCache, mapFoodCategory, scoreNameMatch } = require('./providerUtils');

const USDA_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const searchCache = createTtlCache(15 * 60 * 1000, 150);

const pickNutrient = (foodNutrients = [], names = [], preferredUnit = null) => {
  const candidates = foodNutrients.filter((n) =>
    names.some((name) => (n.nutrientName || '').toLowerCase().includes(name))
  );
  if (candidates.length === 0) return 0;
  if (preferredUnit) {
    const unitMatch = candidates.find((n) => (n.unitName || '').toUpperCase() === preferredUnit.toUpperCase());
    if (unitMatch) return Number(unitMatch.value) || 0;
  }
  return Number(candidates[0].value) || 0;
};

const pickCaloriesKcal = (foodNutrients = []) => {
  const exactKcal = foodNutrients.find(
    (n) =>
      (n.nutrientId === 1008 || String(n.nutrientNumber) === '208' || (n.nutrientName || '').toLowerCase() === 'energy') &&
      (n.unitName || '').toUpperCase() === 'KCAL'
  );
  if (exactKcal && Number.isFinite(Number(exactKcal.value))) {
    return Number(exactKcal.value);
  }
  const kj = foodNutrients.find(
    (n) => (n.nutrientName || '').toLowerCase() === 'energy' && (n.unitName || '').toUpperCase() === 'KJ'
  );
  if (kj && Number.isFinite(Number(kj.value)) && Number(kj.value) > 0) {
    return Number(kj.value) / 4.184;
  }
  return 0;
};

const DATA_TYPE_RANK = {
  Foundation: 3,
  'SR Legacy': 2,
  'Survey (FNDDS)': 1,
  Branded: 0,
};

async function searchUsdaFoods(query, limit = 8) {
  const apiKey = process.env.USDA_API_KEY || 'DEMO_KEY';
  const trimmed = String(query || '').trim();
  const cacheKey = `${trimmed.toLowerCase()}:${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  try {
    const response = await axios.get(USDA_SEARCH_URL, {
      params: {
        api_key: apiKey,
        query: trimmed,
        pageSize: Math.min(limit * 2, 16),
        dataType: 'Foundation,SR Legacy,Branded',
      },
      timeout: 7000,
    });

    const foods = Array.isArray(response.data?.foods) ? response.data.foods : [];
    const seenSignatures = new Set();
    const items = foods
      .map((f) => {
        const nutrients = f.foodNutrients || [];
        const nutritionPerBase = normalizeNutrition({
          calories: pickCaloriesKcal(nutrients),
          protein: pickNutrient(nutrients, ['protein']),
          carbs: pickNutrient(nutrients, ['carbohydrate']),
          fat: pickNutrient(nutrients, ['total lipid']),
          saturatedFat: pickNutrient(nutrients, ['fatty acids, total saturated']),
          fibre: pickNutrient(nutrients, ['fiber, total dietary']),
          totalSugar: pickNutrient(nutrients, ['sugars, total', 'total sugars']),
          addedSugar: (() => {
            const added = nutrients.find((n) => {
              const name = (n.nutrientName || '').toLowerCase();
              return name.includes('sugars, added') || name.includes('added sugars');
            });
            return added && Number.isFinite(Number(added.value)) ? Number(added.value) : null;
          })(),
          sodium: pickNutrient(nutrients, ['sodium, na']),
          cholesterol: pickNutrient(nutrients, ['cholesterol']),
        });

        if (
          nutritionPerBase.calories === 0 &&
          nutritionPerBase.protein === 0 &&
          nutritionPerBase.carbs === 0 &&
          nutritionPerBase.fat === 0
        ) {
          return null;
        }

        const cleanName = String(f.description || '').trim();
        const sig = `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}:${nutritionPerBase.calories}`;
        if (seenSignatures.has(sig)) return null;
        seenSignatures.add(sig);

        const servingGrams = f.servingSizeUnit === 'g' ? Number(f.servingSize) || null : null;
        return {
          externalId: String(f.fdcId),
          name: cleanName,
          brand: f.brandName || f.brandOwner || '',
          category: mapFoodCategory(`${f.foodCategory || ''} ${f.description || ''}`),
          description: f.servingSize
            ? `USDA ${f.dataType || 'FoodData'} • Serving: ${f.servingSize}${f.servingSizeUnit || 'g'}`
            : `USDA ${f.dataType || 'FoodData Central'} (per 100g)`,
          imageUrl: '',
          baseQuantity: 100,
          baseUnit: 'g',
          nutritionPerBase,
          densityGPerMl: null,
          servingSizeGrams: servingGrams,
          servings: servingGrams
            ? [{ label: `${servingGrams}g serving`, unit: 'serving', quantityInUnit: 1, weightGrams: servingGrams }]
            : [],
          source: 'usda',
          _rank: (DATA_TYPE_RANK[f.dataType] ?? 0) * 10 + scoreNameMatch(f.description, trimmed),
          isPublic: true,
          isDemoData: false,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b._rank - a._rank)
      .slice(0, limit)
      .map(({ _rank, ...item }) => item);

    const result = { items, status: 'ok', provider: 'USDA FoodData Central' };
    searchCache.set(cacheKey, result);
    return result;
  } catch (err) {
    const isRateLimited = err.response?.status === 429;
    return {
      items: [],
      status: 'unavailable',
      provider: 'USDA FoodData Central',
      error: isRateLimited
        ? 'USDA DEMO_KEY rate limit reached. Add a free USDA_API_KEY in .env for higher limits.'
        : 'Unable to reach USDA FoodData Central API.',
    };
  }
}

module.exports = { searchUsdaFoods };
