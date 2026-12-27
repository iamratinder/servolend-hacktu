/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
mongoose.set('bufferCommands', false);
process.env.JWT_SECRET = 'test-only';
process.env.VERCEL = '1';
process.env.CLIENT_URL = 'https://app.example';
process.env.PREDICTION_URL = 'https://app.example/api/ml/predict';
process.env.ML_SERVICE_TOKEN = 'mock-internal-token';
jest.mock('../config/database', () => jest.fn().mockResolvedValue(undefined));

const app = require('../../api/index');
const connectDB = require('../config/database');
const User = require('../models/User');
const DocumentFile = require('../models/DocumentFile');
const id = new mongoose.Types.ObjectId();
const session = `token=${jwt.sign({ userId: id }, process.env.JWT_SECRET)}`;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('health is independent of MongoDB and cold start errors return 503', async () => {
  await request(app).get('/health').expect(200);
  expect(connectDB).not.toHaveBeenCalled();
  connectDB.mockRejectedValueOnce(new Error('offline'));
  await request(app).get('/api/ready').expect(503);
  await request(app).get('/api/ready').expect(200);
  await request(app).get('/api/not-found').expect('Content-Type', /json/).expect(404);
});

test('protected APIs reject anonymous requests and a borrower cannot list all users', async () => {
  await request(app).get('/api/auth/status').expect(401);
  await request(app).get('/api/user/profile').expect(401);
  await request(app).post('/api/user/predict').expect(401);
  jest.spyOn(User, 'findById').mockResolvedValue({ _id: id });
  await request(app).get('/api/user/list').set('Cookie', session).expect(403);
  await request(app).get('/api/user/applications').set('Cookie', session).expect(403);
});

test('production logout clears a secure host-only cookie', async () => {
  const response = await request(app).post('/api/auth/logout').expect(200);
  const cookie = response.headers['set-cookie'][0];
  expect(cookie).toMatch(/token=; Path=\/; .*HttpOnly; Secure; SameSite=Lax/);
  expect(cookie).not.toMatch(/Domain=/i);
});

test('ML forwarding does not send cookies or accept failed predictions', async () => {
  jest.spyOn(User, 'findById').mockResolvedValue({ _id: id });
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(
    Response.json({ prob_eligible: 0.7, prob_not_eligible: 0.3 })
  ).mockResolvedValueOnce(Response.json({ error: 'unavailable' }));
  const predict = () => request(app).post('/api/user/predict').set('Cookie', session).send({ age: 30 });
  await predict().expect(200);
  expect(fetch.mock.calls[0][1].headers).toEqual({
    'Content-Type': 'application/json',
    Authorization: 'Bearer mock-internal-token',
  });
  await predict().expect(502);
});

test('a stale Render URL cannot receive service credentials', async () => {
  jest.spyOn(User, 'findById').mockResolvedValue({ _id: id });
  const fetch = jest.spyOn(global, 'fetch');
  process.env.ANALYSIS_URL = 'https://legacy.example/analyse';
  await request(app).post('/api/user/analyse').set('Cookie', session).send({}).expect(503);
  expect(fetch).not.toHaveBeenCalled();
});

test('large uploads publish metadata only after the last owner-scoped chunk', async () => {
  const user = { _id: id, documents: [], save: jest.fn() };
  const fileId = new mongoose.Types.ObjectId();
  const chunk = 4 * 1024 * 1024;
  const size = chunk + 1;
  jest.spyOn(User, 'findById').mockResolvedValue(user);
  jest.spyOn(DocumentFile, 'create').mockResolvedValue({ _id: fileId, received: chunk });
  const append = jest.spyOn(DocumentFile, 'findOneAndUpdate').mockResolvedValue({
    _id: fileId, received: size, originalName: 'test.pdf', mimeType: 'application/pdf',
  });
  jest.spyOn(DocumentFile, 'updateOne').mockResolvedValue({ matchedCount: 1 });
  const upload = () => request(app).post('/api/user/documents/upload').set('Cookie', session)
    .field('documentType', 'BANK_STATEMENT').field('size', String(size));
  const first = await upload().field('offset', '0').attach('file', Buffer.alloc(chunk), 'test.pdf').expect(202);
  expect(user.documents).toHaveLength(0);
  await upload().field('offset', String(chunk)).field('uploadId', first.body.uploadId)
    .attach('file', Buffer.alloc(1), 'test.pdf').expect(200);
  expect(append.mock.calls[0][0]).toMatchObject({ owner: id, received: chunk, size });
  expect(user.documents[0]).toMatchObject({ fileId, size, status: 'PENDING' });
  jest.spyOn(DocumentFile, 'findOne').mockResolvedValue({
    chunks: [Buffer.from('abc'), Buffer.from('def')], originalName: 'test.pdf', mimeType: 'application/pdf',
  });
  const result = await request(app).get('/api/user/documents/BANK_STATEMENT/download')
    .set('Cookie', session).expect('Content-Disposition', /attachment/).expect(200);
  expect(result.body.toString()).toBe('abcdef');
});
