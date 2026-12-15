const router = require('express').Router();
const { z } = require('zod');
const config = require('../config');
const { Studio, Category, Booking, Review } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { saveImage } = require('../services/storage');
const { ApiError, escapeRegex, paginate, isValidDate, dateStr } = require('../utils');

const oid = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const listQuery = z.object({
  category: oid.optional(), q: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(), maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['name', 'price_asc', 'price_desc', 'rating']).default('name'),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(9),
});
const studioBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  category: oid,
  description: z.string().trim().max(600).optional().default(''),
  pricePerHour: z.coerce.number({ invalid_type_error: 'Price must be a number' }).min(0, 'Price cannot be negative').max(100000),
  amenities: z.array(oid).max(20).optional().default([]),
  managers: z.array(oid).max(10).optional(),
  active: z.boolean().optional(),
});
const SORTS = { name: { name: 1 }, price_asc: { pricePerHour: 1 }, price_desc: { pricePerHour: -1 }, rating: { ratingAvg: -1, ratingCount: -1 } };
const populate = q => q.populate('category', 'name').populate('amenities', 'name');

// Public: browse studios with filtering, sorting and SERVER-SIDE pagination
router.get('/', validate(listQuery, 'query'), async (req, res) => {
  const { category, q, minPrice, maxPrice, sort, page, limit } = req.query;
  const filter = { active: true };
  if (category) filter.category = category;
  if (q) filter.name = { $regex: escapeRegex(q), $options: 'i' };
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerHour = {};
    if (minPrice !== undefined) filter.pricePerHour.$gte = minPrice;
    if (maxPrice !== undefined) filter.pricePerHour.$lte = maxPrice;
  }
  const [total, data] = await Promise.all([
    Studio.countDocuments(filter),
    populate(Studio.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit)),
  ]);
  res.json(paginate(data, total, page, limit));
});

// Staff/admin: includes inactive studios
router.get('/manage/all', authenticate, requireRole('admin', 'staff'), async (req, res) => {
  res.json(await populate(Studio.find().sort('name')));
});

router.get('/:id', async (req, res) => {
  const studio = await populate(Studio.findById(req.params.id)).populate('managers', 'name');
  if (!studio) throw new ApiError(404, 'Studio not found');
  res.json(studio);
});

// Public: which one-hour slots are free on a date
router.get('/:id/slots', async (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) throw new ApiError(400, 'date must be YYYY-MM-DD');
  const studio = await Studio.findById(req.params.id);
  if (!studio) throw new ApiError(404, 'Studio not found');
  const taken = new Set((await Booking.find({ studio: studio._id, date, status: 'confirmed' }, 'hour')).map(b => b.hour));
  const now = new Date();
  const slots = [];
  for (let h = config.hours.first; h <= config.hours.last; h++) {
    const past = date < dateStr(now) || (date === dateStr(now) && h <= now.getHours());
    slots.push({ hour: h, available: !taken.has(h) && !past, booked: taken.has(h), past });
  }
  res.json({ studio: { id: studio._id, name: studio.name, pricePerHour: studio.pricePerHour }, date, slots });
});

router.post('/', authenticate, requireRole('admin', 'staff'), validate(studioBody), async (req, res) => {
  if (!(await Category.exists({ _id: req.body.category }))) throw new ApiError(400, 'Category does not exist');
  const studio = await Studio.create(req.body);
  res.status(201).json(await populate(Studio.findById(studio._id)));
});

router.put('/:id', authenticate, requireRole('admin', 'staff'), validate(studioBody), async (req, res) => {
  if (!(await Category.exists({ _id: req.body.category }))) throw new ApiError(400, 'Category does not exist');
  const studio = await populate(Studio.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }));
  if (!studio) throw new ApiError(404, 'Studio not found');
  res.json(studio);
});

// Cloud file upload (Cloudinary when configured, local disk otherwise)
router.post('/:id/image', authenticate, requireRole('admin', 'staff'), upload, async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose an image file');
  const studio = await Studio.findById(req.params.id);
  if (!studio) throw new ApiError(404, 'Studio not found');
  studio.imageUrl = await saveImage(req.file);
  await studio.save();
  res.json({ imageUrl: studio.imageUrl });
});

// Admin only. Studios with bookings are deactivated (kept for history) instead of deleted.
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  const studio = await Studio.findById(req.params.id);
  if (!studio) throw new ApiError(404, 'Studio not found');
  if (await Booking.exists({ studio: studio._id })) { studio.active = false; await studio.save(); return res.json({ message: 'Studio deactivated (it has bookings)' }); }
  await Review.deleteMany({ studio: studio._id });
  await studio.deleteOne();
  res.json({ message: 'Studio deleted' });
});

module.exports = router;
