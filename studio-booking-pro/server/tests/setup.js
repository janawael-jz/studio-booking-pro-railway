// Test database: uses MONGO_URI_TEST when given (CI uses a Mongo service); otherwise an in-memory MongoDB.
const mongoose = require('mongoose');
let memory;

beforeAll(async () => {
  let uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri, { dbName: 'studio_test_' + process.pid });
  const models = require('../src/models');
  for (const m of Object.values(models)) await m.syncIndexes();
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  for (const k of Object.keys(collections)) await collections[k].deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
  if (memory) await memory.stop();
});
