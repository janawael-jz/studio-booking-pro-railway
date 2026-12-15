const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const { RefreshToken, User } = require('../models');
const { ApiError } = require('../utils');

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const COOKIE = 'rt';
const cookieOpts = () => ({
  httpOnly: true,                       // JavaScript cannot read it (protects against XSS theft)
  secure: config.isProd,                // HTTPS only in production
  sameSite: 'lax',                      // not sent on cross-site POSTs (CSRF protection)
  path: '/api/v1/auth',
  maxAge: config.refreshTtlMs,
});

const signAccess = user => jwt.sign({ sub: String(user._id), role: user.role }, config.jwtAccessSecret, { expiresIn: config.accessTtl });

async function issueRefresh(res, user, family = crypto.randomUUID()) {
  const raw = crypto.randomBytes(48).toString('hex');
  await RefreshToken.create({ user: user._id, tokenHash: sha256(raw), family, expiresAt: new Date(Date.now() + config.refreshTtlMs) });
  res.cookie(COOKIE, raw, cookieOpts());
}

// Refresh-token ROTATION: each refresh token works once. Using an old one again revokes the whole family.
async function rotate(req, res) {
  const raw = req.cookies && req.cookies[COOKIE];
  if (!raw) throw new ApiError(401, 'No session');
  const stored = await RefreshToken.findOne({ tokenHash: sha256(raw) });
  if (!stored) throw new ApiError(401, 'Invalid session');
  if (stored.revoked) {                                   // reuse detected -> possible theft
    await RefreshToken.updateMany({ family: stored.family }, { revoked: true });
    throw new ApiError(401, 'Session revoked, please log in again');
  }
  if (stored.expiresAt < new Date()) throw new ApiError(401, 'Session expired');
  const user = await User.findById(stored.user);
  if (!user || !user.active) throw new ApiError(401, 'Account not available');
  stored.revoked = true; await stored.save();
  await issueRefresh(res, user, stored.family);
  return user;
}

async function revoke(req, res) {
  const raw = req.cookies && req.cookies[COOKIE];
  if (raw) await RefreshToken.updateMany({ tokenHash: sha256(raw) }, { revoked: true });
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
}

module.exports = { signAccess, issueRefresh, rotate, revoke };
