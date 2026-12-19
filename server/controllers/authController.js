const crypto = require('crypto');
const axios = require('axios');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { validateRegister, validateLogin } = require('../validators/schemas');
const { validateProfileMetrics } = require('../utils/goalCalculator');
const { sendPasswordResetEmail } = require('../services/emailService');

const signToken = (userId) =>
  jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const setAuthCookie = (res, token) => {
  res.cookie('nutritrack_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = validateRegister(req.body);

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const profile = req.body.profile ? validateProfileMetrics(req.body.profile) : undefined;
  let nutritionGoals;
  if (req.body.nutritionGoals && typeof req.body.nutritionGoals === 'object') {
    const allowed = ['calories', 'protein', 'carbs', 'fat', 'fibre', 'addedSugar', 'sodium', 'waterMl'];
    nutritionGoals = {};
    for (const k of allowed) {
      if (req.body.nutritionGoals[k] !== undefined) {
        const num = Number(req.body.nutritionGoals[k]);
        if (!Number.isFinite(num) || num < 0) {
          throw new AppError(`Goal for ${k} must be a non-negative number.`, 400, 'VALIDATION_ERROR');
        }
        nutritionGoals[k] = num;
      }
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'user',
    ...(profile ? { profile } : {}),
    ...(nutritionGoals ? { nutritionGoals } : {}),
  });

  const token = signToken(user._id);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    token,
    user: user.toSafeJSON(),
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = validateLogin(req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user._id);
  setAuthCookie(res, token);

  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
  });
});

exports.logout = asyncHandler(async (req, res) => {
  res.clearCookie('nutritrack_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
});

exports.getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }

  const neutralResponse = {
    success: true,
    message: 'If an account exists for this email, a reset link will be sent.',
  };

  const user = await User.findOne({ email });
  if (!user) {
    return res.json(neutralResponse);
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

  try {
    await sendPasswordResetEmail({ to: user.email, resetUrl });
  } catch (err) {
    console.error('Password reset email error:', err.message);
  }

  res.json(neutralResponse);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const rawToken = String(req.body?.token || '').trim();
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirmPassword || '');

  if (!rawToken) {
    throw new AppError('Reset token is required.', 400, 'INVALID_TOKEN');
  }
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
  }
  if (password !== confirmPassword) {
    throw new AppError('Passwords do not match.', 400, 'VALIDATION_ERROR');
  }

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new AppError('This password reset link is invalid or has expired.', 400, 'INVALID_OR_EXPIRED_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  res.json({
    success: true,
    message: 'Password has been reset successfully. You can now sign in.',
  });
});

exports.googleAuth = asyncHandler(async (req, res) => {
  const allowedAudiences = [
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_ANDROID_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  if (allowedAudiences.length === 0) {
    throw new AppError('Google sign-in is not configured on the server.', 503, 'GOOGLE_NOT_CONFIGURED');
  }

  const credential = String(req.body?.credential || '').trim();
  if (!credential) {
    throw new AppError('Google credential token is required.', 400, 'VALIDATION_ERROR');
  }

  let payload;
  try {
    const verifyRes = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
      params: { id_token: credential },
      timeout: 8000,
    });
    payload = verifyRes.data;
  } catch {
    throw new AppError('Unable to verify Google credential.', 401, 'INVALID_GOOGLE_TOKEN');
  }

  if (
    !allowedAudiences.includes(payload?.aud) ||
    payload?.email_verified !== 'true' ||
    !payload?.email ||
    !payload?.sub
  ) {
    throw new AppError('Google account verification failed.', 401, 'INVALID_GOOGLE_TOKEN');
  }

  const email = String(payload.email).trim().toLowerCase();
  const googleId = String(payload.sub);
  const name = String(payload.name || email.split('@')[0]).trim().slice(0, 80);

  let user = await User.findOne({ $or: [{ googleId }, { email }] });
  let isNewUser = false;

  if (!user) {
    user = await User.create({
      name,
      email,
      authProvider: 'google',
      googleId,
      role: 'user',
    });
    isNewUser = true;
  } else if (!user.googleId) {
    user.googleId = googleId;
    await user.save();
  }

  const token = signToken(user._id);
  setAuthCookie(res, token);

  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
    isNewUser,
  });
});
