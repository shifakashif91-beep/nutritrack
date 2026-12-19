const Food = require('../models/Food');
const { searchOpenFoodFacts } = require('./foodProviders/openFoodFactsProvider');
const { searchUsdaFoods } = require('./foodProviders/usdaProvider');
const { searchCanadianNutrientFile } = require('./foodProviders/canadianNutrientFileProvider');
const { searchApiNinjas } = require('./foodProviders/apiNinjasProvider');
const { EXTERNAL_SOURCES, scoreNameMatch, resolveFoodImageUrl } = require('./foodProviders/providerUtils');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PROVIDER_REGISTRY = {
  usda: { fn: (q) => searchUsdaFoods(q, 8), label: 'USDA FoodData Central' },
  cnf: { fn: (q) => searchCanadianNutrientFile(q, 6), label: 'Canadian Nutrient File' },
  openfoodfacts: { fn: (q) => searchOpenFoodFacts(q, 10), label: 'Open Food Facts' },
  apininjas: { fn: (q) => searchApiNinjas(q, 6), label: 'API Ninjas' },
};

/**
 * Search foods across:
 * 1. User's private custom foods + Public/Seed/Admin MongoDB foods
 * 2. Multiple live external nutrition APIs (USDA FoodData Central, Health Canada CNF,
 *    Open Food Facts, and optional API Ninjas) in parallel
 */
async function searchCombinedFoods({ query = '', category = '', source = 'all', userId = null, includeExternal = true, limit = 25 }) {
  const trimmed = String(query).trim();
  const mongoFilter = {
    $or: [{ isPublic: true }, ...(userId ? [{ owner: userId }] : [])],
  };

  if (category && category !== 'All') {
    mongoFilter.category = category;
  }

  if (source === 'custom') {
    delete mongoFilter.$or;
    mongoFilter.owner = userId;
    mongoFilter.source = 'custom';
  } else if (source === 'local') {
    mongoFilter.source = { $in: ['seed', 'admin', 'custom'] };
  } else if (EXTERNAL_SOURCES.includes(source)) {
    mongoFilter.source = source;
  }

  if (trimmed) {
    const regex = new RegExp(escapeRegex(trimmed), 'i');
    mongoFilter.$and = [
      {
        $or: [{ name: regex }, { brand: regex }, { category: regex }, { description: regex }],
      },
    ];
  }

  const localLimit = includeExternal && trimmed.length >= 2 && source === 'all' ? 15 : limit;
  const rawLocal = await Food.find(mongoFilter)
    .sort({ source: 1, name: 1 })
    .limit(localLimit * 2)
    .lean();

  const localFoods = trimmed
    ? rawLocal
        .sort((a, b) => scoreNameMatch(b.name, trimmed) - scoreNameMatch(a.name, trimmed))
        .slice(0, localLimit)
    : rawLocal.slice(0, localLimit);

  let externalFoods = [];
  const externalStatus = [];

  const shouldQueryExternal = includeExternal && trimmed.length >= 2 && source !== 'custom' && source !== 'local';
  if (shouldQueryExternal) {
    const selectedProviders = EXTERNAL_SOURCES.includes(source)
      ? [source]
      : ['usda', 'cnf', 'openfoodfacts', 'apininjas'];

    const settled = await Promise.allSettled(selectedProviders.map((key) => PROVIDER_REGISTRY[key].fn(trimmed)));
    const existingKeys = new Set(
      localFoods.filter((f) => f.externalId).map((f) => `${f.source}:${f.externalId}`)
    );

    const collected = [];
    for (let idx = 0; idx < settled.length; idx += 1) {
      const outcome = settled[idx];
      const providerKey = selectedProviders[idx];
      if (outcome.status !== 'fulfilled') {
        externalStatus.push({
          provider: PROVIDER_REGISTRY[providerKey].label,
          status: 'unavailable',
          error: 'Provider request failed.',
        });
        continue;
      }

      const res = outcome.value;
      if (res.status !== 'not_configured') {
        externalStatus.push({ provider: res.provider, status: res.status, error: res.error || null });
      }

      for (const item of res.items || []) {
        if (category && category !== 'All' && item.category !== category) continue;
        const key = `${item.source}:${item.externalId}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          collected.push(item);
        }
      }
    }

    externalFoods = collected.sort((a, b) => scoreNameMatch(b.name, trimmed) - scoreNameMatch(a.name, trimmed));
  }

  const withImages = (arr) =>
    arr.map((item) => (item.imageUrl ? item : { ...item, imageUrl: resolveFoodImageUrl(item) }));

  const enrichedLocal = withImages(localFoods);
  const enrichedExternal = withImages(externalFoods);

  return {
    localFoods: enrichedLocal,
    externalFoods: enrichedExternal,
    combined: [...enrichedLocal, ...enrichedExternal],
    externalStatus,
  };
}

/**
 * Ensure an external API food is persisted/cached in MongoDB so Meals, Recipes,
 * and Comparisons can reference a real Food document ID.
 */
async function cacheExternalFood(foodPayload) {
  if (!foodPayload || !foodPayload.externalId || !foodPayload.source) {
    return null;
  }
  const existing = await Food.findOne({
    source: foodPayload.source,
    externalId: String(foodPayload.externalId),
  });
  if (existing) return existing;

  return Food.create({
    name: foodPayload.name,
    brand: foodPayload.brand || '',
    category: foodPayload.category || 'Other',
    description: foodPayload.description || '',
    imageUrl: foodPayload.imageUrl || '',
    baseQuantity: foodPayload.baseQuantity || 100,
    baseUnit: foodPayload.baseUnit || 'g',
    nutritionPerBase: foodPayload.nutritionPerBase,
    densityGPerMl: foodPayload.densityGPerMl || null,
    servingSizeGrams: foodPayload.servingSizeGrams || null,
    servings: foodPayload.servings || [],
    source: foodPayload.source,
    externalId: String(foodPayload.externalId),
    owner: null,
    isPublic: true,
    isDemoData: false,
  });
}

module.exports = {
  searchCombinedFoods,
  cacheExternalFood,
};
