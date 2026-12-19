const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const Meal = require('../models/Meal');
const MealPhoto = require('../models/MealPhoto');
const WeightLog = require('../models/WeightLog');
const Notification = require('../models/Notification');
const {
  calculateDailyNutritionScore,
  computeStreaks,
  evaluateAchievements,
} = require('../utils/insightsCalculator');
const mealController = require('../controllers/mealController');
const weightController = require('../controllers/weightController');
const notificationController = require('../controllers/notificationController');

function callController(fn, req) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.body = data;
      resolve(res);
      return res;
    };
    fn(req, res, reject);
  });
}

let userA;
let userB;

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nutritrack');
  userA = await User.create({
    name: 'Mobile Ext A',
    email: `mob-a-${Date.now()}@nutritrack.local`,
    passwordHash: 'hash',
  });
  userB = await User.create({
    name: 'Mobile Ext B',
    email: `mob-b-${Date.now()}@nutritrack.local`,
    passwordHash: 'hash',
  });
});

test.after(async () => {
  for (const u of [userA, userB]) {
    if (!u) continue;
    await MealPhoto.deleteMany({ owner: u._id });
    await Meal.deleteMany({ owner: u._id });
    await WeightLog.deleteMany({ owner: u._id });
    await Notification.deleteMany({ owner: u._id });
    await User.deleteOne({ _id: u._id });
  }
  await mongoose.disconnect();
});

test('daily nutrition score handles empty days, balanced days, and uncertain ranges responsibly', () => {
  const empty = calculateDailyNutritionScore({ meals: [], waterMl: 0, goals: { calories: 2000 } });
  assert.equal(empty.score, null);
  assert.equal(empty.hasData, false);

  const balanced = calculateDailyNutritionScore({
    meals: [{ loggedNutrition: { calories: 2000, protein: 120, carbs: 250, fat: 65 } }],
    waterMl: 2500,
    goals: { calories: 2000, protein: 120, carbs: 250, fat: 65, waterMl: 2500 },
  });
  assert.equal(balanced.score, 100);

  // Eating far less is NOT rewarded with a higher score than balanced target
  const underEating = calculateDailyNutritionScore({
    meals: [{ loggedNutrition: { calories: 600, protein: 30, carbs: 60, fat: 20 } }],
    waterMl: 500,
    goals: { calories: 2000, protein: 120, carbs: 250, fat: 65, waterMl: 2500 },
  });
  assert.ok(underEating.score < balanced.score);
});

test('streaks and achievements compute from real dates', () => {
  const streaks = computeStreaks({
    mealDatesSet: new Set(['2026-12-18', '2026-12-17', '2026-12-16']),
    waterSuccessDatesSet: new Set(['2026-12-18']),
    todayStr: '2026-12-18',
  });
  assert.equal(streaks.mealStreakDays, 3);
  assert.equal(streaks.waterStreakDays, 1);

  const achievements = evaluateAchievements({ totalMeals: 5, streaks, bestScore: 85 });
  assert.equal(achievements.find((a) => a.key === 'meal_streak_3').unlocked, true);
  assert.equal(achievements.find((a) => a.key === 'balanced_day_80').unlocked, true);
});

test('weight tracking, copy-day, meal photo ownership, and notification deduplication', async () => {
  // Weight log syncs latest weight to profile
  const wRes = await callController(weightController.addWeightLog, {
    user: userA,
    body: { date: '2026-12-18', weightKg: 69.5, note: 'Morning' },
  });
  assert.equal(wRes.statusCode, 201);
  const refreshedA = await User.findById(userA._id).lean();
  assert.equal(refreshedA.profile.weightKg, 69.5);

  // Meal + private photo ownership
  const meal = await Meal.create({
    owner: userA._id,
    date: '2026-12-17',
    mealName: 'Test Oats',
    category: 'Breakfast',
    servings: 1,
    servingsConsumed: 1,
    ingredients: [{
      foodName: 'Oats',
      quantity: 50,
      unit: 'g',
      nutritionPerBase: { calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
      calculatedNutrition: { calories: 194.5, protein: 8.45, carbs: 33.15, fat: 3.45 },
    }],
    totalNutrition: { calories: 194.5, protein: 8.45, carbs: 33.15, fat: 3.45 },
    perServingNutrition: { calories: 194.5, protein: 8.45, carbs: 33.15, fat: 3.45 },
    loggedNutrition: { calories: 194.5, protein: 8.45, carbs: 33.15, fat: 3.45 },
  });

  await callController(mealController.uploadMealPhoto, {
    user: userA,
    params: { id: String(meal._id) },
    body: { mimeType: 'image/jpeg', dataBase64: Buffer.from('fakeimg').toString('base64') },
  });

  // userB cannot access userA's meal photo
  await assert.rejects(
    () => callController(mealController.getMealPhoto, { user: userB, params: { id: String(meal._id) } }),
    /permission/i
  );

  // Deleting photo preserves the meal
  await callController(mealController.deleteMealPhoto, { user: userA, params: { id: String(meal._id) } });
  const mealStillThere = await Meal.findById(meal._id).lean();
  assert.ok(mealStillThere);
  assert.equal(mealStillThere.hasPhoto, false);

  // Copy day copies once and prevents duplicate re-copy
  const copy1 = await callController(mealController.copyDayMeals, {
    user: userA,
    body: { sourceDate: '2026-12-17', targetDate: '2026-12-18' },
  });
  assert.equal(copy1.body.copiedCount, 1);
  const copy2 = await callController(mealController.copyDayMeals, {
    user: userA,
    body: { sourceDate: '2026-12-17', targetDate: '2026-12-18' },
  });
  assert.equal(copy2.body.copiedCount, 0);

  // Notification deduplication
  const n1 = await callController(notificationController.createInAppNotification, {
    user: userA,
    body: { category: 'water', title: 'Drink Water', body: 'Time to hydrate', dedupeKey: 'water-2026-12-18-1' },
  });
  assert.equal(n1.statusCode, 201);
  const n2 = await callController(notificationController.createInAppNotification, {
    user: userA,
    body: { category: 'water', title: 'Drink Water', body: 'Time to hydrate', dedupeKey: 'water-2026-12-18-1' },
  });
  assert.equal(n2.body.deduplicated, true);
});
