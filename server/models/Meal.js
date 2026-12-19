const mongoose = require('mongoose');
const { nutritionSubSchema } = require('./Food');
const { ingredientEntrySchema } = require('./Recipe');

const mealSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required (YYYY-MM-DD)'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format'],
    },
    mealName: {
      type: String,
      required: [true, 'Meal name is required'],
      trim: true,
      maxlength: [140, 'Meal name cannot exceed 140 characters'],
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
      default: 'Lunch',
    },
    recipeRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Recipe',
      default: null,
    },
    servings: {
      type: Number,
      required: true,
      min: [0.25, 'Servings must be at least 0.25'],
      default: 1,
    },
    servingsConsumed: {
      type: Number,
      required: true,
      min: [0.1, 'Servings consumed must be greater than 0'],
      default: 1,
    },
    ingredients: {
      type: [ingredientEntrySchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'A meal must contain at least one ingredient',
      },
    },
    totalNutrition: {
      type: nutritionSubSchema,
      required: true,
    },
    perServingNutrition: {
      type: nutritionSubSchema,
      required: true,
    },
    loggedNutrition: {
      type: nutritionSubSchema,
      required: true,
    },
    nutritionRange: {
      low: { type: nutritionSubSchema, default: null },
      high: { type: nutritionSubSchema, default: null },
    },
    isEstimated: {
      type: Boolean,
      default: false,
    },
    isUncertain: {
      type: Boolean,
      default: false,
    },
    uncertaintyNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    hasPhoto: {
      type: Boolean,
      default: false,
    },
    photoUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

mealSchema.index({ owner: 1, date: 1 });
mealSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Meal', mealSchema);
