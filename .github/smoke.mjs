import assert from 'node:assert/strict';

const origin = process.env.SMOKE_ORIGIN || 'https://servolend-ai.vercel.app';
const revision = process.argv[2];
async function check(path, status, type = '') {
  const response = await fetch(new URL(path, origin), {
    redirect: 'manual',
    signal: AbortSignal.timeout(45000),
  });
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  if (type) assert.ok(response.headers.get('content-type')?.includes(type), `${path} expected ${type}`);
  console.log(path, status, type);
  return response;
}

const html = await (await check('/', 200, 'text/html')).text();
const script = html.match(/src="(\/_next\/static\/[^"]+\.js[^"]*)"/)?.[1];
assert.ok(script, 'Missing Next.js entry script');
await check(script, 200, 'javascript');
for (const login of ['/login', '/admin/login']) await check(login, 200, 'text/html');
for (const [path, target] of [['/user', '/login'], ['/admin/dashboard', '/admin/login']]) {
  const response = await check(path, 307);
  assert.equal(new URL(response.headers.get('location'), origin).pathname, target);
}
const health = await (await check('/health', 200, 'application/json')).json();
assert.equal(health.status, 'ok');
const ready = await (await check('/api/ready', 200, 'application/json')).json();
assert.equal(ready.status, 'ready');
assert.equal(ready.ml, 'ready');
if (revision) assert.equal(ready.revision, revision);
await check('/api/auth/status', 401);
await check('/api/user/profile', 401);
await check('/api/unknown', 404, 'application/json');
for (const operation of ['predict', 'analyse']) {
  for (const [route, status] of [['user', 401], ['ml', 404]]) {
    const path = `/api/${route}/${operation}`;
    const response = await fetch(new URL(path, origin), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, status, `${path} expected ${status}, got ${response.status}`);
    console.log(path, response.status);
  }
}
