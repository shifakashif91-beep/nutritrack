const AppError = require('./AppError');

const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const VALID_GOALS = ['maintain', 'cut', 'bulk'];
const VALID_SEX = ['male', 'female'];

function validateProfileMetrics(profile = {}) {
  const cleaned = {};

  if (profile.age !== undefined && profile.age !== '' && profile.age !== null) {
    const age = Number(profile.age);
    if (!Number.isFinite(age) || age < 10 || age > 120) {
      throw new AppError('Age must be between 10 and 120 years.', 400, 'VALIDATION_ERROR');
    }
    cleaned.age = Math.round(age);
  }

  if (profile.heightCm !== undefined && profile.heightCm !== '' && profile.heightCm !== null) {
    const heightCm = Number(profile.heightCm);
    if (!Number.isFinite(heightCm) || heightCm < 50 || heightCm > 280) {
      throw new AppError('Height must be between 50 and 280 cm.', 400, 'VALIDATION_ERROR');
    }
    cleaned.heightCm = Math.round(heightCm * 10) / 10;
  }

  if (profile.weightKg !== undefined && profile.weightKg !== '' && profile.weightKg !== null) {
    const weightKg = Number(profile.weightKg);
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) {
      throw new AppError('Weight must be between 20 and 400 kg.', 400, 'VALIDATION_ERROR');
    }
    cleaned.weightKg = Math.round(weightKg * 10) / 10;
  }

  if (profile.sex !== undefined && profile.sex !== '' && profile.sex !== null) {
    if (!VALID_SEX.includes(profile.sex)) {
      throw new AppError('Sex must be male, female, or skipped.', 400, 'VALIDATION_ERROR');
    }
    cleaned.sex = profile.sex;
  } else if (profile.sex === '' || profile.sex === null) {
    cleaned.sex = null;
  }

  if (profile.activityLevel !== undefined) {
    if (!ACTIVITY_FACTORS[profile.activityLevel]) {
      throw new AppError('Invalid activity level.', 400, 'VALIDATION_ERROR');
    }
    cleaned.activityLevel = profile.activityLevel;
  }

  if (profile.goalType !== undefined) {
    if (!VALID_GOALS.includes(profile.goalType)) {
      throw new AppError('Goal must be maintain, cut, or bulk.', 400, 'VALIDATION_ERROR');
    }
    cleaned.goalType = profile.goalType;
  }

  if (profile.hasHealthConsiderations !== undefined) {
    cleaned.hasHealthConsiderations = Boolean(profile.hasHealthConsiderations);
  }

  return cleaned;
}

function calculateGoalRecommendations(rawProfile = {}) {
  const profile = validateProfileMetrics(rawProfile);
  const { age, heightCm, weightKg, sex = null, activityLevel = 'moderate', goalType = 'maintain', hasHealthConsiderations = false } = profile;

  if (!age || !heightCm || !weightKg) {
    return {
      ready: false,
      message: 'Enter age, height, and weight to calculate personalized BMR and nutrition target estimates.',
    };
  }

  const factor = ACTIVITY_FACTORS[activityLevel] || ACTIVITY_FACTORS.moderate;
  const baseBmr = 10 * weightKg + 6.25 * heightCm - 5 * age;

  let bmrLow;
  let bmrHigh;
  let isEstimateRange = false;

  if (sex === 'male') {
    bmrLow = Math.round(baseBmr + 5);
    bmrHigh = bmrLow;
  } else if (sex === 'female') {
    bmrLow = Math.round(baseBmr - 161);
    bmrHigh = bmrLow;
  } else {
    bmrLow = Math.round(baseBmr - 161);
    bmrHigh = Math.round(baseBmr + 5);
    isEstimateRange = true;
  }

  const maintenanceLow = Math.round(bmrLow * factor);
  const maintenanceHigh = Math.round(bmrHigh * factor);
  const maintenanceMid = Math.round((maintenanceLow + maintenanceHigh) / 2);

  const cautionRequired = age < 18 || Boolean(hasHealthConsiderations);
  let targetCalories = maintenanceMid;
  let adjustmentNote = 'Set around estimated daily maintenance calories.';

  if (cautionRequired) {
    targetCalories = maintenanceMid;
    adjustmentNote =
      'Because you are under 18 or noted a health consideration, NutriTrack does not automatically prescribe a weight-loss deficit or bulking surplus. Please consult a healthcare professional for personalized guidance.';
  } else if (goalType === 'cut') {
    targetCalories = Math.max(1200, maintenanceMid - 400);
    adjustmentNote = 'Includes a moderate ~400 kcal/day deficit from estimated maintenance.';
  } else if (goalType === 'bulk') {
    targetCalories = maintenanceMid + 300;
    adjustmentNote = 'Includes a moderate ~300 kcal/day surplus above estimated maintenance.';
  }

  const proteinPerKg = goalType === 'maintain' ? 1.2 : 1.6;
  const protein = Math.round(weightKg * proteinPerKg);
  const fat = Math.round((targetCalories * 0.25) / 9);
  const remainingKcal = Math.max(0, targetCalories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingKcal / 4);
  const fibre = Math.round((targetCalories / 1000) * 14);
  const waterMl = Math.round(weightKg * 35);

  return {
    ready: true,
    isEstimateRange,
    cautionRequired,
    bmr: { low: bmrLow, high: bmrHigh, estimate: Math.round((bmrLow + bmrHigh) / 2) },
    maintenance: { low: maintenanceLow, high: maintenanceHigh, estimate: maintenanceMid },
    recommendedGoals: {
      calories: targetCalories,
      protein,
      carbs,
      fat,
      fibre,
      addedSugar: 36,
      sodium: 2300,
      waterMl,
    },
    explanation: `Estimated using the Mifflin-St Jeor equation (${sex ? sex : 'sex skipped — shown as a range'}) multiplied by your ${activityLevel.replace('_', ' ')} activity factor (${factor}×). ${adjustmentNote}`,
    disclaimer: 'These targets are general estimates, not medical advice.',
  };
}

function checkCustomGoalWarnings(goals = {}) {
  const warnings = [];
  const cal = Number(goals.calories);
  const pro = Number(goals.protein);
  const fat = Number(goals.fat);
  if (Number.isFinite(cal) && (cal < 1200 || cal > 5000)) {
    warnings.push(`Calories (${cal} kcal) is unusually ${cal < 1200 ? 'low' : 'high'}.`);
  }
  if (Number.isFinite(pro) && (pro < 30 || pro > 350)) {
    warnings.push(`Protein (${pro} g) is unusually ${pro < 30 ? 'low' : 'high'}.`);
  }
  if (Number.isFinite(fat) && (fat < 20 || fat > 200)) {
    warnings.push(`Fat (${fat} g) is unusually ${fat < 20 ? 'low' : 'high'}.`);
  }
  return warnings;
}

module.exports = {
  ACTIVITY_FACTORS,
  validateProfileMetrics,
  calculateGoalRecommendations,
  checkCustomGoalWarnings,
};
