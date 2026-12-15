const { api, makeUser, makeStudio } = require('./helpers');
const { Booking } = require('../src/models');
const { addDays } = require('../src/utils');

const book = (auth, studio, date, hour) => api().post('/api/v1/bookings').set(auth).send({ studioId: String(studio._id), date, hour });
const tomorrow = () => addDays(1);

describe('Bookings', () => {
  test('creates a booking (201) with the studio price', async () => {
    const { auth } = await makeUser('user'); const studio = await makeStudio({ pricePerHour: 150 });
    const res = await book(auth, studio, tomorrow(), 10);
    expect(res.status).toBe(201);
    expect(res.body.price).toBe(150); expect(res.body.status).toBe('confirmed');
  });

  test('blocks a double booking with 409', async () => {
    const a = await makeUser('user'), b = await makeUser('user'); const studio = await makeStudio();
    await book(a.auth, studio, tomorrow(), 11);
    expect((await book(b.auth, studio, tomorrow(), 11)).status).toBe(409);
  });

  test('two simultaneous requests for the same slot: exactly one wins (database unique index)', async () => {
    const a = await makeUser('user'), b = await makeUser('user'); const studio = await makeStudio();
    const results = await Promise.all([book(a.auth, studio, tomorrow(), 12), book(b.auth, studio, tomorrow(), 12)]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    expect(await Booking.countDocuments({ status: 'confirmed' })).toBe(1);
  });

  test('rejects past dates, bad hours and bad dates with 400', async () => {
    const { auth } = await makeUser('user'); const studio = await makeStudio();
    expect((await book(auth, studio, addDays(-1), 10)).status).toBe(400);
    expect((await book(auth, studio, tomorrow(), 3)).status).toBe(400);
    expect((await book(auth, studio, 'not-a-date', 10)).status).toBe(400);
  });

  test('requires login to book', async () => {
    const studio = await makeStudio();
    expect((await api().post('/api/v1/bookings').send({ studioId: String(studio._id), date: tomorrow(), hour: 10 })).status).toBe(401);
  });

  test('slots endpoint shows booked slots', async () => {
    const { auth } = await makeUser('user'); const studio = await makeStudio();
    await book(auth, studio, tomorrow(), 14);
    const res = await api().get(`/api/v1/studios/${studio._id}/slots?date=${tomorrow()}`);
    expect(res.body.slots.find(s => s.hour === 14).available).toBe(false);
    expect(res.body.slots.find(s => s.hour === 15).available).toBe(true);
  });

  test('owner can cancel; the slot can then be booked again', async () => {
    const a = await makeUser('user'), b = await makeUser('user'); const studio = await makeStudio();
    const created = await book(a.auth, studio, tomorrow(), 9);
    expect((await api().patch(`/api/v1/bookings/${created.body._id}/cancel`).set(a.auth)).status).toBe(200);
    expect((await book(b.auth, studio, tomorrow(), 9)).status).toBe(201);
  });

  test("a user cannot cancel someone else's booking (403) but staff can", async () => {
    const a = await makeUser('user'), b = await makeUser('user'), staff = await makeUser('staff'); const studio = await makeStudio();
    const created = await book(a.auth, studio, tomorrow(), 16);
    expect((await api().patch(`/api/v1/bookings/${created.body._id}/cancel`).set(b.auth)).status).toBe(403);
    expect((await api().patch(`/api/v1/bookings/${created.body._id}/cancel`).set(staff.auth)).status).toBe(200);
  });

  test('cancelling twice returns 400', async () => {
    const a = await makeUser('user'); const studio = await makeStudio();
    const created = await book(a.auth, studio, tomorrow(), 17);
    await api().patch(`/api/v1/bookings/${created.body._id}/cancel`).set(a.auth);
    expect((await api().patch(`/api/v1/bookings/${created.body._id}/cancel`).set(a.auth)).status).toBe(400);
  });

  test('"my bookings" only returns my own bookings', async () => {
    const a = await makeUser('user'), b = await makeUser('user'); const studio = await makeStudio();
    await book(a.auth, studio, tomorrow(), 9); await book(b.auth, studio, tomorrow(), 10);
    const res = await api().get('/api/v1/bookings/mine').set(a.auth);
    expect(res.body.total).toBe(1);
  });

  test('staff list supports server-side pagination and multi-criteria filters', async () => {
    const u = await makeUser('user'), staff = await makeUser('staff');
    const s1 = await makeStudio(), s2 = await makeStudio();
    for (let h = 9; h < 14; h++) await book(u.auth, s1, tomorrow(), h);
    await book(u.auth, s2, tomorrow(), 9);
    const page1 = await api().get('/api/v1/bookings?limit=4&page=1').set(staff.auth);
    expect(page1.body.data).toHaveLength(4); expect(page1.body.total).toBe(6); expect(page1.body.pages).toBe(2);
    const filtered = await api().get(`/api/v1/bookings?studio=${s1._id}&from=${tomorrow()}&to=${tomorrow()}&status=confirmed`).set(staff.auth);
    expect(filtered.body.total).toBe(5);
    const byUser = await api().get(`/api/v1/bookings?q=${encodeURIComponent(u.user.email.slice(0, 6))}`).set(staff.auth);
    expect(byUser.body.total).toBe(6);
  });

  test('CSV export returns a header row and neutralises spreadsheet formulas', async () => {
    const u = await makeUser('user', { name: '=HYPERLINK("evil")' }), staff = await makeUser('staff'); const studio = await makeStudio();
    await book(u.auth, studio, tomorrow(), 9);
    const res = await api().get('/api/v1/bookings/export/csv').set(staff.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text.split('\n')[0]).toMatch(/Booking ID,Studio/);
    expect(res.text).toContain(`"'=HYPERLINK`);
  });

  test('HTML in user input is stripped (XSS protection)', async () => {
    const admin = await makeUser('admin');
    const { Category } = require('../src/models');
    const cat = await Category.create({ name: 'Cat X' });
    const res = await api().post('/api/v1/studios').set(admin.auth).send({ name: 'Hall <script>alert(1)</script>', category: String(cat._id), pricePerHour: 50 });
    expect(res.status).toBe(201);
    expect(res.body.name).not.toMatch(/script|alert/);
  });
});
