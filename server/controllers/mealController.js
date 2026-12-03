const Meal = require('../models/Meal');
const Recipe = require('../models/Recipe');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { resolveAndCalculateIngredients, computeMealTotals } = require('../services/nutritionService');
const { validateIngredientsArray, requireFields, isValidDateStr } = require('../validators/schemas');

exports.getMeals = asyncHandler(async (req, res) => {
  const { date, startDate, endDate } = req.query;
  const filter = { owner: req.user._id };

  if (isValidDateStr(date)) {
    filter.date = date;
  } else if (isValidDateStr(startDate) && isValidDateStr(endDate)) {
    filter.date = { $gte: startDate, $lte: endDate };
  }

  const meals = await Meal.find(filter).sort({ date: -1, createdAt: 1 }).lean();
  res.json({ success: true, meals });
});

exports.getMealById = asyncHandler(async (req, res) => {
  const meal = await Meal.findById(req.params.id);
  if (!meal) throw new AppError('Meal not found.', 404, 'NOT_FOUND');
  if (String(meal.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to view this meal.', 403, 'FORBIDDEN');
  }
  res.json({ success: true, meal });
});

exports.createMeal = asyncHandler(async (req, res) => {
  requireFields(req.body, ['mealName', 'date']);
  if (!isValidDateStr(req.body.date)) {
    throw new AppError('Date must be in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
  }

  let ingredientsInput = req.body.ingredients;
  let servings = Number(req.body.servings) >= 0.25 ? Number(req.body.servings) : 1;
  let servingsConsumed = req.body.servingsConsumed ? Number(req.body.servingsConsumed) : null;
  let recipeRef = req.body.recipeRef || null;

  // Support logging directly from a saved recipe ID
  if ((!ingredientsInput || ingredientsInput.length === 0) && recipeRef) {
    const recipe = await Recipe.findById(recipeRef);
    if (!recipe) throw new AppError('Referenced recipe not found.', 404, 'NOT_FOUND');
    if (String(recipe.owner) !== String(req.user._id)) {
      throw new AppError('You do not have permission to log this recipe.', 403, 'FORBIDDEN');
    }
    ingredientsInput = recipe.ingredients.map((i) => i.toObject());
    servings = recipe.servings;
    if (!servingsConsumed) servingsConsumed = 1;
  }

  validateIngredientsArray(ingredientsInput);
  const resolvedIngredients = await resolveAndCalculateIngredients(ingredientsInput, req.user._id);
  const totals = computeMealTotals(resolvedIngredients, servings, servingsConsumed);

  const meal = await Meal.create({
    owner: req.user._id,
    date: req.body.date,
    mealName: String(req.body.mealName).trim(),
    category: String(req.body.category || 'Lunch').trim() || 'Lunch',
    recipeRef,
    ingredients: resolvedIngredients,
    notes: String(req.body.notes || '').trim(),
    ...totals,
  });

  res.status(201).json({ success: true, meal });
});

exports.updateMeal = asyncHandler(async (req, res) => {
  const meal = await Meal.findById(req.params.id);
  if (!meal) throw new AppError('Meal not found.', 404, 'NOT_FOUND');
  if (String(meal.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this meal.', 403, 'FORBIDDEN');
  }

  if (req.body.date !== undefined) {
    if (!isValidDateStr(req.body.date)) {
      throw new AppError('Date must be in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }
    meal.date = req.body.date;
  }
  if (req.body.mealName !== undefined) meal.mealName = String(req.body.mealName).trim();
  if (req.body.category !== undefined) meal.category = String(req.body.category).trim() || 'Lunch';
  if (req.body.notes !== undefined) meal.notes = String(req.body.notes).trim();

  const ingredientsInput = req.body.ingredients || meal.ingredients;
  validateIngredientsArray(ingredientsInput);

  const servings = Number(req.body.servings ?? meal.servings) >= 0.25 ? Number(req.body.servings ?? meal.servings) : 1;
  const servingsConsumed =
    req.body.servingsConsumed !== undefined ? Number(req.body.servingsConsumed) : meal.servingsConsumed;

  const resolvedIngredients = await resolveAndCalculateIngredients(ingredientsInput, req.user._id);
  const totals = computeMealTotals(resolvedIngredients, servings, servingsConsumed);

  meal.ingredients = resolvedIngredients;
  meal.servings = totals.servings;
  meal.servingsConsumed = totals.servingsConsumed;
  meal.totalNutrition = totals.totalNutrition;
  meal.perServingNutrition = totals.perServingNutrition;
  meal.loggedNutrition = totals.loggedNutrition;

  await meal.save();
  res.json({ success: true, meal });
});

exports.deleteMeal = asyncHandler(async (req, res) => {
  const meal = await Meal.findById(req.params.id);
  if (!meal) throw new AppError('Meal not found.', 404, 'NOT_FOUND');
  if (String(meal.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this meal.', 403, 'FORBIDDEN');
  }
  await meal.deleteOne();
  res.json({ success: true, message: 'Meal deleted.' });
});

exports.duplicateMeal = asyncHandler(async (req, res) => {
  const original = await Meal.findById(req.params.id).lean();
  if (!original) throw new AppError('Meal not found.', 404, 'NOT_FOUND');
  if (String(original.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to duplicate this meal.', 403, 'FORBIDDEN');
  }

  const targetDate = isValidDateStr(req.body?.date) ? req.body.date : original.date;
  const targetCategory = req.body?.category ? String(req.body.category).trim() : original.category;

  const duplicate = await Meal.create({
    owner: req.user._id,
    date: targetDate,
    mealName: `${original.mealName} (Copy)`,
    category: targetCategory,
    recipeRef: original.recipeRef || null,
    servings: original.servings,
    servingsConsumed: original.servingsConsumed,
    ingredients: original.ingredients.map(({ _id, ...rest }) => rest),
    totalNutrition: original.totalNutrition,
    perServingNutrition: original.perServingNutrition,
    loggedNutrition: original.loggedNutrition,
    notes: original.notes,
  });

  res.status(201).json({ success: true, meal: duplicate });
});
