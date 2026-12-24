const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../src/app');
const { connectDatabase } = require('../../src/config/db');
const User = require('../../src/models/User');
const { signToken } = require('../../src/services/tokenService');

let server;
let counter = 0;

function useDatabase() {
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    // The MongoDB driver loads `os` with a dynamic import, which Jest's sandbox cannot do.
    await connectDatabase(server.getUri('agri_test'), { runtimeAdapters: { os: require('os') } });
  }, 600000); // the first run downloads a MongoDB binary
  afterEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    if (server) await server.stop();
  });
}

async function createUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `Farmer ${counter}`,
    email: `farmer${counter}@example.com`,
    mobile: `+9198000${String(counter).padStart(5, '0')}`,
    isMobileVerified: true,
    ...overrides,
  });
  return { user, auth: { Authorization: `Bearer ${signToken(user)}` } };
}

const farmBody = {
  farmerName: 'Asha', district: 'Nashik', state: 'Maharashtra', crops: ['Tomato'], language: 'Marathi',
};

async function createFarm(auth, overrides = {}) {
  const res = await request(app).post('/api/farms').set(auth).send({ ...farmBody, ...overrides });
  return res.body.data.farm;
}

module.exports = { app, request, useDatabase, createUser, createFarm, farmBody };
