const mongoose = require('mongoose');
const { nutritionSubSchema, servingSubSchema } = require('./Food');
const { MEASUREMENT_UNITS } = require('../config/constants');

const ingredientEntrySchema = new mongoose.Schema(
  {
    foodId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Food',
      default: null,
    },
    foodName: { type: String, required: true, trim: true },
    foodSource: { type: String, default: 'custom' },
    externalId: { type: String, default: null },
    imageUrl: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: MEASUREMENT_UNITS, required: true, default: 'g' },
    resolvedGrams: { type: Number, default: null },
    baseQuantity: { type: Number, default: 100 },
    baseUnit: { type: String, enum: ['g', 'ml', 'serving'], default: 'g' },
    densityGPerMl: { type: Number, default: null },
    servingSizeGrams: { type: Number, default: null },
    servings: { type: [servingSubSchema], default: [] },
    nutritionPerBase: { type: nutritionSubSchema, required: true },
    calculatedNutrition: { type: nutritionSubSchema, required: true },
  },
  { _id: true }
);

const recipeSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Recipe name is required'],
      trim: true,
      maxlength: [140, 'Recipe name cannot exceed 140 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    servings: {
      type: Number,
      required: true,
      min: [0.25, 'Servings must be at least 0.25'],
      default: 1,
    },
    ingredients: {
      type: [ingredientEntrySchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'A recipe must contain at least one ingredient',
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
  },
  { timestamps: true }
);

recipeSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Recipe', recipeSchema);
module.exports.ingredientEntrySchema = ingredientEntrySchema;
