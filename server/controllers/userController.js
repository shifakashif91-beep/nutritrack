const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getProfile = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, email, heightCm, weightKg, age, preferredUnitSystem } = req.body;
  const user = await User.findById(req.user._id);

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      throw new AppError('Name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    user.name = trimmed;
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      throw new AppError('Invalid email format.', 400, 'VALIDATION_ERROR');
    }
    if (normalizedEmail !== user.email) {
      const taken = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (taken) throw new AppError('That email is already in use.', 409, 'EMAIL_EXISTS');
      user.email = normalizedEmail;
    }
  }

  if (heightCm !== undefined) user.profile.heightCm = heightCm === '' || heightCm === null ? null : Number(heightCm);
  if (weightKg !== undefined) user.profile.weightKg = weightKg === '' || weightKg === null ? null : Number(weightKg);
  if (age !== undefined) user.profile.age = age === '' || age === null ? null : Number(age);
  if (preferredUnitSystem && ['metric', 'imperial'].includes(preferredUnitSystem)) {
    user.profile.preferredUnitSystem = preferredUnitSystem;
  }

  await user.save();

  res.json({
    success: true,
    user: user.toSafeJSON(),
  });
});

exports.updateGoals = asyncHandler(async (req, res) => {
  const allowedKeys = ['calories', 'protein', 'carbs', 'fat', 'fibre', 'addedSugar', 'sodium', 'waterMl'];
  const user = await User.findById(req.user._id);

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      const num = Number(req.body[key]);
      if (!Number.isFinite(num) || num < 0) {
        throw new AppError(`Goal for ${key} must be a non-negative number.`, 400, 'VALIDATION_ERROR');
      }
      user.nutritionGoals[key] = num;
    }
  }

  await user.save();

  res.json({
    success: true,
    nutritionGoals: user.nutritionGoals,
    user: user.toSafeJSON(),
  });
});
