const mongoose = require('mongoose');

const nutritionSubSchema = new mongoose.Schema(
  {
    calories: { type: Number, default: 0, min: 0 },
    protein: { type: Number, default: 0, min: 0 },
    carbs: { type: Number, default: 0, min: 0 },
    fat: { type: Number, default: 0, min: 0 },
    saturatedFat: { type: Number, default: 0, min: 0 },
    fibre: { type: Number, default: 0, min: 0 },
    totalSugar: { type: Number, default: 0, min: 0 },
    addedSugar: { type: Number, default: null, min: 0 },
    sodium: { type: Number, default: 0, min: 0 },
    cholesterol: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const servingSubSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    unit: {
      type: String,
      enum: ['cup', 'tbsp', 'tsp', 'piece', 'serving', 'g', 'ml'],
      required: true,
    },
    quantityInUnit: { type: Number, default: 1, min: 0.01 },
    weightGrams: { type: Number, default: null, min: 0 },
    volumeMl: { type: Number, default: null, min: 0 },
  },
  { _id: false }
);

const foodSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
      maxlength: [140, 'Food name cannot exceed 140 characters'],
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Other',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    baseQuantity: {
      type: Number,
      required: true,
      min: [0.01, 'Base quantity must be greater than 0'],
      default: 100,
    },
    baseUnit: {
      type: String,
      enum: ['g', 'ml', 'serving'],
      default: 'g',
    },
    nutritionPerBase: {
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
    densityGPerMl: {
      type: Number,
      min: 0.05,
      max: 5,
      default: null,
    },
    servingSizeGrams: {
      type: Number,
      min: 0,
      default: null,
    },
    servings: {
      type: [servingSubSchema],
      default: [],
    },
    source: {
      type: String,
      enum: ['seed', 'custom', 'openfoodfacts', 'usda', 'cnf', 'apininjas', 'admin'],
      required: true,
      default: 'custom',
    },
    externalId: {
      type: String,
      trim: true,
      default: null,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

foodSchema.index({ name: 'text', brand: 'text', category: 'text' });
foodSchema.index({ owner: 1, isPublic: 1 });
foodSchema.index({ source: 1, externalId: 1 }, { sparse: true });
foodSchema.index({ category: 1, isPublic: 1 });

module.exports = mongoose.model('Food', foodSchema);
module.exports.nutritionSubSchema = nutritionSubSchema;
module.exports.servingSubSchema = servingSubSchema;
