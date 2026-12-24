const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../services/tokenService');

async function authenticate(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication required');

  let payload;
  try {
    payload = verifyToken(token);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) throw new AppError(401, 'Invalid or expired token');
    throw error;
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isMobileVerified || user.tokenVersion !== payload.tv) {
    throw new AppError(401, 'Invalid or expired token');
  }
  req.user = user;
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw new AppError(403, 'You do not have permission to perform this action');
  }
  next();
};

module.exports = { authenticate, requireRole };
