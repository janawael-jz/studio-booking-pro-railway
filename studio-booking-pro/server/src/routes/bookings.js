const router = require('express').Router();
const { z } = require('zod');
const config = require('../config');
const { Booking, Studio, User } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { notify } = require('../services/notify');
const socket = require('../services/socket');
const { ApiError, paginate, dateStr, startOf, isValidDate, escapeRegex } = require('../utils');

router.use(authenticate);

const oid = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const dateField = z.string().refine(isValidDate, 'Date must be YYYY-MM-DD');
const createBody = z.object({
  studioId: oid, date: dateField,
  hour: z.coerce.number().int().min(config.hours.first, `Pick a time from ${config.hours.first}:00`).max(config.hours.last, `Last slot is ${config.hours.last}:00`),
});
const listQuery = z.object({
  status: z.enum(['confirmed', 'cancelled']).optional(), studio: oid.optional(),
  from: dateField.optional(), to: dateField.optional(), q: z.string().trim().max(60).optional(),
  sort: z.enum(['date_desc', 'date_asc', 'price_desc']).default('date_desc'),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(10),
});
const SORTS = { date_desc: { date: -1, hour: -1 }, date_asc: { date: 1, hour: 1 }, price_desc: { price: -1 } };
const view = q => q.populate('studio', 'name pricePerHour').populate('user', 'name email');

// Builds a MongoDB filter from the query-string (multi-criteria filtering)
async function buildFilter(query, base = {}) {
  const filter = { ...base };
  if (query.status) filter.status = query.status;
  if (query.studio) filter.studio = query.studio;
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = query.from;
    if (query.to) filter.date.$lte = query.to;
  }
  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: 'i' };
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }, '_id');
    filter.user = { $in: users.map(u => u._id) };
  }
  return filter;
}

async function staffToNotify(studio) {
  const admins = await User.find({ role: 'admin', active: true }, '_id');
  return [...admins.map(a => a._id), ...(studio.managers || [])];
}

// ---- Create booking ----
router.post('/', validate(createBody), async (req, res) => {
  const { studioId, date, hour } = req.body;
  const studio = await Studio.findById(studioId);
  if (!studio || !studio.active) throw new ApiError(404, 'Studio not found');
  if (date < dateStr()) throw new ApiError(400, 'You cannot book a date in the past');
  if (startOf(date, hour) <= new Date()) throw new ApiError(400, 'That time has already started');

  let booking;
  try {
    booking = await Booking.create({ user: req.user._id, studio: studio._id, date, hour, price: studio.pricePerHour,
      slotKey: Booking.activeKey(studio._id, date, hour) });
  } catch (e) {
    // Two people clicking at the same moment: the UNIQUE index on slotKey guarantees only one wins
    if (e.code === 11000) throw new ApiError(409, 'That slot is already booked. Pick another time.');
    throw e;
  }
  const hh = String(hour).padStart(2, '0');
  await notify(await staffToNotify(studio), { type: 'booking_created', booking: booking._id,
    message: `${req.user.name} booked ${studio.name} on ${date} at ${hh}:00` });
  socket.emitToStudio(studio._id, 'slot:update', { studioId: String(studio._id), date, hour, available: false });
  res.status(201).json(await view(Booking.findById(booking._id)));
});

// ---- My bookings ----
router.get('/mine', validate(listQuery, 'query'), async (req, res) => {
  const { page, limit, sort } = req.query;
  const filter = await buildFilter({ ...req.query, q: undefined }, { user: req.user._id });
  const [total, data] = await Promise.all([
    Booking.countDocuments(filter),
    view(Booking.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit)),
  ]);
  res.json(paginate(data, total, page, limit));
});

// ---- Staff/Admin: all bookings (filters + pagination) ----
router.get('/', requireRole('admin', 'staff'), validate(listQuery, 'query'), async (req, res) => {
  const { page, limit, sort } = req.query;
  const filter = await buildFilter(req.query);
  const [total, data] = await Promise.all([
    Booking.countDocuments(filter),
    view(Booking.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit)),
  ]);
  res.json(paginate(data, total, page, limit));
});

// ---- Staff/Admin: CSV report export ----
const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;          // blocks spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};
router.get('/export/csv', requireRole('admin', 'staff'), validate(listQuery, 'query'), async (req, res) => {
  const filter = await buildFilter(req.query);
  const rows = await view(Booking.find(filter).sort(SORTS[req.query.sort]).limit(5000));
  const lines = [['Booking ID', 'Studio', 'User', 'Email', 'Date', 'Hour', 'Status', 'Price'].join(',')];
  rows.forEach(b => lines.push([b._id, b.studio && b.studio.name, b.user && b.user.name, b.user && b.user.email, b.date, b.hour, b.status, b.price].map(csvCell).join(',')));
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', 'attachment; filename="bookings.csv"').send(lines.join('\n'));
});

// ---- Cancel ----
router.patch('/:id/cancel', async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('studio', 'name managers').populate('user', 'name');
  if (!booking) throw new ApiError(404, 'Booking not found');
  const isOwner = String(booking.user._id) === String(req.user._id);
  const isStaff = req.user.role === 'admin' || req.user.role === 'staff';
  if (!isOwner && !isStaff) throw new ApiError(403, 'This is not your booking');
  if (booking.status === 'cancelled') throw new ApiError(400, 'Booking is already cancelled');
  if (startOf(booking.date, booking.hour) <= new Date()) throw new ApiError(400, 'Past bookings cannot be cancelled');

  booking.status = 'cancelled'; booking.cancelledBy = req.user._id;
  booking.slotKey = booking.cancelledKey();           // frees the slot for someone else
  await booking.save();

  const hh = String(booking.hour).padStart(2, '0');
  const text = `${booking.studio.name} on ${booking.date} at ${hh}:00`;
  if (isOwner) await notify(await staffToNotify(booking.studio), { type: 'booking_cancelled', booking: booking._id, message: `${booking.user.name} cancelled ${text}` });
  else await notify([booking.user._id], { type: 'booking_cancelled', booking: booking._id, message: `Your booking for ${text} was cancelled by staff` });
  socket.emitToStudio(booking.studio._id, 'slot:update', { studioId: String(booking.studio._id), date: booking.date, hour: booking.hour, available: true });
  res.json({ message: 'Booking cancelled', booking });
});

module.exports = router;
