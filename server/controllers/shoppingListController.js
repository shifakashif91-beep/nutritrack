const ShoppingList = require('../models/ShoppingList');
const Recipe = require('../models/Recipe');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { requireFields } = require('../validators/schemas');

const normalizeForMerge = (qty, unit) => {
  const q = Number(qty) || 0;
  if (unit === 'kg') return { quantity: q * 1000, unit: 'g' };
  if (unit === 'mg') return { quantity: q * 0.001, unit: 'g' };
  if (unit === 'l') return { quantity: q * 1000, unit: 'ml' };
  return { quantity: q, unit };
};

const formatMergedQty = (qty, unit) => {
  if (unit === 'g' && qty >= 1000) return { quantity: Math.round((qty / 1000) * 100) / 100, unit: 'kg' };
  if (unit === 'ml' && qty >= 1000) return { quantity: Math.round((qty / 1000) * 100) / 100, unit: 'l' };
  return { quantity: Math.round(qty * 100) / 100, unit };
};

exports.getShoppingLists = asyncHandler(async (req, res) => {
  const lists = await ShoppingList.find({ owner: req.user._id }).sort({ updatedAt: -1 }).lean();
  res.json({ success: true, lists });
});

exports.createShoppingList = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name']);
  const list = await ShoppingList.create({
    owner: req.user._id,
    name: String(req.body.name).trim(),
    items: Array.isArray(req.body.items) ? req.body.items : [],
  });
  res.status(201).json({ success: true, list });
});

exports.generateFromRecipes = asyncHandler(async (req, res) => {
  const { recipeIds, name } = req.body;
  if (!Array.isArray(recipeIds) || recipeIds.length === 0) {
    throw new AppError('Select at least one recipe to generate a shopping list.', 400, 'VALIDATION_ERROR');
  }

  const recipes = await Recipe.find({ _id: { $in: recipeIds }, owner: req.user._id }).lean();
  if (recipes.length === 0) {
    throw new AppError('No matching recipes found.', 404, 'NOT_FOUND');
  }

  const mergedMap = new Map();
  for (const recipe of recipes) {
    for (const ing of recipe.ingredients || []) {
      const normalized = normalizeForMerge(ing.quantity, ing.unit);
      const key = `${ing.foodName.toLowerCase()}::${normalized.unit}`;
      if (mergedMap.has(key)) {
        const entry = mergedMap.get(key);
        entry.quantity += normalized.quantity;
      } else {
        mergedMap.set(key, {
          name: ing.foodName,
          foodId: ing.foodId || null,
          quantity: normalized.quantity,
          unit: normalized.unit,
          category: 'Ingredients',
          purchased: false,
          notes: '',
        });
      }
    }
  }

  const items = Array.from(mergedMap.values()).map((item) => {
    const formatted = formatMergedQty(item.quantity, item.unit);
    return { ...item, quantity: formatted.quantity, unit: formatted.unit };
  });

  const listName = name?.trim() || `Shopping List (${recipes.map((r) => r.name).slice(0, 2).join(', ')})`;
  const list = await ShoppingList.create({
    owner: req.user._id,
    name: listName,
    items,
  });

  res.status(201).json({ success: true, list });
});

exports.updateShoppingList = asyncHandler(async (req, res) => {
  const list = await ShoppingList.findById(req.params.id);
  if (!list) throw new AppError('Shopping list not found.', 404, 'NOT_FOUND');
  if (String(list.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this list.', 403, 'FORBIDDEN');
  }

  if (req.body.name !== undefined) list.name = String(req.body.name).trim();
  if (Array.isArray(req.body.items)) list.items = req.body.items;

  await list.save();
  res.json({ success: true, list });
});

exports.deleteShoppingList = asyncHandler(async (req, res) => {
  const list = await ShoppingList.findById(req.params.id);
  if (!list) throw new AppError('Shopping list not found.', 404, 'NOT_FOUND');
  if (String(list.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this list.', 403, 'FORBIDDEN');
  }

  await list.deleteOne();
  res.json({ success: true, message: 'Shopping list deleted.' });
});
