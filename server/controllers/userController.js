const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  validateProfileMetrics,
  calculateGoalRecommendations,
  checkCustomGoalWarnings,
} = require('../utils/goalCalculator');

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, email, heightCm, weightKg, age, sex, activityLevel, goalType, hasHealthConsiderations, preferredUnitSystem } = req.body;
  const user = await User.findById(req.user._id);

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      throw new AppError('Name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    user.name = trimmed;
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      throw new AppError('Invalid email format.', 400, 'VALIDATION_ERROR');
    }
    if (normalizedEmail !== user.email) {
      const taken = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (taken) throw new AppError('That email is already in use.', 409, 'EMAIL_EXISTS');
      user.email = normalizedEmail;
    }
  }

  const cleanedProfile = validateProfileMetrics({
    heightCm,
    weightKg,
    age,
    sex,
    activityLevel,
    goalType,
    hasHealthConsiderations,
  });
  Object.assign(user.profile, cleanedProfile);
  if (heightCm === '' || heightCm === null) user.profile.heightCm = null;
  if (weightKg === '' || weightKg === null) user.profile.weightKg = null;
  if (age === '' || age === null) user.profile.age = null;
  if (preferredUnitSystem && ['metric', 'imperial'].includes(preferredUnitSystem)) {
    user.profile.preferredUnitSystem = preferredUnitSystem;
  }

  await user.save();

  const recommendation = calculateGoalRecommendations(user.profile);

  res.json({
    success: true,
    user: user.toSafeJSON(),
    recommendation,
  });
});

exports.recommendGoals = asyncHandler(async (req, res) => {
  const recommendation = calculateGoalRecommendations(req.body || {});
  res.json({ success: true, recommendation });
});

exports.updateGoals = asyncHandler(async (req, res) => {
  const allowedKeys = ['calories', 'protein', 'carbs', 'fat', 'fibre', 'addedSugar', 'sodium', 'waterMl'];
  const user = await User.findById(req.user._id);

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      const num = Number(req.body[key]);
      if (!Number.isFinite(num) || num < 0) {
        throw new AppError(`Goal for ${key} must be a non-negative number.`, 400, 'VALIDATION_ERROR');
      }
      user.nutritionGoals[key] = num;
    }
  }

  await user.save();
  const warnings = checkCustomGoalWarnings(user.nutritionGoals);

  res.json({
    success: true,
    nutritionGoals: user.nutritionGoals,
    warnings,
    user: user.toSafeJSON(),
  });
});

const Meal = require('../models/Meal');
const Recipe = require('../models/Recipe');
const Food = require('../models/Food');
const MealPlan = require('../models/MealPlan');
const ShoppingList = require('../models/ShoppingList');
const WaterLog = require('../models/WaterLog');
const WeightLog = require('../models/WeightLog');
const MealPhoto = require('../models/MealPhoto');
const Notification = require('../models/Notification');
const AiConversation = require('../models/AiConversation');
const SupportFeedback = require('../models/SupportFeedback');

exports.updatePreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const { language, biometricEnabled, appLockTimeoutMinutes, timezone } = req.body || {};

  if (language !== undefined) {
    if (!['en', 'ur'].includes(language)) {
      throw new AppError('Language must be en or ur.', 400, 'VALIDATION_ERROR');
    }
    user.preferences.language = language;
  }
  if (biometricEnabled !== undefined) {
    user.preferences.biometricEnabled = Boolean(biometricEnabled);
  }
  if (appLockTimeoutMinutes !== undefined) {
    const mins = Number(appLockTimeoutMinutes);
    if (!Number.isFinite(mins) || mins < 0 || mins > 60) {
      throw new AppError('App lock timeout must be between 0 and 60 minutes.', 400, 'VALIDATION_ERROR');
    }
    user.preferences.appLockTimeoutMinutes = Math.round(mins);
  }
  if (typeof timezone === 'string' && timezone.trim()) {
    user.preferences.timezone = timezone.trim();
  }

  await user.save();
  res.json({ success: true, preferences: user.preferences, user: user.toSafeJSON() });
});

exports.exportPersonalData = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const [meals, recipes, customFoods, plans, shoppingLists, waterLogs, weightLogs] = await Promise.all([
    Meal.find({ owner }).lean(),
    Recipe.find({ owner }).lean(),
    Food.find({ owner, source: 'custom' }).lean(),
    MealPlan.find({ owner }).lean(),
    ShoppingList.find({ owner }).lean(),
    WaterLog.find({ owner }).lean(),
    WeightLog.find({ owner }).lean(),
  ]);

  res.json({
    success: true,
    exportedAt: new Date().toISOString(),
    user: req.user.toSafeJSON(),
    data: { meals, recipes, customFoods, plans, shoppingLists, waterLogs, weightLogs },
  });
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const owner = req.user._id;

  await Promise.all([
    MealPhoto.deleteMany({ owner }),
    Meal.deleteMany({ owner }),
    Recipe.deleteMany({ owner }),
    Food.deleteMany({ owner, source: 'custom' }),
    MealPlan.deleteMany({ owner }),
    ShoppingList.deleteMany({ owner }),
    WaterLog.deleteMany({ owner }),
    WeightLog.deleteMany({ owner }),
    Notification.deleteMany({ owner }),
    AiConversation.deleteMany({ owner }),
    SupportFeedback.deleteMany({ owner }),
    User.deleteOne({ _id: owner }),
  ]);

  res.clearCookie('nutritrack_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });

  res.json({ success: true, message: 'Account and all associated personal data have been permanently deleted.' });
});

exports.submitSupportFeedback = asyncHandler(async (req, res) => {
  const { type = 'feedback', subject, message, platform = 'mobile' } = req.body || {};
  if (!['bug', 'suggestion', 'feedback'].includes(type)) {
    throw new AppError('Feedback type must be bug, suggestion, or feedback.', 400, 'VALIDATION_ERROR');
  }
  if (!String(subject || '').trim() || !String(message || '').trim()) {
    throw new AppError('Subject and message are required.', 400, 'VALIDATION_ERROR');
  }

  const entry = await SupportFeedback.create({
    owner: req.user._id,
    type,
    subject: String(subject).trim(),
    message: String(message).trim(),
    platform: String(platform || 'mobile').trim(),
  });

  res.status(201).json({ success: true, feedback: entry });
});
