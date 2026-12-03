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
      required: true,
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
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
