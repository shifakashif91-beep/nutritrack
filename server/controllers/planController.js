const MealPlan = require('../models/MealPlan');
const Meal = require('../models/Meal');
const Recipe = require('../models/Recipe');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { resolveAndCalculateIngredients, computeMealTotals } = require('../services/nutritionService');
const { validateIngredientsArray, isValidDateStr, requireFields } = require('../validators/schemas');

exports.getPlans = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const filter = { owner: req.user._id };

  if (isValidDateStr(startDate) && isValidDateStr(endDate)) {
    filter.date = { $gte: startDate, $lte: endDate };
  }

  const plans = await MealPlan.find(filter).sort({ date: 1 }).lean();
  res.json({ success: true, plans });
});

exports.createOrAddPlan = asyncHandler(async (req, res) => {
  requireFields(req.body, ['date', 'mealName']);
  if (!isValidDateStr(req.body.date)) {
    throw new AppError('Date must be in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
  }

  let ingredientsInput = req.body.ingredients;
  let servings = Number(req.body.servings) >= 0.25 ? Number(req.body.servings) : 1;
  let servingsConsumed = req.body.servingsConsumed ? Number(req.body.servingsConsumed) : 1;
  const recipeRef = req.body.recipeRef || null;

  if ((!ingredientsInput || ingredientsInput.length === 0) && recipeRef) {
    const recipe = await Recipe.findById(recipeRef);
    if (!recipe) throw new AppError('Referenced recipe not found.', 404, 'NOT_FOUND');
    if (String(recipe.owner) !== String(req.user._id)) {
      throw new AppError('You do not have permission to use this recipe.', 403, 'FORBIDDEN');
    }
    ingredientsInput = recipe.ingredients.map((i) => i.toObject());
    servings = recipe.servings;
  }

  validateIngredientsArray(ingredientsInput);
  const resolvedIngredients = await resolveAndCalculateIngredients(ingredientsInput, req.user._id);
  const totals = computeMealTotals(resolvedIngredients, servings, servingsConsumed);

  let plan = await MealPlan.findOne({ owner: req.user._id, date: req.body.date });
  if (!plan) {
    plan = new MealPlan({ owner: req.user._id, date: req.body.date, plannedMeals: [] });
  }

  plan.plannedMeals.push({
    mealName: String(req.body.mealName).trim(),
    category: String(req.body.category || 'Lunch').trim() || 'Lunch',
    recipeRef,
    ingredients: resolvedIngredients,
    notes: String(req.body.notes || '').trim(),
    ...totals,
  });

  await plan.save();
  res.status(201).json({ success: true, plan });
});

exports.updatePlan = asyncHandler(async (req, res) => {
  const plan = await MealPlan.findById(req.params.id);
  if (!plan) throw new AppError('Meal plan not found.', 404, 'NOT_FOUND');
  if (String(plan.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this meal plan.', 403, 'FORBIDDEN');
  }

  const { plannedMealId, mealName, category, servings, servingsConsumed, ingredients, notes } = req.body;
  const item = plan.plannedMeals.id(plannedMealId);
  if (!item) throw new AppError('Planned meal entry not found.', 404, 'NOT_FOUND');

  if (mealName !== undefined) item.mealName = String(mealName).trim();
  if (category !== undefined) item.category = String(category).trim() || 'Lunch';
  if (notes !== undefined) item.notes = String(notes).trim();

  if (ingredients || servings !== undefined || servingsConsumed !== undefined) {
    const ingInput = ingredients || item.ingredients;
    validateIngredientsArray(ingInput);
    const resolved = await resolveAndCalculateIngredients(ingInput, req.user._id);
    const totals = computeMealTotals(
      resolved,
      servings ?? item.servings,
      servingsConsumed ?? item.servingsConsumed
    );
    item.ingredients = resolved;
    item.servings = totals.servings;
    item.servingsConsumed = totals.servingsConsumed;
    item.totalNutrition = totals.totalNutrition;
    item.perServingNutrition = totals.perServingNutrition;
    item.loggedNutrition = totals.loggedNutrition;
  }

  await plan.save();
  res.json({ success: true, plan });
});

exports.deletePlan = asyncHandler(async (req, res) => {
  const plan = await MealPlan.findById(req.params.id);
  if (!plan) throw new AppError('Meal plan not found.', 404, 'NOT_FOUND');
  if (String(plan.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this meal plan.', 403, 'FORBIDDEN');
  }

  const { itemId } = req.query;
  if (itemId) {
    plan.plannedMeals.pull({ _id: itemId });
    if (plan.plannedMeals.length === 0) {
      await plan.deleteOne();
      return res.json({ success: true, deletedPlan: true, message: 'Planned meal removed.' });
    }
    await plan.save();
    return res.json({ success: true, plan });
  }

  await plan.deleteOne();
  res.json({ success: true, message: 'Meal plan deleted.' });
});

exports.movePlanToDailyLog = asyncHandler(async (req, res) => {
  const plan = await MealPlan.findById(req.params.id);
  if (!plan) throw new AppError('Meal plan not found.', 404, 'NOT_FOUND');
  if (String(plan.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to log this meal plan.', 403, 'FORBIDDEN');
  }

  const item = plan.plannedMeals.id(req.params.itemId);
  if (!item) throw new AppError('Planned meal entry not found.', 404, 'NOT_FOUND');
  if (item.isLoggedToDay && item.loggedMealId) {
    throw new AppError('This planned meal has already been moved to your daily log.', 409, 'ALREADY_LOGGED');
  }

  const targetDate = isValidDateStr(req.body?.date) ? req.body.date : plan.date;

  const meal = await Meal.create({
    owner: req.user._id,
    date: targetDate,
    mealName: item.mealName,
    category: item.category,
    recipeRef: item.recipeRef || null,
    servings: item.servings,
    servingsConsumed: item.servingsConsumed,
    ingredients: item.ingredients.map((i) => {
      const obj = i.toObject();
      delete obj._id;
      return obj;
    }),
    totalNutrition: item.totalNutrition,
    perServingNutrition: item.perServingNutrition,
    loggedNutrition: item.loggedNutrition,
    notes: item.notes,
  });

  item.isLoggedToDay = true;
  item.loggedMealId = meal._id;
  await plan.save();

  res.status(201).json({ success: true, meal, plan });
});
