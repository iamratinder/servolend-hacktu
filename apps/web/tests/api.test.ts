import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { GET as health } from '@/app/health/route';
import { GET as apiHealth } from '@/app/api/health/route';
import { GET as ready } from '@/app/api/ready/route';
import { GET as unknown } from '@/app/api/[[...path]]/route';
import { POST as google } from '@/app/api/auth/google/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as status } from '@/app/api/auth/status/route';
import * as profile from '@/app/api/user/profile/route';
import * as loan from '@/app/api/user/loan-application/route';
import { PUT as preferences } from '@/app/api/user/preferences/route';
import { PUT as kyc } from '@/app/api/user/kyc-status/route';
import { GET as list } from '@/app/api/user/list/route';
import { GET as applications } from '@/app/api/user/applications/route';
import { POST as analyse } from '@/app/api/user/analyse/route';
import { POST as predict } from '@/app/api/user/predict/route';
import { GET as view } from '@/app/api/user/documents/[documentType]/route';
import { GET as download } from '@/app/api/user/documents/[documentType]/download/route';
import { PUT as review } from '@/app/api/user/documents/route';
import { PUT as documentStatus } from '@/app/api/user/documents/status/route';
import { POST as upload } from '@/app/api/user/documents/upload/route';
import { DocumentFile, User, type UserDocument } from '@/server/models';
import { currentUser } from '@/server/session';

const origin = 'https://app.example';
const secret = 'test-only';
const chunkSize = 4 * 1024 * 1024;
const context = { params: Promise.resolve({ documentType: 'BANK_STATEMENT' }) };
const nextHeaders = createRequire(import.meta.url)('next/headers') as typeof import('next/headers');
mongoose.set('bufferCommands', false);

beforeEach(() => {
  Object.assign(process.env, {
    MONGODB_URI: 'mongodb://127.0.0.1:1/unused',
    JWT_SECRET: secret,
    GOOGLE_CLIENT_ID: 'test-audience',
    VERCEL: '1',
    CLIENT_URL: origin,
    ML_URL: 'https://ml.internal.example/service/',
    ML_SERVICE_TOKEN: 'test-service',
  });
  mock.method(mongoose, 'connect', async () => mongoose);
});

afterEach(() => mock.restoreAll());

function fixture(role = 'USER') {
  const user = new User({ googleId: 'private', name: 'Borrower', email: 'test@example.org', role });
  mock.method(user, 'save', async () => user);
  return user;
}

function accounts(...users: UserDocument[]) {
  return mock.method(User, 'findById', async (id: string) =>
    users.find(user => String(user._id) === id) ?? null);
}

function request(user?: UserDocument, body?: unknown, query = '') {
  const headers = new Headers({ Authorization: 'Bearer untrusted' });
  // Existing Express sessions sign only userId and must continue working.
  if (user) headers.set('Cookie', `theme=dark; token=${jwt.sign({ userId: user._id }, secret)}`);
  if (body instanceof FormData) return new Request(origin + query, { method: 'POST', headers, body });
  if (body === undefined) return new Request(origin + query, { headers });
  headers.set('Content-Type', 'application/json');
  return new Request(origin + query, { method: 'PUT', headers, body: JSON.stringify(body) });
}

test('health and JSON 404 bypass Mongo; concurrent cold starts share one attempt and retry failures', async () => {
  const ml = mock.method(globalThis, 'fetch', async () => Response.json({ status: 'ready', features: 16 }));
  const connect = mock.method(mongoose, 'connect', async () => mongoose);
  connect.mock.mockImplementationOnce(async () => { throw new Error('offline'); });
  assert.equal(health().status, 200);
  assert.equal(apiHealth().status, 200);
  assert.equal(unknown().status, 404);
  assert.deepEqual(await unknown().json(), { error: 'Route not found' });
  assert.equal(connect.mock.callCount(), 0);
  assert.equal((await ready()).status, 503);
  const responses = await Promise.all([ready(), ready()]);
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
  assert.equal(connect.mock.callCount(), 2);
  assert.equal(String(ml.mock.calls[0].arguments[0]), `${process.env.ML_URL}health`);
  ml.mock.mockImplementationOnce(async () => new Response(null, { status: 401 }));
  assert.equal((await ready()).status, 503);
});

test('missing, expired and wrong-algorithm cookies fail before Mongo, including layout guards', async () => {
  const connect = mock.method(mongoose, 'connect', async () => mongoose);
  mock.method(nextHeaders, 'cookies', async () => ({ get: () => undefined }));
  assert.equal(await currentUser(), null);
  for (const handler of [status, profile.GET, predict, analyse, upload]) {
    assert.equal((await handler(request())).status, 401);
  }
  const payload = { userId: new mongoose.Types.ObjectId() };
  for (const token of ['invalid', jwt.sign(payload, secret, { expiresIn: -1 }),
    jwt.sign(payload, secret, { algorithm: 'HS384' })]) {
    const req = request();
    req.headers.set('Cookie', `token=${token}`);
    assert.equal((await status(req)).status, 401);
  }
  assert.equal(connect.mock.callCount(), 0);
});

test('Google verifies ID tokens for the configured audience and issues a host-only HS256 session', async () => {
  const admin = fixture('ADMIN');
  const verify = mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
    getPayload: () => ({ sub: 'private', email: admin.email, email_verified: true }),
  }));
  mock.method(User, 'findOneAndUpdate', async () => admin);
  const result = await google(request(undefined, { credential: 'id-token' }));
  assert.deepEqual(verify.mock.calls[0].arguments[0], { idToken: 'id-token', audience: 'test-audience' });
  const { user } = await result.json();
  assert.equal(user.role, 'ADMIN');
  assert.equal(user.id, String(admin._id));
  const cookie = result.headers.get('set-cookie')!;
  assert.match(cookie, /^token=.+; Path=\/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax$/);
  const value = cookie.split(';')[0].slice(6);
  const jwtData = jwt.verify(value, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  assert.equal(jwtData.userId, user.id);
  assert.equal(jwtData.exp! - jwtData.iat!, 604800);
  accounts(admin);
  mock.method(nextHeaders, 'cookies', async () => ({ get: () => ({ value }) }));
  assert.deepEqual(JSON.parse(JSON.stringify(await currentUser())), user);
  admin.role = 'USER';
  assert.equal((await (await status(request(admin))).json()).user.role, 'USER');
  assert.equal(logout().headers.get('set-cookie'), 'token=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax');
});

test('missing, unverified and invalid Google credentials cannot sign in', async () => {
  const verify = mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
    getPayload: () => ({ sub: 'private', email: 'test@example.org', email_verified: false }),
  }));
  assert.equal((await google(request(undefined, {}))).status, 400);
  assert.equal((await google(request(undefined, { credential: 'unverified' }))).status, 400);
  verify.mock.mockImplementationOnce(async () => { throw new Error('invalid token'); });
  assert.equal((await google(request(undefined, { credential: 'invalid' }))).status, 401);
});

test('profile, preference and loan writes cannot set role, verification or loan decisions', async () => {
  const user = fixture();
  accounts(user);
  const forged = { role: 'ADMIN', kycStatus: 'verified', documents: [{ status: 'VERIFIED' }] };
  assert.equal((await profile.PUT(request(user, forged))).status, 400);
  const saved = await profile.PUT(request(user, {
    ...forged, phone: '1234567890', address: 'Some street', occupation: 'Developer',
    employerName: 'Example', monthlyIncome: '5000', loanApplication: { status: 'approved' },
  }));
  assert.equal(saved.status, 200);
  const data = await saved.json();
  assert.equal(data.profileStatus, 'complete');
  assert.equal(data.googleId, undefined);
  assert.equal(data.__v, undefined);
  assert.equal((await preferences(request(user, { ...forged, preferredLanguage: 'Hindi' }))).status, 200);
  assert.equal(user.preferredLanguage, 'Hindi');
  assert.equal(user.role, 'USER');
  assert.equal(user.kycStatus, 'pending');
  assert.equal(user.documents.length, 0);
  assert.equal((await loan.PUT(request(user, { status: 'approved' }))).status, 400);
  assert.equal(user.loanApplication?.status, 'draft');
  const result = await loan.PUT(request(user, {
    status: 'submitted', age: '32', employment_len: 0, loan_intent: 'HOMEIMPROVEMENT',
  }));
  assert.equal(result.status, 200);
  assert.equal(user.loanApplication?.loan_intent, 'HOME_IMPROVEMENT');
  assert.equal(user.loanApplication?.employment_len, 0);
});

test('borrowers and loan officers cannot review records, browse accounts or target uploads', async () => {
  const borrower = fixture();
  const officer = fixture('LOAN_OFFICER');
  const find = accounts(borrower, officer);
  for (const user of [borrower, officer]) {
    for (const handler of [list, applications, kyc, review, documentStatus]) {
      assert.equal((await handler(request(user, { status: 'VERIFIED' }))).status, 403);
    }
    for (const handler of [view, download]) {
      assert.equal((await handler(request(user, undefined, `?userId=${borrower.id}`), context)).status, 403);
    }
  }
  assert.equal(find.mock.callCount(), 14); // No additional account lookup.
});

test('admins review only another account; downloads use that owner and never expose a legacy path', async () => {
  const admin = fixture('ADMIN');
  const user = fixture();
  accounts(admin, user);
  const documentName = 'BANK_STATEMENT';
  const fileId = new mongoose.Types.ObjectId();
  user.documents.push({ name: documentName, fileId });
  const body = { userId: user.id, documentName, status: 'VERIFIED' };
  assert.equal((await review(request(admin, { ...body, userId: admin.id }))).status, 403);
  assert.equal((await kyc(request(admin, { userId: admin.id, status: 'verified' }))).status, 403);
  assert.equal((await review(request(admin, body))).status, 200);
  assert.equal(user.documents[0].status, 'VERIFIED');
  const find = mock.method(DocumentFile, 'findOne', async () => ({
    chunks: [Buffer.from('abc'), Buffer.from('def')], originalName: 'test.pdf', mimeType: 'application/pdf',
  }));
  for (const handler of [view, download]) {
    const result = await handler(request(admin, undefined, `?userId=${user.id}`), context);
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('cache-control'), 'private, no-store');
    assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
    assert.match(result.headers.get('content-disposition')!, handler === view ? /inline/ : /attachment/);
    assert.equal(await result.text(), 'abcdef');
  }
  assert.deepEqual(find.mock.calls[0].arguments[0], { _id: fileId, owner: user._id });
  user.documents[0].fileId = undefined;
  user.documents[0].filePath = '/legacy';
  assert.equal((await view(request(user), context)).status, 410);
});

function multipart(bytes: number, size: number, offset = 0, uploadId?: string) {
  const form = new FormData();
  form.set('documentType', 'BANK_STATEMENT');
  form.set('size', String(size));
  form.set('offset', String(offset));
  if (uploadId) form.set('uploadId', uploadId);
  form.set('file', new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'test.pdf');
  return form;
}

test('4 MiB chunks are accepted exactly; publication waits for the final conditional append', async () => {
  const user = fixture();
  accounts(user);
  const size = chunkSize + 1;
  const fileId = new mongoose.Types.ObjectId();
  const create = mock.method(DocumentFile, 'create', async (data: object) =>
    new DocumentFile({ ...data, _id: fileId }));
  let received = chunkSize;
  const append = mock.method(DocumentFile, 'findOneAndUpdate', async () => {
    if (received === size) return null;
    received = size;
    return { _id: fileId, received, originalName: 'test.pdf', mimeType: 'application/pdf' };
  });
  const publish = mock.method(DocumentFile, 'updateOne', async () => ({ matchedCount: 1 }));
  assert.equal((await upload(request(user, multipart(size, size)))).status, 400);
  assert.equal((await upload(request(user, multipart(1, 10 * 1024 * 1024 + 1)))).status, 400);
  const first = await upload(request(user, multipart(chunkSize, size)));
  assert.equal(first.status, 202);
  const { uploadId } = await first.json();
  assert.equal(uploadId, String(fileId));
  assert.equal(user.documents.length, 0);
  assert.equal(publish.mock.callCount(), 0);
  const initial = create.mock.calls[0].arguments[0] as { expiresAt: Date; chunks: Buffer[] };
  assert.ok(initial.expiresAt.getTime() > Date.now() + 3_500_000);
  assert.equal(initial.chunks[0].length, chunkSize);
  const finish = () => upload(request(user, multipart(1, size, chunkSize, uploadId)));
  assert.equal((await finish()).status, 200);
  const filter = append.mock.calls[0].arguments[0] as { expiresAt: { $gt: Date } };
  assert.ok(filter.expiresAt.$gt instanceof Date);
  assert.deepEqual(filter, {
    _id: uploadId, owner: user._id, name: 'BANK_STATEMENT', originalName: 'test.pdf',
    mimeType: 'application/pdf', size, received: chunkSize, expiresAt: filter.expiresAt,
  });
  assert.equal(user.documents[0].status, 'PENDING');
  assert.deepEqual(user.documents[0].fileId, fileId);
  assert.deepEqual(publish.mock.calls[0].arguments, [
    { _id: fileId, owner: user._id }, { $unset: { expiresAt: 1 } },
  ]);
  assert.equal((await finish()).status, 409);
  assert.equal(publish.mock.callCount(), 1);
});

test('replacing a reviewed file resets its status and deletes only the prior owner-scoped file', async () => {
  const user = fixture();
  accounts(user);
  const oldId = new mongoose.Types.ObjectId();
  const fileId = new mongoose.Types.ObjectId();
  user.documents.push({ name: 'BANK_STATEMENT', fileId: oldId, status: 'VERIFIED' });
  mock.method(DocumentFile, 'create', async (data: object) => new DocumentFile({ ...data, _id: fileId }));
  mock.method(DocumentFile, 'updateOne', async () => ({ matchedCount: 1 }));
  const remove = mock.method(DocumentFile, 'deleteOne', async () => ({}));
  assert.equal((await upload(request(user, multipart(5, 5)))).status, 200);
  assert.equal(user.documents.length, 1);
  assert.equal(user.documents[0].status, 'PENDING');
  assert.deepEqual(user.documents[0].fileId, fileId);
  assert.deepEqual(remove.mock.calls[0].arguments, [{ _id: oldId, owner: user._id }]);
});

test('ML uses only internal credentials and validates predictions and deterministic reports', async () => {
  const user = fixture();
  accounts(user);
  const report = { message: 'Local report', source: 'calculator' };
  const fetchMock = mock.method(globalThis, 'fetch', async () => Response.json(report));
  fetchMock.mock.mockImplementationOnce(async () => Response.json({ prob_eligible: .7, prob_not_eligible: .3 }));
  assert.equal((await predict(request(user, { age: 30 }))).status, 200);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(String(url), `${process.env.ML_URL}api/ml/predict`);
  assert.equal(options?.redirect, 'error');
  assert.deepEqual(options?.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer test-service' });
  assert.equal((await predict(request(user, {}))).status, 502);
  assert.deepEqual(await (await analyse(request(user, {}))).json(), report);
  assert.equal(String(fetchMock.mock.calls[2].arguments[0]), `${process.env.ML_URL}api/ml/analyse`);
  delete process.env.ML_URL;
  assert.equal((await analyse(request(user, {}))).status, 503);
  assert.equal(fetchMock.mock.callCount(), 3);
});

test('analysis throttling is per account and preserves upstream validation errors', async () => {
  const user = fixture();
  const other = fixture();
  accounts(user, other);
  const fetchMock = mock.method(globalThis, 'fetch', async () => new Response(null, { status: 422 }));
  for (let i = 0; i < 5; i++) assert.equal((await analyse(request(user, {}))).status, 422);
  assert.equal((await analyse(request(user, {}))).status, 429);
  assert.equal((await analyse(request(other, {}))).status, 422);
  assert.equal(fetchMock.mock.callCount(), 6);
});
