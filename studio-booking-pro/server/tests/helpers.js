const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const { User, Category, Studio } = require('../src/models');
const { signAccess } = require('../src/services/tokens');

const api = () => request(app);
let n = 0;

// Creates a user directly in the DB and returns { user, token } (token = valid access token)
async function makeUser(role = 'user', extra = {}) {
  n++;
  const user = await User.create({ name: `${role} ${n}`, email: `${role}${n}@test.com`, role, passwordHash: await bcrypt.hash('Passw0rd!', 4), ...extra });
  return { user, token: signAccess(user), auth: { Authorization: `Bearer ${signAccess(user)}` } };
}
async function makeStudio(extra = {}) {
  const category = extra.category || (await Category.create({ name: `Cat ${++n}` }))._id;
  return Studio.create({ name: `Studio ${++n}`, category, pricePerHour: 100, ...extra });
}
module.exports = { api, makeUser, makeStudio, app };
