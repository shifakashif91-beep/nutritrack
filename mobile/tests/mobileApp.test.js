const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('mobile translations cover English and Urdu keys', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/i18n/translations.ts'), 'utf8');
  assert.match(src, /appName:\s*'NutriTrack'/);
  assert.match(src, /appName:\s*'نیوٹری ٹریک'/);
  assert.match(src, /unlockApp:/);
});

test('mobile app.json configures dark theme, permissions, and plugins', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
  assert.equal(appJson.expo.userInterfaceStyle, 'dark');
  assert.ok(appJson.expo.android.permissions.includes('CAMERA'));
  assert.ok(appJson.expo.android.permissions.includes('USE_BIOMETRIC'));
  assert.ok(appJson.expo.plugins.includes('expo-secure-store'));
  assert.ok(appJson.expo.plugins.includes('expo-camera'));
});

test('all required mobile routes and tabs exist', () => {
  const requiredFiles = [
    '../app/_layout.tsx',
    '../app/(auth)/login.tsx',
    '../app/(auth)/register.tsx',
    '../app/(auth)/forgot-password.tsx',
    '../app/(auth)/reset-password.tsx',
    '../app/(tabs)/_layout.tsx',
    '../app/(tabs)/index.tsx',
    '../app/(tabs)/diary.tsx',
    '../app/(tabs)/add.tsx',
    '../app/(tabs)/ai.tsx',
    '../app/(tabs)/profile.tsx',
    '../app/calculator.tsx',
    '../app/barcode.tsx',
    '../app/ai-photo.tsx',
    '../app/foods.tsx',
    '../app/ingredients.tsx',
    '../app/recipes.tsx',
    '../app/planner.tsx',
    '../app/shopping-list.tsx',
    '../app/water.tsx',
    '../app/weight.tsx',
    '../app/compare.tsx',
    '../app/reports.tsx',
    '../app/notifications.tsx',
    '../app/settings.tsx',
    '../app/support.tsx',
    '../app/admin.tsx',
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(__dirname, rel)), `Missing route: ${rel}`);
  }
});
