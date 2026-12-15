const Meal = require('../models/Meal');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { searchCombinedFoods } = require('../services/foodService');
const { resolveAndCalculateIngredients, computeMealTotals } = require('../services/nutritionService');
const { sumNutritions, sumNutritionRanges } = require('../utils/nutritionCalculator');
const { validateIngredientsArray, isValidDateStr } = require('../validators/schemas');

const formatDateISO = (d) => d.toISOString().slice(0, 10);

const getDateRangeArray = (startStr, endStr) => {
  const dates = [];
  const cursor = new Date(`${startStr}T00:00:00.000Z`);
  const end = new Date(`${endStr}T00:00:00.000Z`);
  if (cursor > end) return dates;
  let guard = 0;
  while (cursor <= end && guard < 366) {
    dates.push(formatDateISO(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
};

const addDays = (dateStr, delta) => {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return formatDateISO(d);
};

exports.searchNutrition = asyncHandler(async (req, res) => {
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

exports.calculateNutrition = asyncHandler(async (req, res) => {
  const { ingredients, servings = 1, servingsConsumed = null } = req.body;
  validateIngredientsArray(ingredients);

  const resolvedIngredients = await resolveAndCalculateIngredients(ingredients, req.user._id);
  const totals = computeMealTotals(resolvedIngredients, servings, servingsConsumed);

  res.json({
    success: true,
    ingredients: resolvedIngredients,
    ...totals,
  });
});

exports.getDailyNutrition = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : formatDateISO(new Date());
  const meals = await Meal.find({ owner: req.user._id, date }).sort({ createdAt: 1 }).lean();
  const totals = sumNutritions(meals.map((m) => m.loggedNutrition || m.totalNutrition));
  const totalRanges = sumNutritionRanges(meals);

  res.json({
    success: true,
    date,
    mealCount: meals.length,
    totals,
    totalRanges,
    goals: req.user.nutritionGoals,
    meals,
  });
});

async function buildRangeSummary(userId, startDate, endDate) {
  const meals = await Meal.find({
    owner: userId,
    date: { $gte: startDate, $lte: endDate },
  })
    .sort({ date: 1, createdAt: 1 })
    .lean();

  const byDate = new Map();
  for (const m of meals) {
    if (!byDate.has(m.date)) byDate.set(m.date, []);
    byDate.get(m.date).push(m);
  }

  const dates = getDateRangeArray(startDate, endDate);
  const days = dates.map((d) => {
    const dayMeals = byDate.get(d) || [];
    const totals = sumNutritions(dayMeals.map((m) => m.loggedNutrition || m.totalNutrition));
    return {
      date: d,
      mealCount: dayMeals.length,
      ...totals,
    };
  });

  const activeDays = days.filter((d) => d.mealCount > 0);
  const periodTotals = sumNutritions(days);
  const divisor = activeDays.length || 1;
  const averages = {
    calories: Math.round((periodTotals.calories / divisor) * 10) / 10,
    protein: Math.round((periodTotals.protein / divisor) * 10) / 10,
    carbs: Math.round((periodTotals.carbs / divisor) * 10) / 10,
    fat: Math.round((periodTotals.fat / divisor) * 10) / 10,
    fibre: Math.round((periodTotals.fibre / divisor) * 10) / 10,
    totalSugar: Math.round(((periodTotals.totalSugar ?? 0) / divisor) * 10) / 10,
    addedSugar: Math.round(((periodTotals.addedSugar ?? 0) / divisor) * 10) / 10,
    sodium: Math.round((periodTotals.sodium / divisor) * 10) / 10,
  };

  return { startDate, endDate, days, activeDaysCount: activeDays.length, periodTotals, averages, meals };
}

exports.getWeeklyNutrition = asyncHandler(async (req, res) => {
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : formatDateISO(new Date());
  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : addDays(endDate, -6);
  const summary = await buildRangeSummary(req.user._id, startDate, endDate);
  res.json({ success: true, ...summary, goals: req.user.nutritionGoals });
});

exports.getMonthlyNutrition = asyncHandler(async (req, res) => {
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : formatDateISO(new Date());
  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : addDays(endDate, -29);
  const summary = await buildRangeSummary(req.user._id, startDate, endDate);
  res.json({ success: true, ...summary, goals: req.user.nutritionGoals });
});

exports.exportNutritionCSV = asyncHandler(async (req, res) => {
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : formatDateISO(new Date());
  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : addDays(endDate, -29);

  if (startDate > endDate) {
    throw new AppError('Start date cannot be after end date.', 400, 'VALIDATION_ERROR');
  }

  const summary = await buildRangeSummary(req.user._id, startDate, endDate);

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines = [];
  lines.push('SECTION: MEAL & INGREDIENT LOGS');
  lines.push(
    [
      'Date',
      'Meal Name',
      'Category',
      'Servings Eaten',
      'Meal Calories (kcal)',
      'Meal Protein (g)',
      'Meal Carbs (g)',
      'Meal Fat (g)',
      'Meal Saturated Fat (g)',
      'Meal Fibre (g)',
      'Meal Total Sugar (g)',
      'Meal Added Sugar (g)',
      'Meal Sodium (mg)',
      'Meal Cholesterol (mg)',
      'Ingredients Breakdown',
    ].join(',')
  );

  for (const meal of summary.meals) {
    const n = meal.loggedNutrition || meal.totalNutrition;
    const ingStr = (meal.ingredients || [])
      .map((i) => `${i.foodName} (${i.quantity}${i.unit}: ${i.calculatedNutrition?.calories || 0} kcal)`)
      .join('; ');
    lines.push(
      [
        meal.date,
        meal.mealName,
        meal.category,
        meal.servingsConsumed ?? meal.servings,
        n.calories,
        n.protein,
        n.carbs,
        n.fat,
        n.saturatedFat,
        n.fibre,
        n.totalSugar ?? n.sugar ?? 0,
        n.addedSugar ?? 'Unknown',
        n.sodium,
        n.cholesterol,
        ingStr,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION: DAILY TOTALS');
  lines.push(
    'Date,Meals Count,Calories (kcal),Protein (g),Carbs (g),Fat (g),Saturated Fat (g),Fibre (g),Total Sugar (g),Added Sugar (g),Sodium (mg),Cholesterol (mg)'
  );
  for (const day of summary.days) {
    if (day.mealCount === 0) continue;
    lines.push(
      [
        day.date,
        day.mealCount,
        day.calories,
        day.protein,
        day.carbs,
        day.fat,
        day.saturatedFat,
        day.fibre,
        day.totalSugar ?? day.sugar ?? 0,
        day.addedSugar ?? 0,
        day.sodium,
        day.cholesterol,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="nutritrack-${startDate}-to-${endDate}.csv"`);
  res.send(lines.join('\n'));
});
