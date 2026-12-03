const AppError = require('../utils/AppError');
const { MEASUREMENT_UNITS } = require('../config/constants');

const isValidDateStr = (val) => typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);

const requireFields = (obj, fields) => {
  const missing = fields.filter((f) => obj[f] === undefined || obj[f] === null || obj[f] === '');
  if (missing.length > 0) {
    throw new AppError(`Missing required fields: ${missing.join(', ')}`, 400, 'VALIDATION_ERROR');
  }
};

const validateRegister = (body) => {
  requireFields(body, ['name', 'email', 'password', 'confirmPassword']);
  const name = String(body.name).trim();
  const email = String(body.email).trim().toLowerCase();
  const { password, confirmPassword } = body;

  if (name.length < 2 || name.length > 80) {
    throw new AppError('Name must be between 2 and 80 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
  }
  if (password !== confirmPassword) {
    throw new AppError('Passwords do not match.', 400, 'VALIDATION_ERROR');
  }
  return { name, email, password };
};

const validateLogin = (body) => {
  requireFields(body, ['email', 'password']);
  return {
    email: String(body.email).trim().toLowerCase(),
    password: String(body.password),
  };
};

const validateFoodInput = (body) => {
  requireFields(body, ['name', 'nutritionPerBase']);
  const baseQuantity = Number(body.baseQuantity ?? 100);
  if (!Number.isFinite(baseQuantity) || baseQuantity <= 0) {
    throw new AppError('Base quantity must be greater than 0.', 400, 'VALIDATION_ERROR');
  }
  const baseUnit = body.baseUnit || 'g';
  if (!['g', 'ml', 'serving'].includes(baseUnit)) {
    throw new AppError('Base unit must be g, ml, or serving.', 400, 'VALIDATION_ERROR');
  }
  return {
    name: String(body.name).trim(),
    brand: String(body.brand || '').trim(),
    category: String(body.category || 'Other').trim(),
    description: String(body.description || '').trim(),
    imageUrl: String(body.imageUrl || '').trim(),
    baseQuantity,
    baseUnit,
    nutritionPerBase: body.nutritionPerBase,
    densityGPerMl: body.densityGPerMl ? Number(body.densityGPerMl) : null,
    servingSizeGrams: body.servingSizeGrams ? Number(body.servingSizeGrams) : null,
    servings: Array.isArray(body.servings) ? body.servings : [],
  };
};

const validateIngredientsArray = (ingredients) => {
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    throw new AppError('At least one ingredient is required.', 400, 'VALIDATION_ERROR');
  }
  for (const item of ingredients) {
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty < 0) {
      throw new AppError(`Invalid quantity for ingredient "${item.foodName || 'Unknown'}".`, 400, 'VALIDATION_ERROR');
    }
    if (!MEASUREMENT_UNITS.includes(item.unit)) {
      throw new AppError(`Unsupported unit "${item.unit}" for "${item.foodName || 'Unknown'}".`, 400, 'VALIDATION_ERROR');
    }
  }
};

module.exports = {
  isValidDateStr,
  requireFields,
  validateRegister,
  validateLogin,
  validateFoodInput,
  validateIngredientsArray,
};
