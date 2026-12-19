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

const VERIFIED_FOOD_POOL = [
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=400&q=75',
];

const KEYWORD_IMAGE_POOLS = [
  [/omelet|scrambled|egg/, [
    'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=400&q=75',
  ]],
  [/chicken|turkey|duck|poultry/, [
    'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=75',
  ]],
  [/beef|steak|lamb|mutton|veal|burger/, [
    'https://images.unsplash.com/photo-1588347818036-558601350947?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=75',
  ]],
  [/salmon|fish|tuna|shrimp|seafood|cod|tilapia/, [
    'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=75',
  ]],
  [/rice|biryani|curry|karahi|nihari|daal|masala/, [
    'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=75',
  ]],
  [/oat|cereal|granola|pasta|spaghetti|macaroni|noodle|bread|toast|bagel|bun|roti|chapati|paratha|naan/, [
    'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=75',
  ]],
  [/milk|yogurt|dahi|cheese|butter|cream|dairy/, [
    'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=400&q=75',
  ]],
  [/tomato|broccoli|spinach|lettuce|cabbage|vegetable|salad|greens|potato|carrot/, [
    'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1584270354949-c26b0d5b4a0c?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=400&q=75',
  ]],
  [/banana|apple|fruit|berry|orange|mango|grape|pear|peach/, [
    'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=400&q=75',
  ]],
  [/almond|walnut|peanut|cashew|nut|seed|oil|ghee/, [
    'https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=400&q=75',
    'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=75',
  ]],
];

function hashName(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveFoodImageUrl(food = {}) {
  if (food.imageUrl && String(food.imageUrl).trim()) return food.imageUrl;
  const name = String(food.name || '').toLowerCase();
  const idx = hashName(name);
  for (const [regex, pool] of KEYWORD_IMAGE_POOLS) {
    if (regex.test(name)) return pool[idx % pool.length];
  }
  return VERIFIED_FOOD_POOL[idx % VERIFIED_FOOD_POOL.length];
}

module.exports = {
  EXTERNAL_SOURCES,
  createTtlCache,
  mapFoodCategory,
  scoreNameMatch,
  resolveFoodImageUrl,
};
