const router = require('express').Router();
const { z } = require('zod');
const { Review, Studio, Booking } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { ApiError, paginate, dateStr } = require('../utils');

const reviewBody = z.object({ rating: z.coerce.number().int().min(1, 'Rating must be 1-5').max(5, 'Rating must be 1-5'), comment: z.string().trim().max(500).optional().default('') });
const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(5) });

router.get('/studios/:id/reviews', validate(pageQuery, 'query'), async (req, res) => {
  const { page, limit } = req.query;
  const filter = { studio: req.params.id };
  const [total, data] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter).sort('-createdAt').skip((page - 1) * limit).limit(limit).populate('user', 'name'),
  ]);
  res.json(paginate(data, total, page, limit));
});

// A user can review a studio only after booking it (a confirmed booking on today or earlier). One review per user; posting again updates it.
router.post('/studios/:id/reviews', authenticate, validate(reviewBody), async (req, res) => {
  const studio = await Studio.findById(req.params.id);
  if (!studio) throw new ApiError(404, 'Studio not found');
  const used = await Booking.exists({ user: req.user._id, studio: studio._id, status: 'confirmed', date: { $lte: dateStr() } });
  if (!used) throw new ApiError(403, 'You can review a studio after you have used it');
  const review = await Review.findOneAndUpdate({ user: req.user._id, studio: studio._id },
    { rating: req.body.rating, comment: req.body.comment }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  await Review.refreshStudioRating(studio._id);
  res.status(201).json(review);
});

router.delete('/reviews/:id', authenticate, async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'Not your review');
  await review.deleteOne();
  await Review.refreshStudioRating(review.studio);
  res.json({ message: 'Review deleted' });
});

module.exports = router;
