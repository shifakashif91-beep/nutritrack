const mongoose = require('mongoose');
const { DEFAULT_NUTRITION_GOALS } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },
    resetPasswordTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    profile: {
      heightCm: { type: Number, min: 50, max: 280, default: null },
      weightKg: { type: Number, min: 20, max: 400, default: null },
      age: { type: Number, min: 10, max: 120, default: null },
      sex: {
        type: String,
        enum: ['male', 'female', null],
        default: null,
      },
      activityLevel: {
        type: String,
        enum: ['sedentary', 'light', 'moderate', 'active', 'very_active'],
        default: 'moderate',
      },
      goalType: {
        type: String,
        enum: ['maintain', 'cut', 'bulk'],
        default: 'maintain',
      },
      hasHealthConsiderations: {
        type: Boolean,
        default: false,
      },
      preferredUnitSystem: {
        type: String,
        enum: ['metric', 'imperial'],
        default: 'metric',
      },
    },
    nutritionGoals: {
      calories: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.calories },
      protein: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.protein },
      carbs: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.carbs },
      fat: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.fat },
      fibre: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.fibre },
      addedSugar: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.addedSugar },
      sodium: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.sodium },
      waterMl: { type: Number, min: 0, default: DEFAULT_NUTRITION_GOALS.waterMl },
    },
    preferences: {
      language: { type: String, enum: ['en', 'ur'], default: 'en' },
      biometricEnabled: { type: Boolean, default: false },
      appLockTimeoutMinutes: { type: Number, min: 0, max: 60, default: 0 },
      timezone: { type: String, default: 'UTC', trim: true },
    },
    notificationSettings: {
      waterEnabled: { type: Boolean, default: true },
      waterIntervalMinutes: { type: Number, min: 30, max: 480, default: 120 },
      mealEnabled: { type: Boolean, default: true },
      mealTimes: {
        breakfast: { type: String, default: '08:30' },
        lunch: { type: String, default: '13:30' },
        dinner: { type: String, default: '20:00' },
      },
      goalProgressEnabled: { type: Boolean, default: true },
      dailySummaryEnabled: { type: Boolean, default: true },
      weeklySummaryEnabled: { type: Boolean, default: true },
      achievementsEnabled: { type: Boolean, default: true },
      dailyCheckInEnabled: { type: Boolean, default: true },
      dailyCheckInTime: { type: String, default: '21:00' },
    },
    pushTokens: {
      type: [String],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    profile: this.profile,
    nutritionGoals: this.nutritionGoals,
    preferences: this.preferences,
    notificationSettings: this.notificationSettings,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
