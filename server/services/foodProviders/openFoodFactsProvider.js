const axios = require('axios');
const { normalizeNutrition } = require('../../utils/nutritionCalculator');
const { createTtlCache, mapFoodCategory, scoreNameMatch } = require('./providerUtils');

const OFF_SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const OFF_PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product';

const searchCache = createTtlCache(10 * 60 * 1000, 150);

const getHeaders = () => ({
  'User-Agent': process.env.OPEN_FOOD_FACTS_USER_AGENT || 'NutriTrack-UniversityProject/1.0',
  Accept: 'application/json',
});

const extractNutrientsPer100g = (nutriments = {}) => {
  let calories = Number(nutriments['energy-kcal_100g']);
  if (!Number.isFinite(calories) || calories <= 0) {
    const kj = Number(nutriments['energy-kj_100g'] ?? nutriments['energy_100g']);
    calories = Number.isFinite(kj) && kj > 0 ? kj / 4.184 : 0;
  }

  let sodiumMg = 0;
  if (Number.isFinite(Number(nutriments.sodium_100g))) {
    sodiumMg = Number(nutriments.sodium_100g) * 1000;
  } else if (Number.isFinite(Number(nutriments.salt_100g))) {
    sodiumMg = (Number(nutriments.salt_100g) / 2.5) * 1000;
  }

  const cholesterolMg = Number.isFinite(Number(nutriments.cholesterol_100g))
    ? Number(nutriments.cholesterol_100g) * 1000
    : 0;

  const addedSugarsRaw = nutriments['added-sugars_100g'];
  const addedSugar =
    addedSugarsRaw !== undefined && addedSugarsRaw !== null && addedSugarsRaw !== '' && Number.isFinite(Number(addedSugarsRaw))
      ? Number(addedSugarsRaw)
      : null;

  return normalizeNutrition({
    calories,
    protein: Number(nutriments.proteins_100g) || 0,
    carbs: Number(nutriments.carbohydrates_100g) || 0,
    fat: Number(nutriments.fat_100g) || 0,
    saturatedFat: Number(nutriments['saturated-fat_100g']) || 0,
    fibre: Number(nutriments.fiber_100g) || 0,
    totalSugar: Number(nutriments.sugars_100g) || 0,
    addedSugar,
    sodium: sodiumMg,
    cholesterol: cholesterolMg,
  });
};

const normalizeProduct = (product) => {
  const displayName = (product?.product_name_en || product?.product_name || '').trim();
  if (!product || !displayName || !product.nutriments) return null;
  const nutritionPerBase = extractNutrientsPer100g(product.nutriments);

  // Skip entries with completely empty nutrition data
  if (
    nutritionPerBase.calories === 0 &&
    nutritionPerBase.protein === 0 &&
    nutritionPerBase.carbs === 0 &&
    nutritionPerBase.fat === 0
  ) {
    return null;
  }

  const servings = [];
  const servingQty = Number(product.serving_quantity);
  if (Number.isFinite(servingQty) && servingQty > 0) {
    servings.push({
      label: product.serving_size || `${servingQty}g serving`,
      unit: 'serving',
      quantityInUnit: 1,
      weightGrams: servingQty,
      volumeMl: null,
    });
  }

  return {
    externalId: String(product.code || product._id || ''),
    name: displayName,
    brand: (product.brands || '').split(',')[0].trim(),
    category: mapFoodCategory((product.categories_tags || []).join(' ')),
    description: product.serving_size ? `Serving info: ${product.serving_size}` : 'Sourced from Open Food Facts',
    imageUrl: product.image_front_small_url || product.image_url || '',
    baseQuantity: 100,
    baseUnit: 'g',
    nutritionPerBase,
    densityGPerMl: null,
    servingSizeGrams: Number.isFinite(servingQty) && servingQty > 0 ? servingQty : null,
    servings,
    source: 'openfoodfacts',
    isPublic: true,
    isDemoData: false,
  };
};

async function searchOpenFoodFacts(query, limit = 10) {
  const trimmed = String(query || '').trim();
  const cacheKey = `${trimmed.toLowerCase()}:${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  try {
    const response = await axios.get(OFF_SEARCH_URL, {
      params: {
        search_terms: trimmed,
        search_simple: 1,
        action: 'process',
        json: 1,
        lc: 'en',
        sort_by: 'unique_scans_n',
        page_size: Math.min(limit * 2, 24),
        fields:
          'code,product_name,product_name_en,brands,image_front_small_url,image_url,serving_size,serving_quantity,nutriments,categories_tags',
      },
      headers: getHeaders(),
      timeout: 7000,
    });

    const products = Array.isArray(response.data?.products) ? response.data.products : [];
    const items = products
      .map(normalizeProduct)
      .filter(Boolean)
      .sort((a, b) => scoreNameMatch(b.name, trimmed) - scoreNameMatch(a.name, trimmed))
      .slice(0, limit);

    const result = { items, status: 'ok', provider: 'Open Food Facts' };
    searchCache.set(cacheKey, result);
    return result;
  } catch (err) {
    return {
      items: [],
      status: 'unavailable',
      provider: 'Open Food Facts',
      error: err.code === 'ECONNABORTED' ? 'Open Food Facts request timed out.' : 'Unable to reach Open Food Facts API right now.',
    };
  }
}

async function getOpenFoodFactsByCode(code) {
  try {
    const response = await axios.get(`${OFF_PRODUCT_URL}/${encodeURIComponent(code)}.json`, {
      headers: getHeaders(),
      timeout: 7000,
    });
    if (response.data?.status === 1 && response.data.product) {
      return normalizeProduct(response.data.product);
    }
    return null;
  } catch (_) {
    return null;
  }
}

module.exports = {
  searchOpenFoodFacts,
  getOpenFoodFactsByCode,
};
