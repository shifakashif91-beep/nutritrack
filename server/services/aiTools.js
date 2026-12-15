const Meal = require('../models/Meal');
const Recipe = require('../models/Recipe');
const Food = require('../models/Food');
const ShoppingList = require('../models/ShoppingList');
const WaterLog = require('../models/WaterLog');
const AppError = require('../utils/AppError');
const { searchCombinedFoods } = require('./foodService');
const { resolveAndCalculateIngredients, computeMealTotals } = require('./nutritionService');
const {
  sumNutritions,
  normalizeNutritionRange,
  checkRangeUncertainty,
  sumNutritionRanges,
} = require('../utils/nutritionCalculator');
const { validateIngredientsArray, isValidDateStr } = require('../validators/schemas');

const ALLOWED_ACTION_TYPES = [
  'log_meal',
  'log_estimated_meal',
  'save_estimated_food',
  'add_shopping_items',
  'log_water',
];

const GEMINI_TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: 'get_daily_nutrition',
        description: 'Read the authenticated user daily nutrition totals, goals, and logged meals for a date.',
        parameters: {
          type: 'OBJECT',
          properties: {
            date: { type: 'STRING', description: 'Date in YYYY-MM-DD format. Defaults to today.' },
          },
        },
      },
      {
        name: 'search_foods',
        description: 'Search the user saved custom foods and NutriTrack food database.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Food search query, e.g. chicken, banana, oats.' },
          },
          required: ['query'],
        },
      },
      {
        name: 'list_recipes',
        description: 'List the authenticated user saved recipes.',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'get_shopping_lists',
        description: 'List the authenticated user shopping lists and items.',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'prepare_log_meal',
        description:
          'Prepare a meal log for user confirmation. Does NOT save immediately. Use either recipeId OR ingredients.',
        parameters: {
          type: 'OBJECT',
          properties: {
            mealName: { type: 'STRING', description: 'Name of the meal.' },
            date: { type: 'STRING', description: 'Date in YYYY-MM-DD format.' },
            category: { type: 'STRING', description: 'Breakfast, Lunch, Dinner, or Snacks.' },
            recipeId: { type: 'STRING', description: 'Optional saved recipe ID to log.' },
            servingsConsumed: { type: 'NUMBER', description: 'Number of servings eaten (default 1).' },
            ingredients: {
              type: 'ARRAY',
              description: 'Optional list of ingredients if not logging from recipeId.',
              items: {
                type: 'OBJECT',
                properties: {
                  foodId: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING' },
                },
                required: ['foodId', 'quantity', 'unit'],
              },
            },
          },
          required: ['mealName'],
        },
      },
      {
        name: 'prepare_add_shopping_items',
        description: 'Prepare adding items to a user shopping list for confirmation. Does NOT save immediately.',
        parameters: {
          type: 'OBJECT',
          properties: {
            listId: { type: 'STRING', description: 'Optional existing shopping list ID.' },
            listName: { type: 'STRING', description: 'Optional list name if creating or matching a list.' },
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING' },
                  category: { type: 'STRING' },
                },
                required: ['name'],
              },
            },
          },
          required: ['items'],
        },
      },
      {
        name: 'prepare_log_water',
        description: 'Prepare logging water intake (ml) for user confirmation. Does NOT save immediately.',
        parameters: {
          type: 'OBJECT',
          properties: {
            date: { type: 'STRING', description: 'Date in YYYY-MM-DD format.' },
            amountMl: { type: 'NUMBER', description: 'Water amount in ml (e.g. 250, 500).' },
          },
          required: ['amountMl'],
        },
      },
      {
        name: 'prepare_log_estimated_meal',
        description:
          'Prepare logging an AI-estimated food/meal (missing from database) with low/high nutrient ranges for user confirmation. Does NOT save immediately.',
        parameters: {
          type: 'OBJECT',
          properties: {
            mealName: { type: 'STRING' },
            portionDescription: { type: 'STRING', description: 'e.g. 2 medium rotis + 1 cup chicken palak salan' },
            date: { type: 'STRING' },
            category: { type: 'STRING' },
            uncertaintyNote: { type: 'STRING' },
            low: { type: 'OBJECT', description: 'Low estimate for calories, protein, carbs, fat, saturatedFat, fibre, totalSugar, addedSugar, sodium, cholesterol' },
            high: { type: 'OBJECT', description: 'High estimate for the same 10 nutrients' },
          },
          required: ['mealName', 'low', 'high'],
        },
      },
      {
        name: 'prepare_save_estimated_food',
        description:
          'Prepare saving an estimated food as a private personal ingredient in My Ingredients for future reuse. Only call when user explicitly asks to save it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' },
            category: { type: 'STRING' },
            baseQuantity: { type: 'NUMBER' },
            baseUnit: { type: 'STRING', description: 'g, ml, or serving' },
            uncertaintyNote: { type: 'STRING' },
            low: { type: 'OBJECT' },
            high: { type: 'OBJECT' },
          },
          required: ['name', 'low', 'high'],
        },
      },
    ],
  },
];

async function executeReadTool(name, args = {}, user, defaultDate) {
  const targetDate = isValidDateStr(args.date) ? args.date : defaultDate;

  if (name === 'get_daily_nutrition') {
    const meals = await Meal.find({ owner: user._id, date: targetDate }).sort({ createdAt: 1 }).lean();
    const totals = sumNutritions(meals.map((m) => m.loggedNutrition || m.totalNutrition));
    const water = await WaterLog.findOne({ owner: user._id, date: targetDate }).lean();
    return {
      date: targetDate,
      goals: user.nutritionGoals || {},
      totals,
      waterMl: water?.totalAmountMl ?? 0,
      meals: meals.map((m) => ({
        id: String(m._id),
        mealName: m.mealName,
        category: m.category,
        calories: (m.loggedNutrition || m.totalNutrition)?.calories ?? 0,
      })),
    };
  }

  if (name === 'search_foods') {
    const q = String(args.query || '').trim();
    if (!q) return { foods: [] };
    const res = await searchCombinedFoods({
      query: q,
      source: 'all',
      userId: user._id,
      includeExternal: false,
      limit: 10,
    });
    return {
      foods: res.combined.map((f) => ({
        foodId: String(f._id),
        name: f.name,
        source: f.source,
        baseQuantity: f.baseQuantity,
        baseUnit: f.baseUnit,
        calories: f.nutritionPerBase?.calories ?? 0,
        protein: f.nutritionPerBase?.protein ?? 0,
      })),
    };
  }

  if (name === 'list_recipes') {
    const recipes = await Recipe.find({ owner: user._id }).sort({ updatedAt: -1 }).limit(20).lean();
    return {
      recipes: recipes.map((r) => ({
        recipeId: String(r._id),
        name: r.name,
        servings: r.servings,
        caloriesPerServing: r.perServingNutrition?.calories ?? 0,
      })),
    };
  }

  if (name === 'get_shopping_lists') {
    const lists = await ShoppingList.find({ owner: user._id }).sort({ updatedAt: -1 }).limit(10).lean();
    return {
      lists: lists.map((l) => ({
        listId: String(l._id),
        name: l.name,
        itemCount: l.items?.length || 0,
        items: (l.items || []).slice(0, 20).map((i) => `${i.name} (${i.quantity} ${i.unit})`),
      })),
    };
  }

  return { error: `Unsupported read tool: ${name}` };
}

async function prepareWriteAction(name, args = {}, user, defaultDate) {
  if (name === 'prepare_log_meal') {
    const date = isValidDateStr(args.date) ? args.date : defaultDate;
    const category = String(args.category || 'Lunch').trim() || 'Lunch';
    const servingsConsumed = Number(args.servingsConsumed) > 0 ? Number(args.servingsConsumed) : 1;
    let mealName = String(args.mealName || '').trim();
    let ingredientsInput = Array.isArray(args.ingredients) ? args.ingredients : null;
    let recipeRef = args.recipeId || null;
    let servings = 1;

    if (recipeRef) {
      const recipe = await Recipe.findById(recipeRef);
      if (!recipe) {
        return { ok: false, error: 'Referenced recipe was not found.' };
      }
      if (String(recipe.owner) !== String(user._id)) {
        return { ok: false, error: 'You do not have permission to log this recipe.' };
      }
      if (!mealName) mealName = recipe.name;
      ingredientsInput = recipe.ingredients.map((i) => i.toObject());
      servings = recipe.servings;
    }

    if (!mealName) {
      return { ok: false, error: 'Meal name is required.' };
    }
    if (!ingredientsInput || ingredientsInput.length === 0) {
      return { ok: false, error: 'Please specify a saved recipe or at least one valid food ingredient.' };
    }

    try {
      validateIngredientsArray(ingredientsInput);
      const resolved = await resolveAndCalculateIngredients(ingredientsInput, user._id);
      const totals = computeMealTotals(resolved, servings, servingsConsumed);
      const summary = `Add "${mealName}" (${category}, ${totals.loggedNutrition.calories} kcal) to ${date}'s food log?`;

      return {
        ok: true,
        pendingAction: {
          actionType: 'log_meal',
          summary,
          payload: {
            mealName,
            date,
            category,
            recipeRef: recipeRef ? String(recipeRef) : null,
            servings,
            servingsConsumed,
            ingredients: ingredientsInput.map((i) => ({
              foodId: i.foodId ? String(i.foodId) : null,
              foodName: i.foodName,
              quantity: Number(i.quantity),
              unit: i.unit,
            })),
          },
        },
      };
    } catch (err) {
      return { ok: false, error: err.message || 'Unable to prepare meal log.' };
    }
  }

  if (name === 'prepare_add_shopping_items') {
    const rawItems = Array.isArray(args.items) ? args.items : [];
    const items = rawItems
      .map((i) => ({
        name: String(i?.name || '').trim(),
        quantity: Number(i?.quantity) > 0 ? Number(i.quantity) : 1,
        unit: String(i?.unit || 'piece').trim() || 'piece',
        category: String(i?.category || 'Ingredients').trim() || 'Ingredients',
      }))
      .filter((i) => i.name.length > 0);

    if (items.length === 0) {
      return { ok: false, error: 'At least one valid shopping item name is required.' };
    }

    let listId = args.listId || null;
    let targetListName = String(args.listName || '').trim();
    if (listId) {
      const list = await ShoppingList.findById(listId).lean();
      if (!list) return { ok: false, error: 'Shopping list not found.' };
      if (String(list.owner) !== String(user._id)) {
        return { ok: false, error: 'You do not have permission to edit this shopping list.' };
      }
      targetListName = list.name;
    } else if (!targetListName) {
      targetListName = 'NutriAI Shopping List';
    }

    const previewNames = items.slice(0, 3).map((i) => i.name).join(', ');
    const more = items.length > 3 ? ` +${items.length - 3} more` : '';
    const summary = `Add ${items.length} item(s) (${previewNames}${more}) to "${targetListName}"?`;

    return {
      ok: true,
      pendingAction: {
        actionType: 'add_shopping_items',
        summary,
        payload: {
          listId: listId ? String(listId) : null,
          listName: targetListName,
          items,
        },
      },
    };
  }

  if (name === 'prepare_log_water') {
    const date = isValidDateStr(args.date) ? args.date : defaultDate;
    const amountMl = Number(args.amountMl);
    if (!Number.isFinite(amountMl) || amountMl <= 0 || amountMl > 10000) {
      return { ok: false, error: 'Water amount must be between 1 and 10000 ml.' };
    }

    return {
      ok: true,
      pendingAction: {
        actionType: 'log_water',
        summary: `Log ${amountMl} ml of water for ${date}?`,
        payload: { date, amountMl },
      },
    };
  }

  if (name === 'prepare_log_estimated_meal') {
    const date = isValidDateStr(args.date) ? args.date : defaultDate;
    const mealName = String(args.mealName || '').trim();
    const category = String(args.category || 'Lunch').trim() || 'Lunch';
    const portionDescription = String(args.portionDescription || '1 serving').trim();
    const uncertaintyNote = String(args.uncertaintyNote || '').trim();

    if (!mealName) {
      return { ok: false, error: 'Meal name is required.' };
    }
    if (!args.low || !args.high || typeof args.low !== 'object' || typeof args.high !== 'object') {
      return { ok: false, error: 'Both low and high nutrient range estimates are required.' };
    }

    const { low, high } = normalizeNutritionRange(args.low, args.high);
    const { isTooWide, wideNutrients } = checkRangeUncertainty(low, high);
    const isUncertain = Boolean(isTooWide || uncertaintyNote);

    const existingMeals = await Meal.find({ owner: user._id, date }).lean();
    const projectedDaily = sumNutritionRanges([
      ...existingMeals,
      { isEstimated: true, isUncertain, nutritionRange: { low, high } },
    ]);

    const summary = `Add estimated "${mealName}" (${portionDescription}, ${low.calories}–${high.calories} kcal) to ${date}'s food log?`;

    return {
      ok: true,
      pendingAction: {
        actionType: 'log_estimated_meal',
        summary,
        payload: {
          mealName,
          portionDescription,
          date,
          category,
          low,
          high,
          isUncertain,
          wideNutrients,
          uncertaintyNote,
          projectedDailyCalories: `${projectedDaily.low.calories}–${projectedDaily.high.calories} kcal`,
        },
      },
    };
  }

  if (name === 'prepare_save_estimated_food') {
    const foodName = String(args.name || '').trim();
    if (!foodName) {
      return { ok: false, error: 'Food name is required.' };
    }
    if (!args.low || !args.high || typeof args.low !== 'object' || typeof args.high !== 'object') {
      return { ok: false, error: 'Both low and high nutrient range estimates are required.' };
    }
    const baseUnit = ['g', 'ml', 'serving'].includes(args.baseUnit) ? args.baseUnit : 'serving';
    const baseQuantity = Number(args.baseQuantity) > 0 ? Number(args.baseQuantity) : 1;
    const { low, high } = normalizeNutritionRange(args.low, args.high);
    const { isTooWide } = checkRangeUncertainty(low, high);
    const uncertaintyNote = String(args.uncertaintyNote || '').trim();

    return {
      ok: true,
      pendingAction: {
        actionType: 'save_estimated_food',
        summary: `Save "${foodName}" (${low.calories}–${high.calories} kcal per ${baseQuantity} ${baseUnit}) to your personal My Ingredients?`,
        payload: {
          name: foodName,
          category: String(args.category || 'Other').trim() || 'Other',
          baseQuantity,
          baseUnit,
          low,
          high,
          isUncertain: Boolean(isTooWide || uncertaintyNote),
          uncertaintyNote,
        },
      },
    };
  }

  return { ok: false, error: `Unsupported action: ${name}` };
}

async function executeConfirmedAction(pendingAction, user) {
  if (!pendingAction || !ALLOWED_ACTION_TYPES.includes(pendingAction.actionType)) {
    throw new AppError('Unsupported or invalid pending action.', 400, 'INVALID_ACTION');
  }

  const { actionType, payload = {} } = pendingAction;

  if (actionType === 'log_meal') {
    if (!isValidDateStr(payload.date)) {
      throw new AppError('Invalid meal date.', 400, 'VALIDATION_ERROR');
    }
    const mealName = String(payload.mealName || '').trim();
    if (!mealName) {
      throw new AppError('Meal name is required.', 400, 'VALIDATION_ERROR');
    }

    let ingredientsInput = payload.ingredients;
    let servings = Number(payload.servings) >= 0.25 ? Number(payload.servings) : 1;
    let servingsConsumed = Number(payload.servingsConsumed) > 0 ? Number(payload.servingsConsumed) : 1;
    const recipeRef = payload.recipeRef || null;

    if (recipeRef) {
      const recipe = await Recipe.findById(recipeRef);
      if (!recipe) throw new AppError('Referenced recipe not found.', 404, 'NOT_FOUND');
      if (String(recipe.owner) !== String(user._id)) {
        throw new AppError('You do not have permission to log this recipe.', 403, 'FORBIDDEN');
      }
      ingredientsInput = recipe.ingredients.map((i) => i.toObject());
      servings = recipe.servings;
    }

    const category = String(payload.category || 'Lunch').trim() || 'Lunch';
    const existingDuplicate = await Meal.findOne({
      owner: user._id,
      date: payload.date,
      category,
      mealName: { $regex: new RegExp(`^${mealName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean();
    if (existingDuplicate) {
      throw new AppError(
        `"${mealName}" (${category}) is already logged for ${payload.date}.`,
        409,
        'DUPLICATE_MEAL'
      );
    }

    validateIngredientsArray(ingredientsInput);
    const resolvedIngredients = await resolveAndCalculateIngredients(ingredientsInput, user._id);
    const totals = computeMealTotals(resolvedIngredients, servings, servingsConsumed);

    const meal = await Meal.create({
      owner: user._id,
      date: payload.date,
      mealName,
      category: String(payload.category || 'Lunch').trim() || 'Lunch',
      recipeRef,
      ingredients: resolvedIngredients,
      notes: 'Logged via NutriAI',
      ...totals,
    });

    return {
      actionType,
      message: `Logged "${meal.mealName}" (${meal.loggedNutrition.calories} kcal) to ${meal.date}.`,
      mealId: String(meal._id),
    };
  }

  if (actionType === 'add_shopping_items') {
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      throw new AppError('Shopping list items cannot be empty.', 400, 'VALIDATION_ERROR');
    }

    let list = null;
    if (payload.listId) {
      list = await ShoppingList.findById(payload.listId);
      if (!list) throw new AppError('Shopping list not found.', 404, 'NOT_FOUND');
      if (String(list.owner) !== String(user._id)) {
        throw new AppError('You do not have permission to edit this shopping list.', 403, 'FORBIDDEN');
      }
    } else {
      const listName = String(payload.listName || 'NutriAI Shopping List').trim();
      list = await ShoppingList.findOne({ owner: user._id, name: listName });
      if (!list) {
        list = await ShoppingList.create({ owner: user._id, name: listName, items: [] });
      }
    }

    for (const item of items) {
      list.items.push({
        name: String(item.name).trim(),
        quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
        unit: String(item.unit || 'piece').trim(),
        category: String(item.category || 'Ingredients').trim(),
        purchased: false,
      });
    }
    await list.save();

    return {
      actionType,
      message: `Added ${items.length} item(s) to "${list.name}".`,
      listId: String(list._id),
    };
  }

  if (actionType === 'log_water') {
    if (!isValidDateStr(payload.date)) {
      throw new AppError('Invalid water log date.', 400, 'VALIDATION_ERROR');
    }
    const amountMl = Number(payload.amountMl);
    if (!Number.isFinite(amountMl) || amountMl <= 0 || amountMl > 10000) {
      throw new AppError('Water amount must be between 1 and 10000 ml.', 400, 'VALIDATION_ERROR');
    }

    let log = await WaterLog.findOne({ owner: user._id, date: payload.date });
    if (!log) {
      log = await WaterLog.create({
        owner: user._id,
        date: payload.date,
        targetMl: user.nutritionGoals?.waterMl || 2500,
        entries: [{ amountMl }],
        totalAmountMl: amountMl,
      });
    } else {
      log.entries.push({ amountMl });
      log.totalAmountMl = log.entries.reduce((sum, e) => sum + (Number(e.amountMl) || 0), 0);
      await log.save();
    }

    return {
      actionType,
      message: `Logged ${amountMl} ml of water for ${payload.date} (total: ${log.totalAmountMl} ml).`,
      totalAmountMl: log.totalAmountMl,
    };
  }

  if (actionType === 'log_estimated_meal') {
    if (!isValidDateStr(payload.date)) {
      throw new AppError('Invalid meal date.', 400, 'VALIDATION_ERROR');
    }
    const mealName = String(payload.mealName || '').trim();
    if (!mealName) {
      throw new AppError('Meal name is required.', 400, 'VALIDATION_ERROR');
    }

    const category = String(payload.category || 'Lunch').trim() || 'Lunch';
    const existingDuplicate = await Meal.findOne({
      owner: user._id,
      date: payload.date,
      category,
      mealName: { $regex: new RegExp(`^${mealName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean();
    if (existingDuplicate) {
      throw new AppError(
        `"${mealName}" (${category}) is already logged for ${payload.date}.`,
        409,
        'DUPLICATE_MEAL'
      );
    }

    const { low, high } = normalizeNutritionRange(payload.low, payload.high);
    const { isTooWide } = checkRangeUncertainty(low, high);
    const isUncertain = Boolean(payload.isUncertain || isTooWide || payload.uncertaintyNote);
    const portionDescription = String(payload.portionDescription || '1 serving').trim();

    const meal = await Meal.create({
      owner: user._id,
      date: payload.date,
      mealName,
      category,
      servings: 1,
      servingsConsumed: 1,
      ingredients: [
        {
          foodId: null,
          foodName: `${mealName} (${portionDescription})`,
          foodSource: 'custom',
          quantity: 1,
          unit: 'serving',
          baseQuantity: 1,
          baseUnit: 'serving',
          nutritionPerBase: low,
          calculatedNutrition: low,
        },
      ],
      totalNutrition: low,
      perServingNutrition: low,
      loggedNutrition: low,
      nutritionRange: { low, high },
      isEstimated: true,
      isUncertain,
      uncertaintyNote: String(payload.uncertaintyNote || '').trim(),
      notes: `AI-estimated range (${low.calories}–${high.calories} kcal)`,
    });

    return {
      actionType,
      message: `Logged estimated "${meal.mealName}" (${low.calories}–${high.calories} kcal) to ${meal.date}. Would you also like to save this to My Ingredients?`,
      mealId: String(meal._id),
    };
  }

  if (actionType === 'save_estimated_food') {
    const foodName = String(payload.name || '').trim();
    if (!foodName) {
      throw new AppError('Food name is required.', 400, 'VALIDATION_ERROR');
    }
    const { low, high } = normalizeNutritionRange(payload.low, payload.high);
    const { isTooWide } = checkRangeUncertainty(low, high);

    const food = await Food.create({
      name: foodName,
      category: String(payload.category || 'Other').trim() || 'Other',
      description: payload.uncertaintyNote
        ? `AI-estimated (${low.calories}–${high.calories} kcal). ${payload.uncertaintyNote}`
        : `AI-estimated (${low.calories}–${high.calories} kcal).`,
      baseQuantity: Number(payload.baseQuantity) > 0 ? Number(payload.baseQuantity) : 1,
      baseUnit: ['g', 'ml', 'serving'].includes(payload.baseUnit) ? payload.baseUnit : 'serving',
      nutritionPerBase: low,
      nutritionRange: { low, high },
      isEstimated: true,
      isUncertain: Boolean(payload.isUncertain || isTooWide || payload.uncertaintyNote),
      uncertaintyNote: String(payload.uncertaintyNote || '').trim(),
      source: 'custom',
      owner: user._id,
      isPublic: false,
      isDemoData: false,
    });

    return {
      actionType,
      message: `Saved "${food.name}" to your personal My Ingredients.`,
      foodId: String(food._id),
    };
  }

  throw new AppError('Unsupported action.', 400, 'INVALID_ACTION');
}

module.exports = {
  ALLOWED_ACTION_TYPES,
  GEMINI_TOOL_DECLARATIONS,
  executeReadTool,
  prepareWriteAction,
  executeConfirmedAction,
};
