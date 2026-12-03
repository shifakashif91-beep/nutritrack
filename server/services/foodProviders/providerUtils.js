const EXTERNAL_SOURCES = ['openfoodfacts', 'usda', 'cnf', 'apininjas'];

function createTtlCache(ttlMs = 10 * 60 * 1000, maxEntries = 150) {
  const store = new Map();
  return {
    get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      if (Date.now() > entry.expiresAt) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    set(key, value) {
      if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        store.delete(oldestKey);
      }
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  };
}

function mapFoodCategory(raw = '') {
  const text = String(raw).toLowerCase();
  if (!text) return 'Other';
  if (/(beverage|drink|juice|tea|coffee|soda|smoothie|water)/.test(text)) return 'Beverages';
  if (/(dairy|milk|cheese|yogurt|yoghurt|cream|whey)/.test(text)) return 'Dairy';
  if (/(poultry|chicken|turkey|duck|egg)/.test(text)) return 'Poultry';
  if (/(fish|seafood|salmon|tuna|shrimp|prawn|shellfish|cod)/.test(text)) return 'Seafood';
  if (/(meat|beef|pork|lamb|mutton|veal|sausage|bacon)/.test(text)) return 'Meat';
  if (/(fruit|apple|banana|berry|berries|orange|mango|grape|citrus)/.test(text)) return 'Fruits';
  if (/(vegetable|spinach|broccoli|carrot|onion|tomato|potato|salad|greens)/.test(text)) return 'Vegetables';
  if (/(legume|lentil|bean|chickpea|pea|dal|daal|soy)/.test(text)) return 'Legumes';
  if (/(nut|seed|almond|walnut|peanut|cashew|pistachio|chia|flax)/.test(text)) return 'Nuts and seeds';
  if (/(oil|fat|butter|ghee|margarine|lard|shortening)/.test(text)) return 'Oils and fats';
  if (/(cereal|bread|pasta|rice|grain|oat|wheat|flour|bakery|noodle|roti|chapati)/.test(text)) return 'Grains';
  if (/(snack|biscuit|cookie|chocolate|candy|sweet|chip|crisp|dessert|cake|pastry)/.test(text)) return 'Snacks';
  return 'Other';
}

function scoreNameMatch(name = '', query = '') {
  const n = String(name).toLowerCase().trim();
  const q = String(query).toLowerCase().trim();
  if (!q) return 0;
  if (n === q) return 100;

  const tokens = q.split(/\s+/).filter(Boolean);
  const words = n.split(/[\s,()/-]+/).filter(Boolean);

  if (n.startsWith(q)) return 85;
  if (words[0] === tokens[0]) return 75;
  if (tokens.every((t) => words.includes(t))) return 65;
  if (tokens.every((t) => n.includes(t))) return 50;
  if (tokens.some((t) => words.includes(t))) return 30;
  if (tokens.some((t) => n.includes(t))) return 15;
  return 0;
}

module.exports = {
  EXTERNAL_SOURCES,
  createTtlCache,
  mapFoodCategory,
  scoreNameMatch,
};
