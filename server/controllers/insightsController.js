const Meal = require('../models/Meal');
const WaterLog = require('../models/WaterLog');
const WeightLog = require('../models/WeightLog');
const asyncHandler = require('../utils/asyncHandler');
const { isValidDateStr } = require('../validators/schemas');
const { sumNutritions } = require('../utils/nutritionCalculator');
const {
  formatDateInTimezone,
  shiftDate,
  calculateDailyNutritionScore,
  computeStreaks,
  buildMotivationalMessage,
  evaluateAchievements,
} = require('../utils/insightsCalculator');

async function buildPeriodMetrics(user, startDate, endDate) {
  const [meals, waterLogs, weightLogs] = await Promise.all([
    Meal.find({ owner: user._id, date: { $gte: startDate, $lte: endDate } }).lean(),
    WaterLog.find({ owner: user._id, date: { $gte: startDate, $lte: endDate } }).lean(),
    WeightLog.find({ owner: user._id, date: { $gte: startDate, $lte: endDate } }).sort({ date: 1 }).lean(),
  ]);

  const mealsByDate = new Map();
  for (const m of meals) {
    if (!mealsByDate.has(m.date)) mealsByDate.set(m.date, []);
    mealsByDate.get(m.date).push(m);
  }
  const waterByDate = new Map();
  for (const w of waterLogs) {
    waterByDate.set(w.date, w.totalAmountMl || 0);
  }

  const goals = user.nutritionGoals || {};
  const waterTarget = goals.waterMl || 2500;
  const days = [];
  let cursor = startDate;
  let guard = 0;

  while (cursor <= endDate && guard < 100) {
    const dayMeals = mealsByDate.get(cursor) || [];
    const dayWater = waterByDate.get(cursor) || 0;
    const totals = sumNutritions(dayMeals.map((m) => m.loggedNutrition || m.totalNutrition));
    const scoreObj = calculateDailyNutritionScore({ meals: dayMeals, waterMl: dayWater, goals });
    days.push({
      date: cursor,
      mealCount: dayMeals.length,
      waterMl: dayWater,
      waterMet: dayWater >= waterTarget,
      score: scoreObj.score,
      ...totals,
    });
    cursor = shiftDate(cursor, 1);
    guard += 1;
  }

  const activeDays = days.filter((d) => d.mealCount > 0);
  const divisor = activeDays.length || 1;
  const sumActive = sumNutritions(activeDays);

  const avg = (key) => Math.round(((sumActive[key] || 0) / divisor) * 10) / 10;
  const scoredDays = days.filter((d) => d.score !== null);
  const avgScore =
    scoredDays.length > 0
      ? Math.round(scoredDays.reduce((s, d) => s + d.score, 0) / scoredDays.length)
      : null;

  const waterDaysLogged = days.filter((d) => d.waterMl > 0);
  const waterConsistencyPct =
    days.length > 0 ? Math.round((days.filter((d) => d.waterMet).length / days.length) * 100) : 0;

  const calTarget = goals.calories || 2000;
  const goalMatchDays = activeDays.filter((d) => d.calories >= calTarget * 0.85 && d.calories <= calTarget * 1.15).length;
  const goalAchievementPct = activeDays.length > 0 ? Math.round((goalMatchDays / activeDays.length) * 100) : 0;

  const weightChangeKg =
    weightLogs.length >= 2
      ? Math.round((weightLogs[weightLogs.length - 1].weightKg - weightLogs[0].weightKg) * 10) / 10
      : null;

  return {
    startDate,
    endDate,
    totalDays: days.length,
    activeLoggedDays: activeDays.length,
    averages: {
      calories: activeDays.length ? avg('calories') : 0,
      protein: activeDays.length ? avg('protein') : 0,
      carbs: activeDays.length ? avg('carbs') : 0,
      fat: activeDays.length ? avg('fat') : 0,
      score: avgScore,
    },
    goalAchievementPct,
    waterConsistencyPct,
    waterDaysLoggedCount: waterDaysLogged.length,
    weightChangeKg,
    weightLogs,
    days,
  };
}

exports.getDashboardInsights = asyncHandler(async (req, res) => {
  const tz = req.user.preferences?.timezone || 'UTC';
  const todayStr = isValidDateStr(req.query.date) ? req.query.date : formatDateInTimezone(new Date(), tz);
  const goals = req.user.nutritionGoals || {};

  const lookbackStart = shiftDate(todayStr, -60);
  const [recentMeals, recentWater, todayMeals, todayWaterDoc, latestWeight, totalMealsCount] = await Promise.all([
    Meal.find({ owner: req.user._id, date: { $gte: lookbackStart, $lte: todayStr } }).select('date loggedNutrition totalNutrition').lean(),
    WaterLog.find({ owner: req.user._id, date: { $gte: lookbackStart, $lte: todayStr } }).select('date totalAmountMl targetMl').lean(),
    Meal.find({ owner: req.user._id, date: todayStr }).lean(),
    WaterLog.findOne({ owner: req.user._id, date: todayStr }).lean(),
    WeightLog.findOne({ owner: req.user._id }).sort({ date: -1, createdAt: -1 }).lean(),
    Meal.countDocuments({ owner: req.user._id }),
  ]);

  const mealDatesSet = new Set(recentMeals.map((m) => m.date));
  const waterSuccessDatesSet = new Set(
    recentWater.filter((w) => (w.totalAmountMl || 0) >= (w.targetMl || goals.waterMl || 2500)).map((w) => w.date)
  );
  const streaks = computeStreaks({ mealDatesSet, waterSuccessDatesSet, todayStr });

  const todayWater = todayWaterDoc?.totalAmountMl || 0;
  const dailyScore = calculateDailyNutritionScore({ meals: todayMeals, waterMl: todayWater, goals });
  const dailyTotals = sumNutritions(todayMeals.map((m) => m.loggedNutrition || m.totalNutrition));
  const motivationalMessage = buildMotivationalMessage({
    dailyTotals,
    goals,
    streaks,
    mealCount: todayMeals.length,
  });

  const achievements = evaluateAchievements({
    totalMeals: totalMealsCount,
    streaks,
    bestScore: dailyScore.score || 0,
  });

  res.json({
    success: true,
    date: todayStr,
    dailyScore,
    streaks,
    motivationalMessage,
    achievements,
    latestWeight,
  });
});

exports.getWeeklyReport = asyncHandler(async (req, res) => {
  const tz = req.user.preferences?.timezone || 'UTC';
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : formatDateInTimezone(new Date(), tz);
  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : shiftDate(endDate, -6);

  const report = await buildPeriodMetrics(req.user, startDate, endDate);
  res.json({ success: true, report, goals: req.user.nutritionGoals });
});

exports.getMonthlyReport = asyncHandler(async (req, res) => {
  const tz = req.user.preferences?.timezone || 'UTC';
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : formatDateInTimezone(new Date(), tz);
  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : shiftDate(endDate, -29);
  const prevEnd = shiftDate(startDate, -1);
  const prevStart = shiftDate(prevEnd, -29);

  const [current, previous] = await Promise.all([
    buildPeriodMetrics(req.user, startDate, endDate),
    buildPeriodMetrics(req.user, prevStart, prevEnd),
  ]);

  res.json({
    success: true,
    report: current,
    previousPeriodComparison: {
      startDate: previous.startDate,
      endDate: previous.endDate,
      activeLoggedDays: previous.activeLoggedDays,
      averages: previous.averages,
      goalAchievementPct: previous.goalAchievementPct,
    },
    goals: req.user.nutritionGoals,
  });
});
