const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const {
  validateProfileMetrics,
  calculateGoalRecommendations,
  checkCustomGoalWarnings,
} = require('../utils/goalCalculator');

function callController(fn, req) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.cookie = () => res;
    res.json = (data) => {
      res.body = data;
      resolve(res);
      return res;
    };
    fn(req, res, reject);
  });
}

let createdUserIds = [];

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nutritrack');
});

test.after(async () => {
  if (createdUserIds.length > 0) {
    await User.deleteMany({ _id: { $in: createdUserIds } });
  }
  await mongoose.disconnect();
});

test('validateProfileMetrics rejects impossible age, height, weight, or goal', () => {
  assert.throws(() => validateProfileMetrics({ age: 5 }), /Age must be between/);
  assert.throws(() => validateProfileMetrics({ heightCm: 350 }), /Height must be between/);
  assert.throws(() => validateProfileMetrics({ weightKg: 10 }), /Weight must be between/);
  assert.throws(() => validateProfileMetrics({ goalType: 'starve' }), /Goal must be/);
});

test('calculateGoalRecommendations handles skipped sex as a range, and cut/bulk/maintain goals', () => {
  const skippedSex = calculateGoalRecommendations({
    age: 25,
    heightCm: 175,
    weightKg: 70,
    sex: null,
    activityLevel: 'moderate',
    goalType: 'maintain',
  });
  assert.equal(skippedSex.ready, true);
  assert.equal(skippedSex.isEstimateRange, true);
  assert.ok(skippedSex.bmr.low < skippedSex.bmr.high);

  const cut = calculateGoalRecommendations({
    age: 25,
    heightCm: 175,
    weightKg: 70,
    sex: 'male',
    activityLevel: 'moderate',
    goalType: 'cut',
  });
  const bulk = calculateGoalRecommendations({
    age: 25,
    heightCm: 175,
    weightKg: 70,
    sex: 'male',
    activityLevel: 'moderate',
    goalType: 'bulk',
  });
  assert.ok(cut.recommendedGoals.calories < skippedSex.maintenance.high);
  assert.ok(bulk.recommendedGoals.calories > cut.recommendedGoals.calories);
  assert.ok(cut.maintenance.estimate > cut.bmr.estimate);
  assert.equal(bulk.recommendedGoals.calories, bulk.maintenance.estimate + 300);
});

test('under 18 or health considerations triggers cautionRequired without deficit/surplus', () => {
  const teenCut = calculateGoalRecommendations({
    age: 15,
    heightCm: 165,
    weightKg: 55,
    sex: 'female',
    activityLevel: 'moderate',
    goalType: 'cut',
  });
  assert.equal(teenCut.cautionRequired, true);
  assert.equal(teenCut.recommendedGoals.calories, teenCut.maintenance.estimate);
});

test('checkCustomGoalWarnings flags unusually low or high targets', () => {
  const warnings = checkCustomGoalWarnings({ calories: 800, protein: 20, fat: 15 });
  assert.equal(warnings.length, 3);
});

test('register allows skipping optional profile and accepts custom goals', async () => {
  const emailSkipped = `goal-skip-${Date.now()}@nutritrack.local`;
  const resSkip = await callController(authController.register, {
    body: { name: 'Skip User', email: emailSkipped, password: 'Password123', confirmPassword: 'Password123' },
  });
  assert.equal(resSkip.statusCode, 201);
  createdUserIds.push(resSkip.body.user.id);
  assert.equal(resSkip.body.user.nutritionGoals.calories, 2000);

  const emailCustom = `goal-custom-${Date.now()}@nutritrack.local`;
  const resCustom = await callController(authController.register, {
    body: {
      name: 'Custom User',
      email: emailCustom,
      password: 'Password123',
      confirmPassword: 'Password123',
      profile: { age: 24, heightCm: 180, weightKg: 75, sex: 'male', activityLevel: 'active', goalType: 'bulk' },
      nutritionGoals: { calories: 2950, protein: 160, carbs: 350, fat: 80 },
    },
  });
  assert.equal(resCustom.statusCode, 201);
  createdUserIds.push(resCustom.body.user.id);
  assert.equal(resCustom.body.user.nutritionGoals.calories, 2950);
  assert.equal(resCustom.body.user.profile.goalType, 'bulk');
});

test('updating profile returns updated recommendation without silently overwriting saved targets', async () => {
  const user = await User.findById(createdUserIds[1]);
  const resProfile = await callController(userController.updateProfile, {
    user,
    body: { weightKg: 72, goalType: 'cut', activityLevel: 'light' },
  });
  assert.equal(resProfile.body.success, true);
  assert.equal(resProfile.body.user.nutritionGoals.calories, 2950);
  assert.ok(resProfile.body.recommendation.ready);
  assert.notEqual(resProfile.body.recommendation.recommendedGoals.calories, 2950);
});
