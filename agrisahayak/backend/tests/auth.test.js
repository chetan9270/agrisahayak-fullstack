jest.mock('../src/services/twilioService', () => ({ sendOtp: jest.fn(), checkOtp: jest.fn() }));

const jwt = require('jsonwebtoken');
const twilio = require('../src/services/twilioService');
const User = require('../src/models/User');
const OtpChallenge = require('../src/models/OtpChallenge');
const { app, request, useDatabase, createUser } = require('./helpers/testApp');

useDatabase();

const mobile = '+919876543210';
const details = { name: 'Asha Patil', email: 'Asha@Example.com', mobile: '98765 43210' };

beforeEach(() => {
  twilio.sendOtp.mockReset().mockResolvedValue();
  twilio.checkOtp.mockReset().mockImplementation(async (to, code) => code === '123456');
});

const post = (path, body) => request(app).post(`/api/auth${path}`).send(body);

test('registers, verifies, and then logs in without registering again', async () => {
  const reg = await post('/register', details);
  expect(reg.status).toBe(202);
  expect(await User.countDocuments()).toBe(0);

  const verified = await post('/otp/verify', { mobile, code: '123456', registrationId: reg.body.data.registrationId });
  expect(verified.status).toBe(201);
  expect(verified.body.data.user).toMatchObject({
    mobile, email: 'asha@example.com', role: 'farmer', isMobileVerified: true, isEmailVerified: false,
  });

  await OtpChallenge.updateOne({ mobile }, { lastSentAt: new Date(0) });
  expect((await post('/otp/request', { mobile })).status).toBe(202);
  const login = await post('/otp/verify', { mobile, code: '123456' });
  expect(login.status).toBe(200);

  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`);
  expect(me.status).toBe(200);
});

test('rejects a role supplied at registration', async () => {
  const res = await post('/register', { ...details, role: 'admin' });
  expect(res.status).toBe(400);
  expect(twilio.sendOtp).not.toHaveBeenCalled();
});

test('an approved code cannot be replayed', async () => {
  await createUser({ mobile });
  await post('/otp/request', { mobile });
  expect((await post('/otp/verify', { mobile, code: '123456' })).status).toBe(200);
  expect((await post('/otp/verify', { mobile, code: '123456' })).status).toBe(401);
});

test('limits wrong attempts and resends', async () => {
  await post('/otp/request', { mobile });
  for (let i = 0; i < 5; i += 1) {
    expect((await post('/otp/verify', { mobile, code: '000000' })).status).toBe(401);
  }
  expect((await post('/otp/verify', { mobile, code: '123456' })).status).toBe(429);
  expect((await post('/otp/request', { mobile })).status).toBe(429);
  expect(twilio.sendOtp).toHaveBeenCalledTimes(1);
});

test('register and login responses do not reveal whether an account exists', async () => {
  await createUser({ mobile });
  const existing = await post('/register', details);
  const fresh = await post('/register', { ...details, mobile: '+919123456789', email: 'new@example.com' });
  expect(existing.status).toBe(fresh.status);
  expect(existing.body.message).toBe(fresh.body.message);
  expect(Object.keys(existing.body.data)).toEqual(Object.keys(fresh.body.data));
});

test('logout invalidates every session of the user', async () => {
  const { auth, user } = await createUser();
  const second = { Authorization: `Bearer ${require('../src/services/tokenService').signToken(user)}` };
  expect((await request(app).post('/api/auth/logout').set(auth)).status).toBe(200);
  expect((await request(app).get('/api/auth/me').set(auth)).status).toBe(401);
  expect((await request(app).get('/api/auth/me').set(second)).status).toBe(401);
});

test.each([
  ['missing', undefined],
  ['garbage', 'Bearer not-a-token'],
  ['wrong secret', `Bearer ${jwt.sign({ tv: 0 }, 'x'.repeat(40), { subject: 'a'.repeat(24), issuer: 'agrisahayak' })}`],
  ['expired', `Bearer ${jwt.sign({ tv: 0, exp: 1 }, process.env.JWT_SECRET, { subject: 'a'.repeat(24), issuer: 'agrisahayak' })}`],
])('rejects a %s token', async (label, header) => {
  const req = request(app).get('/api/auth/me');
  if (header) req.set('Authorization', header);
  expect((await req).status).toBe(401);
});
