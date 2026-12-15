const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Food = require('../models/Food');
const { searchCanadianNutrientFile } = require('../services/foodProviders/canadianNutrientFileProvider');

const BASIC_FOOD_QUERIES = [
  'chicken', 'turkey', 'egg', 'beef', 'lamb', 'fish', 'salmon', 'tuna', 'shrimp',
  'milk', 'yogurt', 'cheese', 'butter', 'cream',
  'rice', 'oats', 'bread', 'pasta', 'flour', 'cereal', 'quinoa', 'corn',
  'potato', 'sweet potato', 'tomato', 'onion', 'garlic', 'spinach', 'broccoli',
  'carrot', 'cucumber', 'lettuce', 'cabbage', 'peas', 'cauliflower', 'mushroom',
  'apple', 'banana', 'orange', 'mango', 'grape', 'strawberry', 'blueberry', 'watermelon', 'lemon',
  'lentil', 'chickpea', 'kidney bean', 'black bean', 'soybean', 'tofu',
  'almond', 'walnut', 'peanut', 'cashew', 'sunflower seed', 'chia',
  'olive oil', 'coconut oil', 'vegetable oil', 'ghee',
  'tea', 'coffee', 'orange juice', 'honey', 'sugar', 'chocolate', 'biscuit',
];

async function run() {
  await connectDB();

  let savedCount = 0;
  let skippedCount = 0;
  const targetTotal = 380;

  for (const query of BASIC_FOOD_QUERIES) {
    if (savedCount >= targetTotal) break;
    const res = await searchCanadianNutrientFile(query, 8);
    if (res.status !== 'ok') {
      console.warn(`Skipping "${query}": ${res.error}`);
      continue;
    }

    for (const item of res.items) {
      if (savedCount >= targetTotal) break;
      const exists = await Food.exists({ source: item.source, externalId: item.externalId });
      if (exists) {
        skippedCount += 1;
        continue;
      }
      await Food.create({
        name: item.name,
        brand: item.brand || '',
        category: item.category || 'Other',
        description: item.description || '',
        imageUrl: item.imageUrl || '',
        baseQuantity: item.baseQuantity || 100,
        baseUnit: item.baseUnit || 'g',
        nutritionPerBase: item.nutritionPerBase,
        densityGPerMl: item.densityGPerMl || null,
        servingSizeGrams: item.servingSizeGrams || null,
        servings: item.servings || [],
        source: item.source,
        externalId: String(item.externalId),
        owner: null,
        isPublic: true,
        isDemoData: false,
      });
      savedCount += 1;
    }
    console.log(`Fetched "${query}" -> total saved so far: ${savedCount}`);
  }

  const totalInDb = await Food.countDocuments({ isPublic: true });
  console.log(`Done! Added ${savedCount} new foods (${skippedCount} already existed). Total public foods in local MongoDB: ${totalInDb}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Offline food fetch failed:', err);
  process.exit(1);
});
