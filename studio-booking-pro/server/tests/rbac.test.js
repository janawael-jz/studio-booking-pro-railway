const { api, makeUser } = require('./helpers');

describe('Role-based access control (enforced on the backend)', () => {
  test('anonymous users get 401 on protected routes', async () => {
    for (const p of ['/bookings', '/bookings/mine', '/admin/stats', '/admin/users', '/notifications'])
      expect((await api().get('/api/v1' + p)).status).toBe(401);
  });

  test('normal user is forbidden from staff and admin endpoints (403)', async () => {
    const { auth } = await makeUser('user');
    expect((await api().get('/api/v1/bookings').set(auth)).status).toBe(403);
    expect((await api().get('/api/v1/admin/stats').set(auth)).status).toBe(403);
    expect((await api().get('/api/v1/admin/users').set(auth)).status).toBe(403);
  });

  test('staff can see all bookings and stats, but not manage users', async () => {
    const { auth } = await makeUser('staff');
    expect((await api().get('/api/v1/bookings').set(auth)).status).toBe(200);
    expect((await api().get('/api/v1/admin/stats').set(auth)).status).toBe(200);
    expect((await api().get('/api/v1/admin/users').set(auth)).status).toBe(403);
  });

  test('only admin can create categories', async () => {
    const staff = await makeUser('staff'), admin = await makeUser('admin');
    expect((await api().post('/api/v1/categories').set(staff.auth).send({ name: 'Yoga' })).status).toBe(403);
    expect((await api().post('/api/v1/categories').set(admin.auth).send({ name: 'Yoga' })).status).toBe(201);
  });

  test('admin can change a role; cannot change own role', async () => {
    const admin = await makeUser('admin'), target = await makeUser('user');
    const ok = await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({ role: 'staff' });
    expect(ok.status).toBe(200); expect(ok.body.role).toBe('staff');
    expect((await api().patch(`/api/v1/admin/users/${admin.user._id}`).set(admin.auth).send({ role: 'user' })).status).toBe(400);
  });

  test('a deactivated user token stops working immediately', async () => {
    const admin = await makeUser('admin'), target = await makeUser('user');
    await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({ active: false });
    expect((await api().get('/api/v1/auth/me').set(target.auth)).status).toBe(401);
  });

  test('unknown API route returns JSON 404 and health check is open', async () => {
    expect((await api().get('/api/v1/nope')).status).toBe(404);
    const h = await api().get('/api/health');
    expect(h.status).toBe(200); expect(h.body.status).toBe('ok');
  });
});
