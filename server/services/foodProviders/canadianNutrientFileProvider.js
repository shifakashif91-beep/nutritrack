const axios = require('axios');
const { normalizeNutrition } = require('../../utils/nutritionCalculator');
const { createTtlCache, mapFoodCategory, scoreNameMatch } = require('./providerUtils');

const CNF_BASE_URL = 'https://food-nutrition.canada.ca/api/canadian-nutrient-file';
const TIMEOUT_MS = 8000;

// Health Canada CNF nutrient_name_id mappings (values are always per 100g edible portion)
const CNF_NUTRIENT_IDS = {
  calories: 208,
  protein: 203,
  carbs: 205,
  fat: 204,
  saturatedFat: 606,
  fibre: 291,
  totalSugar: 269,
  sodium: 307,
  cholesterol: 601,
};

let foodIndexCache = null;
let foodIndexExpiresAt = 0;
let foodIndexPromise = null;

const searchCache = createTtlCache(15 * 60 * 1000, 150);
const foodDetailsCache = createTtlCache(60 * 60 * 1000, 300);

async function getFoodIndex() {
  if (foodIndexCache && Date.now() < foodIndexExpiresAt) {
    return foodIndexCache;
  }
  if (foodIndexPromise) {
    return foodIndexPromise;
  }

  foodIndexPromise = axios
    .get(`${CNF_BASE_URL}/food/`, {
      params: { lang: 'en', type: 'json' },
      timeout: TIMEOUT_MS,
    })
    .then((res) => {
      const list = Array.isArray(res.data) ? res.data : [];
      foodIndexCache = list;
      foodIndexExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
      return list;
    })
    .finally(() => {
      foodIndexPromise = null;
    });

  return foodIndexPromise;
}

function inferServingUnit(measureName = '') {
  const lower = measureName.toLowerCase();
  if (/\bcup\b/.test(lower)) return 'cup';
  if (/\btbsp\b|tablespoon/.test(lower)) return 'tbsp';
  if (/\btsp\b|teaspoon/.test(lower)) return 'tsp';
  if (/\b(egg|piece|slice|fillet|apple|banana|onion|tomato|patty|biscuit|cookie|bar)\b/.test(lower)) return 'piece';
  return 'serving';
}

async function fetchCnfFoodDetails(foodEntry) {
  const code = foodEntry.food_code;
  const cached = foodDetailsCache.get(code);
  if (cached) return cached;

  const [amountsRes, servingsRes] = await Promise.all([
    axios.get(`${CNF_BASE_URL}/nutrientamount/`, {
      params: { id: code, lang: 'en', type: 'json' },
      timeout: TIMEOUT_MS,
    }),
    axios
      .get(`${CNF_BASE_URL}/servingsize/`, {
        params: { id: code, lang: 'en', type: 'json' },
        timeout: TIMEOUT_MS,
      })
      .catch(() => ({ data: [] })),
  ]);

  const amounts = Array.isArray(amountsRes.data) ? amountsRes.data : [];
  const byId = new Map();
  for (const row of amounts) {
    if (row && row.nutrient_name_id !== undefined) {
      byId.set(Number(row.nutrient_name_id), Number(row.nutrient_value) || 0);
    }
  }

  const nutritionPerBase = normalizeNutrition({
    calories: byId.get(CNF_NUTRIENT_IDS.calories) ?? 0,
    protein: byId.get(CNF_NUTRIENT_IDS.protein) ?? 0,
    carbs: byId.get(CNF_NUTRIENT_IDS.carbs) ?? 0,
    fat: byId.get(CNF_NUTRIENT_IDS.fat) ?? 0,
    saturatedFat: byId.get(CNF_NUTRIENT_IDS.saturatedFat) ?? 0,
    fibre: byId.get(CNF_NUTRIENT_IDS.fibre) ?? 0,
    totalSugar: byId.get(CNF_NUTRIENT_IDS.totalSugar) ?? 0,
    // Health Canada CNF tracks total sugars but does not separate added sugars
    addedSugar: null,
    sodium: byId.get(CNF_NUTRIENT_IDS.sodium) ?? 0,
    cholesterol: byId.get(CNF_NUTRIENT_IDS.cholesterol) ?? 0,
  });

  if (
    nutritionPerBase.calories === 0 &&
    nutritionPerBase.protein === 0 &&
    nutritionPerBase.carbs === 0 &&
    nutritionPerBase.fat === 0
  ) {
    return null;
  }

  const rawServings = Array.isArray(servingsRes.data) ? servingsRes.data : [];
  const servings = [];
  const seenUnits = new Set();

  for (const s of rawServings) {
    const factor = Number(s.conversion_factor_value);
    if (!Number.isFinite(factor) || factor <= 0 || !s.measure_name) continue;
    const weightGrams = Math.round(factor * 100 * 10) / 10;
    const unit = inferServingUnit(s.measure_name);
    if (seenUnits.has(`${unit}:${s.measure_name}`)) continue;
    seenUnits.add(`${unit}:${s.measure_name}`);
    servings.push({
      label: `${s.measure_name.trim()} (${weightGrams}g)`,
      unit,
      quantityInUnit: 1,
      weightGrams,
      volumeMl: null,
    });
    if (servings.length >= 4) break;
  }

  const doc = {
    externalId: String(code),
    name: String(foodEntry.food_description || '').trim(),
    brand: '',
    category: mapFoodCategory(foodEntry.food_description),
    description: 'Official Health Canada Canadian Nutrient File (per 100g edible portion)',
    imageUrl: '',
    baseQuantity: 100,
    baseUnit: 'g',
    nutritionPerBase,
    densityGPerMl: null,
    servingSizeGrams: servings[0]?.weightGrams || null,
    servings,
    source: 'cnf',
    isPublic: true,
    isDemoData: false,
  };

  foodDetailsCache.set(code, doc);
  return doc;
}

async function searchCanadianNutrientFile(query, limit = 6) {
  const trimmed = String(query || '').trim().toLowerCase();
  if (trimmed.length < 2) {
    return { items: [], status: 'ok', provider: 'Canadian Nutrient File' };
  }

  const cacheKey = `${trimmed}:${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  try {
    const index = await getFoodIndex();
    const tokens = trimmed.split(/\s+/).filter(Boolean);

    const scored = [];
    for (const entry of index) {
      const desc = (entry.food_description || '').toLowerCase();
      if (!tokens.every((t) => desc.includes(t))) continue;
      const score = scoreNameMatch(entry.food_description, trimmed);
      scored.push({ entry, score });
    }

    scored.sort((a, b) => b.score - a.score || a.entry.food_description.length - b.entry.food_description.length);
    const topEntries = scored.slice(0, Math.min(limit, 8)).map((s) => s.entry);

    const settled = await Promise.allSettled(topEntries.map((entry) => fetchCnfFoodDetails(entry)));
    const items = settled
      .filter((r) => r.status === 'fulfilled' && r.value)
      .map((r) => r.value);

    const result = { items, status: 'ok', provider: 'Canadian Nutrient File' };
    searchCache.set(cacheKey, result);
    return result;
  } catch (err) {
    return {
      items: [],
      status: 'unavailable',
      provider: 'Canadian Nutrient File',
      error:
        err.code === 'ECONNABORTED'
          ? 'Canadian Nutrient File request timed out.'
          : 'Unable to reach Health Canada Canadian Nutrient File API.',
    };
  }
}

module.exports = { searchCanadianNutrientFile };
