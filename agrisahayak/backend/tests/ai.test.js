const fs = require('fs');
const os = require('os');
const axios = require('axios');
const sharp = require('sharp');
const config = require('../src/config/env');
const ChatHistory = require('../src/models/ChatHistory');
const LeafAnalysis = require('../src/models/LeafAnalysis');
const { app, request, useDatabase, createUser, createFarm } = require('./helpers/testApp');

useDatabase();

const tempFiles = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('agri-'));
const question = { crop: 'tomato', growthStage: 'Flowering', question: 'How often should I water?' };
const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.alloc(32)]);

let auth;
let base;
let png;

beforeAll(async () => {
  png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#0a0' } }).png().toBuffer();
});

beforeEach(async () => {
  Object.assign(config, { imageAnalysisUrl: '', sttUrl: '', ttsUrl: '' });
  // Block real network calls unless a test provides a response.
  jest.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('down'), { code: 'ECONNREFUSED' }));
  ({ auth } = await createUser());
  base = `/api/farms/${(await createFarm(auth))._id}`;
});
afterEach(() => jest.restoreAllMocks());

test('advisory preserves the /chat contract and saves history', async () => {
  axios.post.mockResolvedValue({ data: { answer: 'Water regularly.' } });
  const res = await request(app).post(`${base}/advisory`).set(auth).send(question);
  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({ answer: 'Water regularly.', sourceBacked: false });
  const [url, payload] = axios.post.mock.calls[0];
  expect(url).toBe('http://ai.test/chat');
  expect(Object.keys(payload)).toEqual(['question']);
  expect(payload.question).toContain('Nashik, Maharashtra');
  expect(payload.question).toContain('answer in Marathi');
  expect(await ChatHistory.countDocuments()).toBe(1);
});

test.each([
  ['connection refused', { code: 'ECONNREFUSED' }, 503],
  ['timeout', { code: 'ECONNABORTED' }, 504],
  ['upstream 500', { response: { status: 500 } }, 502],
])('maps AI %s and saves nothing', async (label, failure, status) => {
  axios.post.mockRejectedValue(Object.assign(new Error('secret upstream detail'), failure));
  const res = await request(app).post(`${base}/advisory`).set(auth).send(question);
  expect(res.status).toBe(status);
  expect(res.body.success).toBe(false);
  expect(JSON.stringify(res.body)).not.toContain('secret upstream detail');
  expect(await ChatHistory.countDocuments()).toBe(0);
});

test('rejects a crop that is not on the farm', async () => {
  const res = await request(app).post(`${base}/advisory`).set(auth).send({ ...question, crop: 'Rice' });
  expect(res.status).toBe(422);
});

test('unconfigured image and speech adapters return 503', async () => {
  const leaf = await request(app).post(`${base}/leaf-analysis`).set(auth).field('crop', 'Tomato');
  const voice = await request(app).post(`${base}/voice-advisory`).set(auth).field('crop', 'Tomato');
  expect([leaf.status, voice.status]).toEqual([503, 503]);
});

test('rejects fake, oversized and wrong-type uploads, and cleans up', async () => {
  config.imageAnalysisUrl = 'http://ai.test/image';
  const send = (buffer, contentType) => request(app).post(`${base}/leaf-analysis`).set(auth)
    .field('crop', 'Tomato').attach('image', buffer, { filename: 'leaf.png', contentType });

  expect((await send(Buffer.from('not an image'), 'image/png')).status).toBe(415);
  expect((await send(png.subarray(0, 20), 'image/png')).status).toBe(415);
  expect((await send(Buffer.from('hi'), 'text/plain')).status).toBe(415);
  expect((await send(Buffer.alloc(200 * 1024), 'image/png')).status).toBe(413);
  expect(axios.post).not.toHaveBeenCalled();
  expect(tempFiles()).toEqual([]);
});

test('saves a low-confidence leaf analysis and lists it', async () => {
  config.imageAnalysisUrl = 'http://ai.test/image';
  axios.post.mockResolvedValue({
    data: { supported: true, predictions: [{ disease: 'Early blight', score: 0.4 }], modelVersion: 'v1' },
  });
  const res = await request(app).post(`${base}/leaf-analysis`).set(auth)
    .field('crop', 'Tomato').attach('image', png, { filename: 'leaf.png', contentType: 'image/png' });
  expect(res.status).toBe(201);
  expect(res.body.data.analysis).toMatchObject({ lowConfidence: true, modelVersion: 'v1' });
  const id = res.body.data.analysis._id;
  expect((await request(app).get(`${base}/leaf-analyses`).set(auth)).body.data.analyses).toHaveLength(1);
  expect((await request(app).get(`${base}/leaf-analyses/${id}`).set(auth)).status).toBe(200);
  expect(tempFiles()).toEqual([]);
});

test('image service failure saves nothing and cleans up', async () => {
  config.imageAnalysisUrl = 'http://ai.test/image';
  const res = await request(app).post(`${base}/leaf-analysis`).set(auth)
    .field('crop', 'Tomato').attach('image', png, { filename: 'leaf.png', contentType: 'image/png' });
  expect(res.status).toBe(503);
  expect(await LeafAnalysis.countDocuments()).toBe(0);
  expect(tempFiles()).toEqual([]);
});

test('voice advisory returns transcript, answer and audio', async () => {
  Object.assign(config, { sttUrl: 'http://stt.test', ttsUrl: 'http://tts.test' });
  axios.post.mockImplementation(async (url) => {
    if (url === 'http://stt.test') return { data: { transcript: 'When to water?' } };
    if (url === 'http://tts.test') return { data: { audioBase64: 'QUJD', contentType: 'audio/mpeg' } };
    return { data: { answer: 'In the morning.' } };
  });
  const res = await request(app).post(`${base}/voice-advisory`).set(auth)
    .field('crop', 'Tomato').field('growthStage', 'Flowering')
    .attach('audio', wav, { filename: 'q.wav', contentType: 'audio/wav' });
  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({
    transcript: 'When to water?', answer: 'In the morning.', audioStatus: 'generated',
  });
  expect(tempFiles()).toEqual([]);
});

test('liveness stays up when the AI service is down', async () => {
  jest.spyOn(axios, 'get').mockRejectedValue(new Error('down'));
  expect((await request(app).get('/health/live')).status).toBe(200);
  expect((await request(app).get('/health/mongodb')).status).toBe(200);
  expect((await request(app).get('/health/ready')).status).toBe(503);
});
