import assert from 'node:assert/strict';

const origin = 'https://servolend-ai.vercel.app';
const revision = process.argv[2];
async function check(path, status, type = '') {
  const response = await fetch(new URL(path, origin), {
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  if (type) assert.ok(response.headers.get('content-type')?.includes(type), `${path} expected ${type}`);
  console.log(path, status, type);
  return response;
}

const html = await (await check('/', 200, 'text/html')).text();
const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(script, 'Missing Vite entry script');
await check(script, 200, 'javascript');
assert.equal(await (await check('/user/profile', 200, 'text/html')).text(), html);
const health = await (await check('/health', 200, 'application/json')).json();
assert.equal(health.status, 'ok');
const ready = await (await check('/api/ready', 200, 'application/json')).json();
assert.equal(ready.status, 'ready');
if (revision) assert.equal(ready.revision, revision);
await check('/api/auth/status', 401);
await check('/api/user/profile', 401);
await check('/api/unknown', 404, 'application/json');
for (const operation of ['predict', 'analyse']) {
  for (const route of ['user', 'ml']) {
    const path = `/api/${route}/${operation}`;
    const response = await fetch(new URL(path, origin), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 401, `${path} expected authentication, got ${response.status}`);
    if (route === 'ml') assert.equal((await response.json()).detail, 'Unauthorized');
    console.log(path, response.status);
  }
}
