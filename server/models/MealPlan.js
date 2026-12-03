const mongoose = require('mongoose');
const { nutritionSubSchema } = require('./Food');
const { ingredientEntrySchema } = require('./Recipe');

const plannedMealItemSchema = new mongoose.Schema(
  {
    mealName: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, default: 'Lunch' },
    recipeRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe', default: null },
    servings: { type: Number, default: 1, min: 0.25 },
    servingsConsumed: { type: Number, default: 1, min: 0.1 },
    ingredients: { type: [ingredientEntrySchema], default: [] },
    totalNutrition: { type: nutritionSubSchema, required: true },
    perServingNutrition: { type: nutritionSubSchema, required: true },
    loggedNutrition: { type: nutritionSubSchema, required: true },
    isLoggedToDay: { type: Boolean, default: false },
    loggedMealId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meal', default: null },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const mealPlanSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format'],
    },
    plannedMeals: {
      type: [plannedMealItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

mealPlanSchema.index({ owner: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('MealPlan', mealPlanSchema);
