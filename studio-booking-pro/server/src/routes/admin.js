const router = require('express').Router();
const { z } = require('zod');
const { Booking, Studio, User, Category } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { ApiError, paginate, addDays, escapeRegex } = require('../utils');

router.use(authenticate);

// ---- Dashboard analytics (staff + admin): aggregated metrics for the charts ----
router.get('/stats', requireRole('admin', 'staff'), async (req, res) => {
  const from = addDays(-13), to = addDays(6);
  const confirmed = { status: 'confirmed' };

  const [totalBookings, confirmedCount, cancelledCount, users, studios, revenueAgg, perDayAgg, perStudioAgg, perHourAgg] = await Promise.all([
    Booking.countDocuments(),
    Booking.countDocuments(confirmed),
    Booking.countDocuments({ status: 'cancelled' }),
    User.countDocuments(),
    Studio.countDocuments({ active: true }),
    Booking.aggregate([{ $match: confirmed }, { $group: { _id: null, total: { $sum: '$price' } } }]),
    Booking.aggregate([{ $match: { ...confirmed, date: { $gte: from, $lte: to } } }, { $group: { _id: '$date', bookings: { $sum: 1 }, revenue: { $sum: '$price' } } }]),
    Booking.aggregate([{ $match: confirmed }, { $group: { _id: '$studio', bookings: { $sum: 1 }, revenue: { $sum: '$price' } } }]),
    Booking.aggregate([{ $match: confirmed }, { $group: { _id: '$hour', bookings: { $sum: 1 } } }]),
  ]);

  // Fill days that have no bookings with 0 so the line chart has no gaps
  const dayMap = new Map(perDayAgg.map(d => [d._id, d]));
  const bookingsPerDay = [];
  for (let i = -13; i <= 6; i++) { const date = addDays(i); const d = dayMap.get(date); bookingsPerDay.push({ date, bookings: d ? d.bookings : 0, revenue: d ? d.revenue : 0 }); }

  const studioDocs = await Studio.find({ _id: { $in: perStudioAgg.map(s => s._id) } }, 'name category');
  const cats = new Map((await Category.find()).map(c => [String(c._id), c.name]));
  const byId = new Map(studioDocs.map(s => [String(s._id), s]));
  const revenueByStudio = perStudioAgg.map(s => ({ studio: byId.get(String(s._id))?.name || 'Deleted', bookings: s.bookings, revenue: s.revenue }))
    .sort((a, b) => b.revenue - a.revenue);
  const catTotals = {};
  perStudioAgg.forEach(s => { const c = cats.get(String(byId.get(String(s._id))?.category)) || 'Other'; catTotals[c] = (catTotals[c] || 0) + s.bookings; });
  const bookingsByCategory = Object.entries(catTotals).map(([category, bookings]) => ({ category, bookings }));
  const peakHours = perHourAgg.map(h => ({ hour: h._id, bookings: h.bookings })).sort((a, b) => a.hour - b.hour);

  res.json({
    totals: { bookings: totalBookings, confirmed: confirmedCount, cancelled: cancelledCount, users, studios, revenue: revenueAgg[0] ? revenueAgg[0].total : 0 },
    bookingsPerDay, revenueByStudio, bookingsByCategory, peakHours,
  });
});

// ---- User management (admin only) ----
const userList = z.object({
  q: z.string().trim().max(60).optional(), role: z.enum(['admin', 'staff', 'user']).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(10),
});
router.get('/users', requireRole('admin'), validate(userList, 'query'), async (req, res) => {
  const { q, role, page, limit } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (q) { const rx = { $regex: escapeRegex(q), $options: 'i' }; filter.$or = [{ name: rx }, { email: rx }]; }
  const [total, data] = await Promise.all([User.countDocuments(filter), User.find(filter).sort('name').skip((page - 1) * limit).limit(limit)]);
  res.json(paginate(data.map(u => u.toSafe()), total, page, limit));
});

const userPatch = z.object({ role: z.enum(['admin', 'staff', 'user']).optional(), active: z.boolean().optional() })
  .refine(v => v.role !== undefined || v.active !== undefined, 'Nothing to update');
router.patch('/users/:id', requireRole('admin'), validate(userPatch), async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot change your own role or status');
  const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!user) throw new ApiError(404, 'User not found');
  res.json(user.toSafe());
});

module.exports = router;
