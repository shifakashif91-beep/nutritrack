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

module.exports = {
  FOOD_CATEGORIES,
  MEASUREMENT_UNITS,
  NUTRIENT_KEYS,
  DEFAULT_NUTRITION_GOALS,
};
