const { api, makeUser, makeStudio } = require('./helpers');
const { Category, Booking } = require('../src/models');

describe('Studios, reviews, notifications, stats, jobs', () => {
  test('public list is paginated and filterable by category and price', async () => {
    const dance = await Category.create({ name: 'Dance' }), tennis = await Category.create({ name: 'Tennis' });
    for (let i = 0; i < 5; i++) await makeStudio({ category: dance._id, pricePerHour: 100 + i * 10 });
    await makeStudio({ category: tennis._id, pricePerHour: 300 });
    const p = await api().get('/api/v1/studios?limit=2&page=3');
    expect(p.body.data).toHaveLength(2); expect(p.body.total).toBe(6); expect(p.body.pages).toBe(3);
    expect((await api().get(`/api/v1/studios?category=${tennis._id}`)).body.total).toBe(1);
    expect((await api().get('/api/v1/studios?minPrice=120&maxPrice=140')).body.total).toBe(3);
  });

  test('staff can create and update a studio; invalid price is rejected', async () => {
    const staff = await makeUser('staff'); const cat = await Category.create({ name: 'Music' });
    const bad = await api().post('/api/v1/studios').set(staff.auth).send({ name: 'Room', category: String(cat._id), pricePerHour: -5 });
    expect(bad.status).toBe(400);
    const ok = await api().post('/api/v1/studios').set(staff.auth).send({ name: 'Room', category: String(cat._id), pricePerHour: 80 });
    expect(ok.status).toBe(201);
    const up = await api().put(`/api/v1/studios/${ok.body._id}`).set(staff.auth).send({ name: 'Room', category: String(cat._id), pricePerHour: 95 });
    expect(up.body.pricePerHour).toBe(95);
  });

  test('a normal user cannot create studios; only admin can delete', async () => {
    const user = await makeUser('user'), staff = await makeUser('staff'), admin = await makeUser('admin'); const studio = await makeStudio();
    const cat = String(studio.category);
    expect((await api().post('/api/v1/studios').set(user.auth).send({ name: 'X Room', category: cat, pricePerHour: 1 })).status).toBe(403);
    expect((await api().delete(`/api/v1/studios/${studio._id}`).set(staff.auth)).status).toBe(403);
    expect((await api().delete(`/api/v1/studios/${studio._id}`).set(admin.auth)).status).toBe(200);
  });

  test('image upload accepts a real PNG and rejects a fake image', async () => {
    const staff = await makeUser('staff'); const studio = await makeStudio();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const ok = await api().post(`/api/v1/studios/${studio._id}/image`).set(staff.auth).attach('image', png, { filename: 'a.png', contentType: 'image/png' });
    expect(ok.status).toBe(200); expect(ok.body.imageUrl).toMatch(/^\/uploads\/.+\.png$/);
    const fake = await api().post(`/api/v1/studios/${studio._id}/image`).set(staff.auth).attach('image', Buffer.from('not an image'), { filename: 'a.png', contentType: 'image/png' });
    expect(fake.status).toBe(400);
  });

  test('review needs a past booking; rating is validated; average updates', async () => {
    const user = await makeUser('user'); const studio = await makeStudio();
    const url = `/api/v1/studios/${studio._id}/reviews`;
    expect((await api().post(url).set(user.auth).send({ rating: 5 })).status).toBe(403);
    const { addDays } = require('../src/utils');
    await Booking.create({ user: user.user._id, studio: studio._id, date: addDays(-1), hour: 10, price: 100, slotKey: Booking.activeKey(studio._id, addDays(-1), 10) });
    expect((await api().post(url).set(user.auth).send({ rating: 9 })).status).toBe(400);
    expect((await api().post(url).set(user.auth).send({ rating: 4, comment: 'Nice' })).status).toBe(201);
    await api().post(url).set(user.auth).send({ rating: 2 });                 // second post updates, not duplicates
    const s = await api().get(`/api/v1/studios/${studio._id}`);
    expect(s.body.ratingCount).toBe(1); expect(s.body.ratingAvg).toBe(2);
  });

  test('booking notifies admins and cancellation by staff notifies the user', async () => {
    const admin = await makeUser('admin'), staff = await makeUser('staff'), user = await makeUser('user'); const studio = await makeStudio();
    const { addDays } = require('../src/utils');
    const b = await api().post('/api/v1/bookings').set(user.auth).send({ studioId: String(studio._id), date: addDays(1), hour: 10 });
    const adminNotes = await api().get('/api/v1/notifications').set(admin.auth);
    expect(adminNotes.body.unread).toBe(1); expect(adminNotes.body.data[0].type).toBe('booking_created');
    await api().patch(`/api/v1/bookings/${b.body._id}/cancel`).set(staff.auth);
    const mine = await api().get('/api/v1/notifications').set(user.auth);
    expect(mine.body.data[0].type).toBe('booking_cancelled');
    await api().patch('/api/v1/notifications/read-all').set(user.auth);
    expect((await api().get('/api/v1/notifications').set(user.auth)).body.unread).toBe(0);
  });

  test('dashboard stats return aggregated totals and chart series', async () => {
    const staff = await makeUser('staff'), user = await makeUser('user'); const studio = await makeStudio({ pricePerHour: 120 });
    const { addDays } = require('../src/utils');
    await api().post('/api/v1/bookings').set(user.auth).send({ studioId: String(studio._id), date: addDays(1), hour: 10 });
    await api().post('/api/v1/bookings').set(user.auth).send({ studioId: String(studio._id), date: addDays(1), hour: 11 });
    const res = await api().get('/api/v1/admin/stats').set(staff.auth);
    expect(res.body.totals.confirmed).toBe(2); expect(res.body.totals.revenue).toBe(240);
    expect(res.body.bookingsPerDay).toHaveLength(20);
    expect(res.body.revenueByStudio[0].revenue).toBe(240);
    expect(res.body.peakHours.map(h => h.hour)).toEqual([10, 11]);
  });

  test('background reminder job notifies once for bookings in the next 24h', async () => {
    const user = await makeUser('user'); const studio = await makeStudio();
    const { runReminders } = require('../src/services/reminders');
    const { dateStr, addDays } = require('../src/utils');
    const soon = new Date(Date.now() + 3 * 3600 * 1000);                       // 3 hours from now
    await Booking.create({ user: user.user._id, studio: studio._id, date: dateStr(soon), hour: soon.getHours(), price: 100, slotKey: Booking.activeKey(studio._id, dateStr(soon), soon.getHours()) });
    await Booking.create({ user: user.user._id, studio: studio._id, date: addDays(5), hour: 10, price: 100, slotKey: Booking.activeKey(studio._id, addDays(5), 10) });
    const probe = new Date(soon); probe.setMinutes(0, 0, 0); probe.setHours(soon.getHours() - 3);   // exactly 3h before the slot
    expect(await runReminders(probe)).toBe(1);
    expect(await runReminders(probe)).toBe(0);                                  // not reminded twice
    expect((await api().get('/api/v1/notifications').set(user.auth)).body.data[0].type).toBe('reminder');
  });

  test('seed script creates the three demo roles', async () => {
    const { seed } = require('../src/seed');
    expect(await seed()).toBe(true);
    const { User } = require('../src/models');
    expect((await User.find({ email: { $in: ['admin@studio.com', 'staff@studio.com', 'user@studio.com'] } })).map(u => u.role).sort()).toEqual(['admin', 'staff', 'user']);
  });
});
