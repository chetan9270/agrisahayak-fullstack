const Farm = require('../src/models/Farm');
const ChatHistory = require('../src/models/ChatHistory');
const LeafAnalysis = require('../src/models/LeafAnalysis');
const { createFarmRecord, deleteFarm } = require('../src/services/farmService');
const { app, request, useDatabase, createUser, createFarm, farmBody } = require('./helpers/testApp');

useDatabase();
afterEach(() => jest.restoreAllMocks());

const history = {
  crop: 'Tomato', growthStage: 'Flowering', language: 'English', question: 'q?', answer: 'a',
};

test('other users get the same 404 as for a missing farm', async () => {
  const owner = await createUser();
  const other = await createUser();
  const farm = await createFarm(owner.auth);
  const url = `/api/farms/${farm._id}`;

  const foreign = await request(app).get(url).set(other.auth);
  const missing = await request(app).get(`/api/farms/${'0'.repeat(24)}`).set(other.auth);
  expect(foreign.status).toBe(404);
  expect(foreign.body).toEqual(missing.body);
  expect((await request(app).patch(url).set(other.auth).send({ district: 'Pune' })).status).toBe(404);
  expect((await request(app).delete(url).set(other.auth)).status).toBe(404);
  expect((await request(app).post(`${url}/advisory`).set(other.auth)
    .send({ crop: 'Tomato', growthStage: 'x', question: 'water?' })).status).toBe(404);
  expect((await request(app).get('/api/farms').set(other.auth)).body.data.farms).toHaveLength(0);
});

test('validates IDs, ownerId and PATCH bodies', async () => {
  const { auth, user } = await createUser();
  expect((await request(app).get('/api/farms/abc').set(auth)).status).toBe(400);
  expect((await request(app).post('/api/farms').set(auth).send({ ...farmBody, ownerId: user.id })).status).toBe(400);
  expect((await request(app).post('/api/farms').set(auth).send({ ...farmBody, language: 'French' })).status).toBe(400);

  const farm = await createFarm(auth);
  expect((await request(app).patch(`/api/farms/${farm._id}`).set(auth).send({})).status).toBe(400);
  const patched = await request(app).patch(`/api/farms/${farm._id}`).set(auth).send({ district: 'Pune' });
  expect(patched.status).toBe(200);
  expect(patched.body.data.farm).toMatchObject({ district: 'Pune', state: 'Maharashtra', language: 'Marathi' });
});

test('deletes the farm together with its records', async () => {
  const { auth, user } = await createUser();
  const farm = await createFarm(auth);
  await createFarmRecord(ChatHistory, farm._id, user._id, history);
  await createFarmRecord(LeafAnalysis, farm._id, user._id, {
    crop: 'Tomato', lowConfidence: true, unsupportedCrop: false, disclaimer: 'd',
  });

  expect((await request(app).delete(`/api/farms/${farm._id}`).set(auth)).status).toBe(200);
  expect(await Farm.countDocuments()).toBe(0);
  expect(await ChatHistory.countDocuments()).toBe(0);
  expect(await LeafAnalysis.countDocuments()).toBe(0);
});

test('a partly failed deletion can be retried', async () => {
  const { auth, user } = await createUser();
  const farm = await createFarm(auth);
  await createFarmRecord(ChatHistory, farm._id, user._id, history);
  jest.spyOn(LeafAnalysis, 'deleteMany').mockRejectedValueOnce(new Error('boom'));

  expect((await request(app).delete(`/api/farms/${farm._id}`).set(auth)).status).toBe(500);
  expect(await Farm.countDocuments()).toBe(1);
  await expect(createFarmRecord(ChatHistory, farm._id, user._id, history)).rejects.toMatchObject({ statusCode: 404 });
  expect((await request(app).delete(`/api/farms/${farm._id}`).set(auth)).status).toBe(200);
  expect(await Farm.countDocuments()).toBe(0);
  expect(await ChatHistory.countDocuments()).toBe(0);
});

test('concurrent inserts never leave orphan records', async () => {
  const { auth, user } = await createUser();
  const farm = await createFarm(auth);
  const inserts = Array.from({ length: 5 }, () => createFarmRecord(ChatHistory, farm._id, user._id, history));
  await Promise.allSettled([...inserts, deleteFarm(farm._id, user._id)]);
  expect(await Farm.countDocuments()).toBe(0);
  expect(await ChatHistory.countDocuments()).toBe(0);
});
