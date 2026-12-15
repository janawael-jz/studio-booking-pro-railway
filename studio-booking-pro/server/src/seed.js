// Realistic demo data: 3 roles, categories, amenities, 8 studios, ~60 bookings over 3 weeks, reviews.
const bcrypt = require('bcryptjs');
const { mongoose, connect } = require('./db');
const { User, Category, Amenity, Studio, Booking, Review, Notification, RefreshToken } = require('./models');
const { addDays } = require('./utils');

const DEMO = [
  { name: 'Admin', email: 'admin@studio.com', password: 'Admin@123', role: 'admin' },
  { name: 'Staff Member', email: 'staff@studio.com', password: 'Staff@123', role: 'staff' },
  { name: 'Test User', email: 'user@studio.com', password: 'User@123', role: 'user' },
];

async function seed({ reset = false } = {}) {
  if (reset) await Promise.all([User, Category, Amenity, Studio, Booking, Review, Notification, RefreshToken].map(m => m.deleteMany({})));
  if (await User.countDocuments()) return false;

  const users = [];
  for (const u of DEMO) users.push(await User.create({ name: u.name, email: u.email, role: u.role, passwordHash: await bcrypt.hash(u.password, 10) }));
  const extraNames = ['Omar Hassan', 'Salma Adel', 'Youssef Nabil', 'Mariam Samir', 'Karim Fathy', 'Nour Ashraf'];
  const extra = [];
  for (const [i, n] of extraNames.entries()) extra.push(await User.create({ name: n, email: `member${i + 1}@example.com`, passwordHash: await bcrypt.hash('Member@123', 10) }));
  const [admin, staff, testUser] = users;
  const members = [testUser, ...extra];

  const cats = {}; for (const n of ['Dance', 'Music', 'Football', 'Basketball', 'Tennis']) cats[n] = await Category.create({ name: n });
  const am = {}; for (const n of ['Showers', 'Floodlights', 'Sound system', 'Mirrors', 'Parking', 'Equipment rental', 'Air conditioning']) am[n] = await Amenity.create({ name: n });

  const defs = [
    ['Dance Studio A', 'Dance', 'Sprung floor with full-wall mirrors and a sound system.', 120, ['Mirrors', 'Sound system', 'Air conditioning']],
    ['Dance Studio B', 'Dance', 'Smaller studio for classes up to 12 people.', 90, ['Mirrors', 'Air conditioning']],
    ['Music Room 1', 'Music', 'Soundproofed room with a drum kit and guitar amps.', 90, ['Sound system', 'Air conditioning']],
    ['Music Room 2', 'Music', 'Rehearsal room with piano and PA system.', 100, ['Sound system', 'Air conditioning']],
    ['Football Court 1', 'Football', '5-a-side artificial turf with floodlights.', 200, ['Floodlights', 'Showers', 'Parking', 'Equipment rental']],
    ['Basketball Court', 'Basketball', 'Indoor hardwood full court.', 180, ['Showers', 'Equipment rental', 'Air conditioning']],
    ['Tennis Court 1', 'Tennis', 'Hard court with night lighting.', 150, ['Floodlights', 'Equipment rental', 'Parking']],
    ['Tennis Court 2', 'Tennis', 'Hard court next to the clubhouse.', 150, ['Floodlights', 'Parking']],
  ];
  const studios = [];
  for (const [name, cat, description, pricePerHour, a] of defs)
    studios.push(await Studio.create({ name, category: cats[cat]._id, description, pricePerHour, amenities: a.map(x => am[x]._id), managers: [staff._id] }));

  // Deterministic pseudo-random bookings so the dashboard charts look realistic
  let seedN = 7; const rnd = n => { seedN = (seedN * 9301 + 49297) % 233280; return Math.floor((seedN / 233280) * n); };
  const used = new Set(); let created = 0;
  for (let i = 0; i < 90 && created < 60; i++) {
    const studio = studios[rnd(studios.length)], date = addDays(rnd(21) - 14), hour = 9 + rnd(12), user = members[rnd(members.length)];
    const key = Booking.activeKey(studio._id, date, hour);
    if (used.has(key)) continue; used.add(key);
    const cancelled = rnd(10) === 0;
    const b = new Booking({ user: user._id, studio: studio._id, date, hour, price: studio.pricePerHour, status: cancelled ? 'cancelled' : 'confirmed', slotKey: key });
    if (cancelled) b.slotKey = b.cancelledKey();
    await b.save(); created++;
  }
  // Guaranteed past booking for the test user so the review feature can be demonstrated
  await Booking.create({ user: testUser._id, studio: studios[0]._id, date: addDays(-2), hour: 17, price: studios[0].pricePerHour, slotKey: Booking.activeKey(studios[0]._id, addDays(-2), 17) }).catch(() => {});
  const reviewTexts = ['Great space, spotless.', 'Good value for money.', 'Staff were helpful.', 'Loved the sound system.'];
  for (const [i, s] of studios.slice(0, 5).entries()) {
    await Review.create({ user: members[i + 1 > 6 ? 1 : i + 1]._id, studio: s._id, rating: 4 + (i % 2), comment: reviewTexts[i % 4] });
    await Review.refreshStudioRating(s._id);
  }
  console.log(`Seeded: ${await User.countDocuments()} users, ${studios.length} studios, ${await Booking.countDocuments()} bookings.`);
  return true;
}
module.exports = { seed, DEMO };

if (require.main === module) {
  connect().then(() => seed({ reset: process.argv.includes('--reset') })).then(() => mongoose.disconnect()).catch(e => { console.error(e); process.exit(1); });
}
