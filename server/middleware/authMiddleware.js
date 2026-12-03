const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be defined in production environment');
    }
    return 'nutritrack_dev_only_fallback_secret_change_me';
  }
  return process.env.JWT_SECRET;
};

const protect = async (req, res, next) => {
  try {
    let token = req.cookies?.nutritrack_token || null;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError('User account no longer exists.', 401, 'UNAUTHORIZED'));
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please log in again.', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN'));
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.nutritrack_token || null;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id);
      if (user) req.user = user;
    }
  } catch (_) {
    // Proceed unauthenticated for optional public routes
  }
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin privileges required to access this resource.', 403, 'FORBIDDEN'));
  }
  next();
};

module.exports = {
  getJwtSecret,
  protect,
  optionalAuth,
  requireAdmin,
};
