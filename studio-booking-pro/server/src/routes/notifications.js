const router = require('express').Router();
const { z } = require('zod');
const { Notification } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { ApiError, paginate } = require('../utils');

router.use(authenticate);
const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) });

router.get('/', validate(pageQuery, 'query'), async (req, res) => {
  const { page, limit } = req.query;
  const filter = { user: req.user._id };
  const [total, data, unread] = await Promise.all([
    Notification.countDocuments(filter),
    Notification.find(filter).sort('-createdAt').skip((page - 1) * limit).limit(limit),
    Notification.countDocuments({ ...filter, read: false }),
  ]);
  res.json({ ...paginate(data, total, page, limit), unread });
});

router.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: 'All marked as read' });
});

router.patch('/:id/read', async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true });
  if (!n) throw new ApiError(404, 'Notification not found');
  res.json(n);
});

module.exports = router;
