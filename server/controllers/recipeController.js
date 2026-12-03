const Recipe = require('../models/Recipe');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { resolveAndCalculateIngredients, computeMealTotals } = require('../services/nutritionService');
const { validateIngredientsArray, requireFields } = require('../validators/schemas');

exports.getRecipes = asyncHandler(async (req, res) => {
  const recipes = await Recipe.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, recipes });
});

exports.getRecipeById = asyncHandler(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe) throw new AppError('Recipe not found.', 404, 'NOT_FOUND');
  if (String(recipe.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to view this recipe.', 403, 'FORBIDDEN');
  }
  res.json({ success: true, recipe });
});

exports.createRecipe = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name', 'ingredients']);
  validateIngredientsArray(req.body.ingredients);

  const servings = Number(req.body.servings) >= 0.25 ? Number(req.body.servings) : 1;
  const resolvedIngredients = await resolveAndCalculateIngredients(req.body.ingredients, req.user._id);
  const { totalNutrition, perServingNutrition } = computeMealTotals(resolvedIngredients, servings);

  const recipe = await Recipe.create({
    owner: req.user._id,
    name: String(req.body.name).trim(),
    description: String(req.body.description || '').trim(),
    servings,
    ingredients: resolvedIngredients,
    totalNutrition,
    perServingNutrition,
  });

  res.status(201).json({ success: true, recipe });
});

exports.updateRecipe = asyncHandler(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe) throw new AppError('Recipe not found.', 404, 'NOT_FOUND');
  if (String(recipe.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to edit this recipe.', 403, 'FORBIDDEN');
  }

  const ingredientsInput = req.body.ingredients || recipe.ingredients;
  validateIngredientsArray(ingredientsInput);

  const servings = Number(req.body.servings ?? recipe.servings) >= 0.25 ? Number(req.body.servings ?? recipe.servings) : 1;
  const resolvedIngredients = await resolveAndCalculateIngredients(ingredientsInput, req.user._id);
  const { totalNutrition, perServingNutrition } = computeMealTotals(resolvedIngredients, servings);

  if (req.body.name !== undefined) recipe.name = String(req.body.name).trim();
  if (req.body.description !== undefined) recipe.description = String(req.body.description).trim();
  recipe.servings = servings;
  recipe.ingredients = resolvedIngredients;
  recipe.totalNutrition = totalNutrition;
  recipe.perServingNutrition = perServingNutrition;

  await recipe.save();
  res.json({ success: true, recipe });
});

exports.deleteRecipe = asyncHandler(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe) throw new AppError('Recipe not found.', 404, 'NOT_FOUND');
  if (String(recipe.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to delete this recipe.', 403, 'FORBIDDEN');
  }
  await recipe.deleteOne();
  res.json({ success: true, message: 'Recipe deleted.' });
});

exports.duplicateRecipe = asyncHandler(async (req, res) => {
  const original = await Recipe.findById(req.params.id).lean();
  if (!original) throw new AppError('Recipe not found.', 404, 'NOT_FOUND');
  if (String(original.owner) !== String(req.user._id)) {
    throw new AppError('You do not have permission to duplicate this recipe.', 403, 'FORBIDDEN');
  }

  const copy = await Recipe.create({
    owner: req.user._id,
    name: `${original.name} (Copy)`,
    description: original.description,
    servings: original.servings,
    ingredients: original.ingredients.map(({ _id, ...rest }) => rest),
    totalNutrition: original.totalNutrition,
    perServingNutrition: original.perServingNutrition,
  });

  res.status(201).json({ success: true, recipe: copy });
});
