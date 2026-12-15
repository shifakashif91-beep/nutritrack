const FOOD_CATEGORIES = [
  'Grains',
  'Meat',
  'Poultry',
  'Seafood',
  'Dairy',
  'Fruits',
  'Vegetables',
  'Legumes',
  'Nuts and seeds',
  'Oils and fats',
  'Beverages',
  'Snacks',
  'Pakistani foods',
  'Other',
];

const MEASUREMENT_UNITS = [
  'g',
  'kg',
  'mg',
  'ml',
  'l',
  'cup',
  'tbsp',
  'tsp',
  'piece',
  'serving',
];

const NUTRIENT_KEYS = [
  'calories',
  'protein',
  'carbs',
  'fat',
  'saturatedFat',
  'fibre',
  'totalSugar',
  'addedSugar',
  'sodium',
  'cholesterol',
];

const DEFAULT_NUTRITION_GOALS = {
  calories: 2000,
  protein: 120,
  carbs: 250,
  fat: 65,
  fibre: 28,
  addedSugar: 36,
  sodium: 2300,
  waterMl: 2500,
};

// Configurable thresholds for when an estimated nutrient range is considered too wide
const RANGE_WIDE_THRESHOLDS = {
  calories: 250,
  protein: 15,
  carbs: 30,
  fat: 12,
  saturatedFat: 5,
  fibre: 6,
  totalSugar: 12,
  addedSugar: 10,
  sodium: 400,
  cholesterol: 80,
};

module.exports = {
  FOOD_CATEGORIES,
  MEASUREMENT_UNITS,
  NUTRIENT_KEYS,
  DEFAULT_NUTRITION_GOALS,
  RANGE_WIDE_THRESHOLDS,
};
