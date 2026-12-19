const Food = require('../models/Food');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { FOOD_CATEGORIES } = require('../config/constants');
const { normalizeNutrition } = require('../utils/nutritionCalculator');
const { validateFoodInput } = require('../validators/schemas');
const { searchCombinedFoods, cacheExternalFood } = require('../services/foodService');
const { getOpenFoodFactsByCode } = require('../services/foodProviders/openFoodFactsProvider');

exports.getFoods = asyncHandler(async (req, res) => {
  const { category, mineOnly, search, limit = 100 } = req.query;
  const filter = {};

  if (mineOnly === 'true') {
    filter.owner = req.user._id;
    filter.source = 'custom';
  } else {
    filter.$or = [{ isPublic: true }, { owner: req.user._id }];
  }

  if (category && category !== 'All') {
    filter.category = category;
  }

  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$and = [{ $or: [{ name: regex }, { brand: regex }, { category: regex }] }];
  }

  const foods = await Food.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 100, 250))
    .lean();

  res.json({ success: true, foods });
});

exports.searchFoods = asyncHandler(async (req, res) => {
  const { q = '', category = 'All', source = 'all', includeExternal = 'true' } = req.query;
  const result = await searchCombinedFoods({
    query: q,
    category,
    source,
    userId: req.user._id,
    includeExternal: includeExternal !== 'false',
  });

  res.json({
    success: true,
    foods: result.combined,
    localCount: result.localFoods.length,
    externalCount: result.externalFoods.length,
    externalStatus: result.externalStatus,
  });
});

exports.getCategories = asyncHandler(async (req, res) => {
  const dbCategories = await Category.find().sort({ name: 1 }).lean();
  const names = dbCategories.length > 0 ? dbCategories.map((c) => c.name) : FOOD_CATEGORIES;
  res.json({ success: true, categories: names, records: dbCategories });
});

exports.getFoodById = asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) {
    throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  }
  if (!food.isPublic && String(food.owner) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('You do not have access to this private ingredient.', 403, 'FORBIDDEN');
  }
  res.json({ success: true, food });
});

exports.createFood = asyncHandler(async (req, res) => {
  const data = validateFoodInput(req.body);
  const food = await Food.create({
    ...data,
    nutritionPerBase: normalizeNutrition(data.nutritionPerBase),
    source: 'custom',
    owner: req.user._id,
    isPublic: false,
    isDemoData: false,
  });

  res.status(201).json({ success: true, food });
});

exports.cacheExternal = asyncHandler(async (req, res) => {
  const food = await cacheExternalFood(req.body);
  if (!food) {
    throw new AppError('Valid external food payload is required.', 400, 'VALIDATION_ERROR');
  }
  res.json({ success: true, food });
});

exports.updateFood = asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) {
    throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  }

  const isOwner = food.owner && String(food.owner) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You can only edit your own custom ingredients.', 403, 'FORBIDDEN');
  }

  const data = validateFoodInput({ ...food.toObject(), ...req.body });
  food.name = data.name;
  food.brand = data.brand;
  food.category = data.category;
  food.description = data.description;
  food.imageUrl = data.imageUrl;
  food.baseQuantity = data.baseQuantity;
  food.baseUnit = data.baseUnit;
  food.nutritionPerBase = normalizeNutrition(data.nutritionPerBase);
  food.densityGPerMl = data.densityGPerMl;
  food.servingSizeGrams = data.servingSizeGrams;
  food.servings = data.servings;

  await food.save();
  res.json({ success: true, food });
});

exports.deleteFood = asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) {
    throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  }

  const isOwner = food.owner && String(food.owner) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You can only delete your own custom ingredients.', 403, 'FORBIDDEN');
  }

  await food.deleteOne();
  res.json({ success: true, message: 'Ingredient deleted.' });
});

exports.lookupBarcode = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').replace(/[^0-9A-Za-z_-]/g, '').trim();
  if (!code || code.length < 4) {
    throw new AppError('Valid barcode is required.', 400, 'VALIDATION_ERROR');
  }

  // 1. Check NutriTrack local MongoDB first
  const localFood = await Food.findOne({
    externalId: code,
    $or: [{ isPublic: true }, { owner: req.user._id }],
  }).lean();

  if (localFood) {
    return res.json({ success: true, found: true, source: 'local', food: localFood });
  }

  // 2. Fallback to Open Food Facts live lookup
  const offFood = await getOpenFoodFactsByCode(code);
  if (!offFood) {
    return res.json({ success: true, found: false, barcode: code, food: null });
  }

  res.json({ success: true, found: true, source: 'openfoodfacts', food: offFood });
});
