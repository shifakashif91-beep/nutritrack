const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const bcrypt = require('bcrypt');
const connectDB = require('../config/db');
const { FOOD_CATEGORIES } = require('../config/constants');
const Category = require('../models/Category');
const Food = require('../models/Food');
const User = require('../models/User');
const SEED_FOODS = require('./seedFoods');

async function seed() {
  await connectDB();

  // 1. Seed default categories
  for (const name of FOOD_CATEGORIES) {
    await Category.updateOne(
      { name },
      { $setOnInsert: { name, isDefault: true, description: `${name} food category` } },
      { upsert: true }
    );
  }
  console.log(`Seeded ${FOOD_CATEGORIES.length} food categories.`);

  // 2. Seed illustrative demo foods
  let addedCount = 0;
  for (const item of SEED_FOODS) {
    const existing = await Food.findOne({ name: item.name, source: 'seed' });
    if (!existing) {
      await Food.create({
        ...item,
        source: 'seed',
        owner: null,
        isPublic: true,
        isDemoData: true,
      });
      addedCount += 1;
    } else {
      existing.nutritionPerBase = item.nutritionPerBase;
      await existing.save();
    }
  }
  console.log(`Seeded ${addedCount} new demo foods (${SEED_FOODS.length} total in seed list).`);

  // 3. Seed an optional demo Admin account from env (never auto-promotes normal users)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@nutritrack.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminNutri123!';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await User.create({
      name: 'NutriTrack Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`Created seed Admin account: ${adminEmail}`);
  } else {
    console.log(`Admin account already exists: ${adminEmail}`);
  }

  console.log('Database seeding completed.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
