const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../models');
const { ApiError } = require('../utils');

// Verifies the Bearer access token and loads the user. Applied on the BACKEND, so hiding buttons in the UI is never the only protection.
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'Please log in first');
  let payload;
  try { payload = jwt.verify(token, config.jwtAccessSecret); }
  catch (e) { throw new ApiError(401, e.name === 'TokenExpiredError' ? 'Session expired' : 'Invalid token'); }
  const user = await User.findById(payload.sub);
  if (!user || !user.active) throw new ApiError(401, 'Account not available');
  req.user = user;
  next();
}

// Role-based access control middleware: requireRole('admin','staff')
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) throw new ApiError(401, 'Please log in first');
  if (!roles.includes(req.user.role)) throw new ApiError(403, 'You do not have permission to do this');
  next();
};

module.exports = { authenticate, requireRole };
