const Scheme = require('../src/models/Scheme');
const { evaluateScheme, applicationWindow } = require('../src/services/eligibilityService');
const fictional = require('./helpers/fictionalSchemes');
const { app, request, useDatabase, createUser, createFarm } = require('./helpers/testApp');

useDatabase();

const [drip] = fictional;
const base = { state: 'maharashtra', district: 'Nashik', crops: ['Tomato'] };

test.each([
  ['eligible', { landArea: 3, landAreaUnit: 'acre', irrigationType: 'drip' }],
  ['ineligible', { landArea: 3, landAreaUnit: 'hectare', irrigationType: 'drip' }],
  ['needs_information', { irrigationType: 'drip' }],
  ['ineligible', { irrigationType: 'canal' }],
])('returns %s', (status, extra) => {
  expect(evaluateScheme({ ...base, ...extra }, drip).status).toBe(status);
});

test('missing data is reported as missing, not failed', () => {
  const result = evaluateScheme(base, drip);
  expect(result.failedRules).toHaveLength(0);
  expect(result.missingFields.sort()).toEqual(['irrigationType', 'landArea', 'landAreaUnit']);
  expect(result.preliminary).toBe(true);
});

test('the application end date is inclusive', () => {
  const scheme = { applicationEndDate: new Date('2026-12-24') };
  expect(applicationWindow(scheme, new Date('2026-12-24T18:00:00Z'))).toBe('open');
  expect(applicationWindow(scheme, new Date('2026-12-25T00:00:00Z'))).toBe('closed');
});

test('only admins manage schemes, and farm check uses active schemes', async () => {
  const farmer = await createUser();
  const admin = await createUser({ role: 'admin' });
  const body = { ...drip, lastVerifiedDate: '2026-01-01' };

  expect((await request(app).post('/api/admin/schemes').set(farmer.auth).send(body)).status).toBe(403);
  const created = await request(app).post('/api/admin/schemes').set(admin.auth).send(body);
  expect(created.status).toBe(201);
  const id = created.body.data.scheme._id;

  const bad = await request(app).patch(`/api/admin/schemes/${id}`).set(admin.auth)
    .send({ eligibilityRules: [{ id: 'x', field: 'crops', operator: 'gte', value: 1, description: 'd' }] });
  expect(bad.status).toBe(400);
  const renamed = await request(app).patch(`/api/admin/schemes/${id}`).set(admin.auth).send({ description: 'New' });
  expect(renamed.status).toBe(200);

  const farm = await createFarm(farmer.auth);
  const check = await request(app).post(`/api/farms/${farm._id}/schemes/check`).set(farmer.auth);
  expect(check.status).toBe(200);
  expect(check.body.data.results[0].status).toBe('needs_information');

  expect((await request(app).post(`/api/admin/schemes/${id}/deactivate`).set(admin.auth)).status).toBe(200);
  expect((await request(app).get('/api/schemes').set(farmer.auth)).body.data.schemes).toHaveLength(0);
  expect((await request(app).get(`/api/schemes/${id}`).set(farmer.auth)).status).toBe(404);
  expect(await Scheme.countDocuments()).toBe(1);
});
