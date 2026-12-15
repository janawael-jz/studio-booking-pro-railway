const { api, makeUser } = require('./helpers');
const { RefreshToken } = require('../src/models');

const good = { name: 'Sara Ali', email: 'sara@test.com', password: 'Secret123' };
const cookieOf = res => (res.headers['set-cookie'] || []).find(c => c.startsWith('rt='));
const cookieHeader = res => cookieOf(res).split(';')[0];

describe('Authentication', () => {
  test('register creates a normal user, returns access token and HTTP-only refresh cookie', async () => {
    const res = await api().post('/api/v1/auth/register').send(good);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.role).toBe('user');
    expect(cookieOf(res)).toMatch(/HttpOnly/i);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('register ignores a role sent by the client (no self-promotion to admin)', async () => {
    const res = await api().post('/api/v1/auth/register').send({ ...good, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  test('register rejects duplicate email with 409', async () => {
    await api().post('/api/v1/auth/register').send(good);
    const res = await api().post('/api/v1/auth/register').send(good);
    expect(res.status).toBe(409);
  });

  test('register rejects weak password with 400', async () => {
    const res = await api().post('/api/v1/auth/register').send({ ...good, password: 'short' });
    expect(res.status).toBe(400);
  });

  test('login works with correct password and fails with wrong password', async () => {
    await api().post('/api/v1/auth/register').send(good);
    expect((await api().post('/api/v1/auth/login').send({ email: good.email, password: good.password })).status).toBe(200);
    expect((await api().post('/api/v1/auth/login').send({ email: good.email, password: 'Wrong1234' })).status).toBe(401);
  });

  test('NoSQL injection in login is rejected', async () => {
    await api().post('/api/v1/auth/register').send(good);
    const res = await api().post('/api/v1/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  test('protected route needs a token; /me works with one', async () => {
    expect((await api().get('/api/v1/auth/me')).status).toBe(401);
    const { auth } = await makeUser('user');
    expect((await api().get('/api/v1/auth/me').set(auth)).status).toBe(200);
  });

  test('refresh rotates the token: new cookie works, old cookie is rejected and the family is revoked', async () => {
    const reg = await api().post('/api/v1/auth/register').send(good);
    const first = cookieHeader(reg);
    const r1 = await api().post('/api/v1/auth/refresh').set('Cookie', first);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    const second = cookieHeader(r1);
    expect(second).not.toBe(first);
    // reuse of the old token => theft detected
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', first)).status).toBe(401);
    // ...and the newer token of that family is now dead too
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', second)).status).toBe(401);
    expect(await RefreshToken.countDocuments({ revoked: false })).toBe(0);
  });

  test('logout revokes the refresh token', async () => {
    const reg = await api().post('/api/v1/auth/register').send(good);
    const cookie = cookieHeader(reg);
    await api().post('/api/v1/auth/logout').set('Cookie', cookie);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  test('disabled accounts cannot log in', async () => {
    await makeUser('user', { email: 'off@test.com', active: false });
    const res = await api().post('/api/v1/auth/login').send({ email: 'off@test.com', password: 'Passw0rd!' });
    expect(res.status).toBe(403);
  });
});
