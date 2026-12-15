const router = require('express').Router();
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const config = require('../config');
const { User } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const tokens = require('../services/tokens');
const { ApiError } = require('../utils');

// Stricter rate limit on login/register to slow down brute-force attacks
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.rateLimit.auth, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in 15 minutes.' } });

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72)
    .regex(/[A-Za-z]/, 'Password needs a letter').regex(/\d/, 'Password needs a number'),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) });

const session = async (res, user) => {
  await tokens.issueRefresh(res, user);
  return { accessToken: tokens.signAccess(user), user: user.toSafe() };
};

router.post('/register', authLimiter, validate(registerSchema), async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.findOne({ email })) throw new ApiError(409, 'That email is already registered');
  // Public sign-up ALWAYS creates a normal user. Only an admin can promote someone.
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'user' });
  res.status(201).json(await session(res, user));
});

router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
  // Same message for unknown email and wrong password (does not reveal which emails exist)
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) throw new ApiError(401, 'Wrong email or password');
  if (!user.active) throw new ApiError(403, 'This account has been disabled');
  res.json(await session(res, user));
});

router.post('/refresh', async (req, res) => {
  const user = await tokens.rotate(req, res);
  res.json({ accessToken: tokens.signAccess(user), user: user.toSafe() });
});

router.post('/logout', async (req, res) => {
  await tokens.revoke(req, res);
  res.json({ message: 'Logged out' });
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user.toSafe() }));

module.exports = router;
