export const FOOD_CATEGORIES = [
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

export const MEASUREMENT_UNITS = ['g', 'kg', 'mg', 'ml', 'l', 'cup', 'tbsp', 'tsp', 'piece', 'serving'] as const;

export const NUTRIENT_META = [
  { key: 'calories', label: 'Calories', unit: 'kcal', color: '#37C989' },
  { key: 'protein', label: 'Protein', unit: 'g', color: '#60A5FA' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: '#FBBF24' },
  { key: 'fat', label: 'Fat', unit: 'g', color: '#F472B6' },
  { key: 'saturatedFat', label: 'Saturated Fat', unit: 'g', color: '#FB7185' },
  { key: 'fibre', label: 'Fibre', unit: 'g', color: '#34D399' },
  { key: 'totalSugar', label: 'Total Sugar', unit: 'g', color: '#A78BFA' },
  { key: 'addedSugar', label: 'Added Sugar', unit: 'g', color: '#E879F9' },
  { key: 'sodium', label: 'Sodium', unit: 'mg', color: '#38BDF8' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', color: '#F59E0B' },
] as const;

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}
