const { sumNutritionRanges } = require('./nutritionCalculator');

function formatDateInTimezone(dateObj = new Date(), timeZone = 'UTC') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dateObj);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return dateObj.toISOString().slice(0, 10);
  }
}

function shiftDate(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Transparent, balanced Daily Nutrition Score (0-100):
 * - Calories (30 pts): Full points within 85%-115% of target; never rewards extreme under-eating.
 * - Protein (25 pts): Scaled smoothly up to 100% of target.
 * - Carbs (15 pts): Balanced proximity to target (penalizes only wide deficiency/excess).
 * - Fat (15 pts): Balanced proximity to target.
 * - Hydration (15 pts): Scaled up to 100% of water target.
 * When a day has uncertain AI ranges, uses the best overlapping point within [low, high] vs target
 * so uncertainty is not misrepresented as failure. Returns null if nothing logged on the day.
 */
function calculateDailyNutritionScore({ meals = [], waterMl = 0, goals = {} }) {
  if ((!meals || meals.length === 0) && (!waterMl || waterMl <= 0)) {
    return {
      score: null,
      hasData: false,
      breakdown: { calories: 0, protein: 0, carbs: 0, fat: 0, water: 0 },
      rules: 'Log at least one meal or water entry to calculate today’s balanced nutrition score (0–100).',
    };
  }

  const ranges = sumNutritionRanges(meals);
  const pickAlignedValue = (key, target) => {
    const lo = Number(ranges.low?.[key]) || 0;
    const hi = Number(ranges.high?.[key]) || 0;
    if (!target || target <= 0) return (lo + hi) / 2;
    if (target >= lo && target <= hi) return target;
    return Math.abs(lo - target) < Math.abs(hi - target) ? lo : hi;
  };

  const scoreBalancedBand = (val, target, maxPts) => {
    if (!target || target <= 0 || val <= 0) return 0;
    const ratio = val / target;
    if (ratio >= 0.85 && ratio <= 1.15) return maxPts;
    if (ratio < 0.85) return Math.max(0, Math.round((ratio / 0.85) * maxPts));
    // Gentle taper above 115% so normal variation is never harshly punished
    const excessPenalty = Math.min(1, (ratio - 1.15) / 0.6);
    return Math.max(Math.round(maxPts * 0.35), Math.round(maxPts * (1 - excessPenalty * 0.65)));
  };

  const scoreGoalProgress = (val, target, maxPts) => {
    if (!target || target <= 0 || val <= 0) return 0;
    return Math.min(maxPts, Math.round((val / target) * maxPts));
  };

  const calVal = pickAlignedValue('calories', goals.calories || 2000);
  const proVal = pickAlignedValue('protein', goals.protein || 120);
  const carbVal = pickAlignedValue('carbs', goals.carbs || 250);
  const fatVal = pickAlignedValue('fat', goals.fat || 65);

  const calPts = meals.length > 0 ? scoreBalancedBand(calVal, goals.calories || 2000, 30) : 0;
  const proPts = meals.length > 0 ? scoreGoalProgress(proVal, goals.protein || 120, 25) : 0;
  const carbPts = meals.length > 0 ? scoreBalancedBand(carbVal, goals.carbs || 250, 15) : 0;
  const fatPts = meals.length > 0 ? scoreBalancedBand(fatVal, goals.fat || 65, 15) : 0;
  const waterPts = scoreGoalProgress(waterMl || 0, goals.waterMl || 2500, 15);

  const total = Math.min(100, calPts + proPts + carbPts + fatPts + waterPts);

  return {
    score: total,
    hasData: true,
    hasUncertain: ranges.hasUncertain,
    breakdown: {
      calories: calPts,
      protein: proPts,
      carbs: carbPts,
      fat: fatPts,
      water: waterPts,
    },
    rules:
      'Score out of 100: Calories balanced band (30), Protein progress (25), Carbs balance (15), Fat balance (15), Hydration progress (15).',
  };
}

function computeStreaks({ mealDatesSet, waterSuccessDatesSet, todayStr }) {
  const countBackward = (set) => {
    let streak = 0;
    let cursor = set.has(todayStr) ? todayStr : shiftDate(todayStr, -1);
    while (set.has(cursor)) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    return streak;
  };

  return {
    mealStreakDays: countBackward(mealDatesSet),
    waterStreakDays: countBackward(waterSuccessDatesSet),
  };
}

function buildMotivationalMessage({ dailyTotals, goals, streaks, mealCount }) {
  if (mealCount === 0) {
    return 'Ready to start today—log your first meal or ask NutriAI for balanced ideas.';
  }
  const proteinTarget = goals.protein || 120;
  const proteinPct = Math.round(((dailyTotals.protein || 0) / proteinTarget) * 100);
  if (proteinPct >= 80 && proteinPct <= 130) {
    return `You've reached ${proteinPct}% of your daily protein goal.`;
  }
  if (streaks.mealStreakDays >= 3) {
    return `You've maintained a ${streaks.mealStreakDays}-day meal logging streak.`;
  }
  const calTarget = goals.calories || 2000;
  const calPct = Math.round(((dailyTotals.calories || 0) / calTarget) * 100);
  if (calPct >= 50 && calPct <= 110) {
    return `Steady progress today—you're at ${calPct}% of your daily energy target.`;
  }
  return 'Consistent tracking helps you understand what is on your plate.';
}

const ACHIEVEMENT_DEFINITIONS = [
  { key: 'first_meal', title: 'First Meal Logged', description: 'Logged your first meal in NutriTrack.', check: ({ totalMeals }) => totalMeals >= 1 },
  { key: 'meal_streak_3', title: '3-Day Logging Streak', description: 'Logged meals 3 days in a row.', check: ({ streaks }) => streaks.mealStreakDays >= 3 },
  { key: 'meal_streak_7', title: '7-Day Consistency', description: 'Logged meals 7 days in a row.', check: ({ streaks }) => streaks.mealStreakDays >= 7 },
  { key: 'water_streak_3', title: 'Hydration Habit', description: 'Met your daily water goal 3 days in a row.', check: ({ streaks }) => streaks.waterStreakDays >= 3 },
  { key: 'balanced_day_80', title: 'Balanced Nutrition Day', description: 'Achieved a daily nutrition score of 80 or higher.', check: ({ bestScore }) => bestScore >= 80 },
];

function evaluateAchievements({ totalMeals, streaks, bestScore }) {
  return ACHIEVEMENT_DEFINITIONS.map((def) => ({
    key: def.key,
    title: def.title,
    description: def.description,
    unlocked: Boolean(def.check({ totalMeals, streaks, bestScore })),
  }));
}

module.exports = {
  formatDateInTimezone,
  shiftDate,
  calculateDailyNutritionScore,
  computeStreaks,
  buildMotivationalMessage,
  evaluateAchievements,
};
