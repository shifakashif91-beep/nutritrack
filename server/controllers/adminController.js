const User = require('../models/User');
const Food = require('../models/Food');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeNutrition } = require('../utils/nutritionCalculator');
const { validateFoodInput } = require('../validators/schemas');

exports.getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
  res.json({ success: true, users });
});

exports.getAllFoods = asyncHandler(async (req, res) => {
  const { search = '', category = 'All' } = req.query;
  const filter = {};
  if (category && category !== 'All') filter.category = category;
  if (search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { brand: regex }, { category: regex }];
  }
  const foods = await Food.find(filter).sort({ createdAt: -1 }).limit(300).lean();
  res.json({ success: true, foods });
});

exports.createAdminFood = asyncHandler(async (req, res) => {
  const data = validateFoodInput(req.body);
  const food = await Food.create({
    ...data,
    nutritionPerBase: normalizeNutrition(data.nutritionPerBase),
    source: 'admin',
    owner: null,
    isPublic: true,
    isDemoData: Boolean(req.body.isDemoData),
  });
  res.status(201).json({ success: true, food });
});

exports.updateAdminFood = asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) throw new AppError('Food record not found.', 404, 'NOT_FOUND');

  const data = validateFoodInput({ ...food.toObject(), ...req.body });
  Object.assign(food, {
    ...data,
    nutritionPerBase: normalizeNutrition(data.nutritionPerBase),
    isPublic: req.body.isPublic !== undefined ? Boolean(req.body.isPublic) : food.isPublic,
  });

  await food.save();
  res.json({ success: true, food });
});

exports.deleteAdminFood = asyncHandler(async (req, res) => {
  const food = await Food.findById(req.params.id);
  if (!food) throw new AppError('Food record not found.', 404, 'NOT_FOUND');
  await food.deleteOne();
  res.json({ success: true, message: 'Food record deleted by admin.' });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw new AppError('Category name is required.', 400, 'VALIDATION_ERROR');
  const category = await Category.create({
    name,
    description: String(req.body.description || '').trim(),
    isDefault: false,
  });
  res.status(201).json({ success: true, category });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError('Category not found.', 404, 'NOT_FOUND');
  await category.deleteOne();
  res.json({ success: true, message: 'Category deleted.' });
});
