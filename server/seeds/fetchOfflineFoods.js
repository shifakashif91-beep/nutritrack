const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const axios = require('axios');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Food = require('../models/Food');
const { normalizeNutrition } = require('../utils/nutritionCalculator');
const { mapFoodCategory } = require('../services/foodProviders/providerUtils');

const CNF_BASE_URL = 'https://food-nutrition.canada.ca/api/canadian-nutrient-file';
const TIMEOUT_MS = 10000;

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

const COMMON_KEYWORDS = [
  'chicken', 'turkey', 'duck', 'egg', 'beef', 'steak', 'ground', 'lamb', 'veal', 'pork',
  'fish', 'salmon', 'tuna', 'cod', 'tilapia', 'shrimp', 'crab', 'sardine',
  'milk', 'yogurt', 'cheese', 'cheddar', 'mozzarella', 'butter', 'cream', 'whey',
  'rice', 'oat', 'bread', 'toast', 'bun', 'bagel', 'tortilla', 'pita', 'naan', 'roti',
  'pasta', 'spaghetti', 'macaroni', 'noodle', 'flour', 'cereal', 'quinoa', 'barley', 'corn',
  'potato', 'sweet potato', 'tomato', 'onion', 'garlic', 'ginger', 'spinach', 'broccoli',
  'carrot', 'cucumber', 'lettuce', 'cabbage', 'pea', 'cauliflower', 'mushroom', 'pepper',
  'zucchini', 'eggplant', 'celery', 'okra', 'radish', 'pumpkin', 'squash',
  'apple', 'banana', 'orange', 'mango', 'grape', 'strawberry', 'blueberry', 'watermelon',
  'lemon', 'lime', 'peach', 'pear', 'plum', 'pineapple', 'kiwi', 'avocado', 'date', 'fig',
  'lentil', 'chickpea', 'bean', 'soy', 'tofu', 'hummus',
  'almond', 'walnut', 'peanut', 'cashew', 'pistachio', 'pecan', 'seed', 'chia', 'flax',
  'oil', 'olive', 'canola', 'coconut', 'ghee', 'mayonnaise', 'sauce', 'ketchup', 'vinegar',
  'tea', 'coffee', 'juice', 'soda', 'cola', 'milkshake', 'smoothie', 'soup', 'broth',
  'honey', 'sugar', 'syrup', 'jam', 'chocolate', 'cookie', 'biscuit', 'cake', 'cracker', 'chip',
  'pizza', 'burger', 'sandwich', 'salad', 'curry', 'stew',
];

function inferServingUnit(measureName = '') {
  const lower = measureName.toLowerCase();
  if (/\bcup\b/.test(lower)) return 'cup';
  if (/\btbsp\b|tablespoon/.test(lower)) return 'tbsp';
  if (/\btsp\b|teaspoon/.test(lower)) return 'tsp';
  if (/\b(egg|piece|slice|fillet|apple|banana|onion|tomato|patty|biscuit|cookie|bar)\b/.test(lower)) return 'piece';
  return 'serving';
}

async function fetchCnfDoc(entry) {
  const code = entry.food_code;
  const [amountsRes, servingsRes] = await Promise.all([
    axios.get(`${CNF_BASE_URL}/nutrientamount/`, { params: { id: code, lang: 'en', type: 'json' }, timeout: TIMEOUT_MS }),
    axios.get(`${CNF_BASE_URL}/servingsize/`, { params: { id: code, lang: 'en', type: 'json' }, timeout: TIMEOUT_MS }).catch(() => ({ data: [] })),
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
    addedSugar: null,
    sodium: byId.get(CNF_NUTRIENT_IDS.sodium) ?? 0,
    cholesterol: byId.get(CNF_NUTRIENT_IDS.cholesterol) ?? 0,
  });

  if (nutritionPerBase.calories === 0 && nutritionPerBase.protein === 0 && nutritionPerBase.carbs === 0 && nutritionPerBase.fat === 0) {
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
    servings.push({ label: `${s.measure_name.trim()} (${weightGrams}g)`, unit, quantityInUnit: 1, weightGrams, volumeMl: null });
    if (servings.length >= 4) break;
  }

  return {
    name: String(entry.food_description || '').trim(),
    brand: '',
    category: mapFoodCategory(entry.food_description),
    description: 'Official Health Canada Canadian Nutrient File (per 100g edible portion)',
    imageUrl: '',
    baseQuantity: 100,
    baseUnit: 'g',
    nutritionPerBase,
    densityGPerMl: null,
    servingSizeGrams: servings[0]?.weightGrams || null,
    servings,
    source: 'cnf',
    externalId: String(code),
    owner: null,
    isPublic: true,
    isDemoData: false,
  };
}

async function run() {
  await connectDB();

  const targetNew = Number(process.argv[2]) || 2000;
  const existingDocs = await Food.find({ source: 'cnf' }).select('externalId').lean();
  const existingIds = new Set(existingDocs.map((d) => String(d.externalId)));
  console.log(`Existing CNF foods in DB: ${existingIds.size}. Fetching up to ${targetNew} more...`);

  const indexRes = await axios.get(`${CNF_BASE_URL}/food/`, { params: { lang: 'en', type: 'json' }, timeout: 15000 });
  const allFoods = Array.isArray(indexRes.data) ? indexRes.data : [];

  // Prioritize common everyday foods first, then remaining foods
  const prioritized = [];
  const rest = [];
  for (const entry of allFoods) {
    if (existingIds.has(String(entry.food_code))) continue;
    const desc = (entry.food_description || '').toLowerCase();
    if (COMMON_KEYWORDS.some((kw) => desc.includes(kw))) {
      prioritized.push(entry);
    } else {
      rest.push(entry);
    }
  }
  const candidates = [...prioritized, ...rest];

  let added = 0;
  const BATCH_SIZE = 20;

  for (let i = 0; i < candidates.length && added < targetNew; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(batch.map((entry) => fetchCnfDoc(entry)));
    const docsToInsert = settled
      .filter((r) => r.status === 'fulfilled' && r.value)
      .map((r) => r.value)
      .slice(0, targetNew - added);

    if (docsToInsert.length > 0) {
      await Food.insertMany(docsToInsert, { ordered: false }).catch(() => {});
      added += docsToInsert.length;
    }

    if (added % 200 < BATCH_SIZE || added >= targetNew) {
      console.log(`Progress: added ${added} / ${targetNew} new foods...`);
    }
  }

  const totalInDb = await Food.countDocuments({ isPublic: true });
  console.log(`Done! Added ${added} new foods. Total public foods in local MongoDB: ${totalInDb}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Offline food fetch failed:', err);
  process.exit(1);
});
