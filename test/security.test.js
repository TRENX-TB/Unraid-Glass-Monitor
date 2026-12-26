// What somebody else on the network, a hostile web page or a hostile second server could try. Each of these was a real weakness
// once, or would be one if a line went missing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Docker } from '../server/docker.js';
import { fromElsewhere, knownHost } from '../server/http.js';
import { shape, shapeLines, shapeProcs, shapeSystem } from '../server/shape.js';
import { forbidden, request } from '../server/web.js';
import { plain } from '../server/util.js';
import { listen, start, wait } from './helper.js';

test('a broken request can’t end either program', async () => {
  for (const program of ['index.js', 'data.js']) {
    const app = await start(program);
    for (const target of ['//', 'http://[', '/speed/ping?k=x', '/%'])
      for (const upgrade of ['Connection: Upgrade\r\nUpgrade: websocket\r\n', '']) {
        const s = net.connect(app.port, '127.0.0.1');
        s.on('error', () => {});
        s.write(`GET ${target} HTTP/1.1\r\nHost: x\r\n${upgrade}\r\n`);
        await wait(40);
        s.resetAndDestroy();
      }
    await wait(200);
    assert.ok(app.running(), `${program}: ${app.out}`);
    assert.equal((await app.ask('/healthz')).status, 200);
  }
});

test('a page that points its own name here gets nothing (DNS rebinding)', async () => {
  const host = (name, allowed) => knownHost({ headers: { host: name } }, allowed);
  for (const own of [
    '192.0.2.7:8420',
    '[2001:db8::1]:8420',
    'localhost:8420',
    'tower',
    'Tower:8420',
    'tower.local',
    'nas.home.arpa',
  ])
    assert.ok(host(own), own);
  for (const foreign of ['evil.example', 'local.evil.example:8420', 'tower.local.evil.example', '192.0.2.7.evil.example'])
    assert.ok(!host(foreign), foreign);
  assert.ok(host('monitor.example.com', ['monitor.example.com']));
  assert.ok(host('a.example.com', ['*.example.com']));
  assert.ok(!host('badexample.com', ['*.example.com']));

  const open = await start('index.js', { ALLOWED_HOSTS: 'monitor.example.com' });
  const at = (name, more = {}) => ({ headers: { Host: name, 'X-UM': '1', ...more } });
  assert.equal((await open.ask('/api/state', at('evil.example'))).status, 403);
  assert.equal((await open.ask('/api/state', at('monitor.example.com'))).status, 200);
  const page = await open.ask('/setup', at('my.example.org', { Accept: 'text/html' }));
  assert.equal(page.status, 403);
  assert.match(page.text, /ALLOWED_HOSTS=my\.example\.org/, 'it says what to do');
  assert.doesNotMatch((await open.ask('/setup', at('<script>x', { Accept: 'text/html' }))).text, /<script/);
  // with a password the browser has nothing to send along to a foreign name, so any name will do
  const locked = await start('index.js', { PASSWORD: 'correct horse' });
  assert.equal((await locked.ask('/setup', at('my.example.org'))).status, 200);
  assert.equal((await locked.ask('/api/state', at('my.example.org'))).status, 401);
});

test('other sites can’t press buttons here', async () => {
  assert.ok(fromElsewhere({ headers: { 'sec-fetch-site': 'cross-site' } }));
  assert.ok(!fromElsewhere({ headers: { 'sec-fetch-site': 'same-origin' } }));
  const app = await start('index.js');
  assert.equal((await app.post('/api/unit', { unit: 'F' }, { 'X-UM': '' })).status, 403);
  assert.equal((await app.post('/api/unit', { unit: 'F' }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await app.post('/api/unit', { unit: 'F' }, { 'Sec-Fetch-Site': 'same-origin' })).status, 200);
  for (const odd of ['5', '"x"', '[]', 'null']) {
    const headers = { 'Content-Type': 'application/json', 'X-UM': '1' };
    assert.equal((await app.ask('/api/send', { method: 'POST', headers, body: odd })).status, 400, odd);
  }
});

test('only the page’s own scripts run', async (t) => {
  if (!fs.existsSync(new URL('../public/index.html', import.meta.url))) return t.skip('the page isn’t built: npm run build');
  const app = await start('index.js');
  const { headers, text } = await app.ask('/setup');
  const policy = headers['content-security-policy'];
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /frame-ancestors 'none'/);
  const scripts = /script-src ([^;]*)/.exec(policy)[1];
  assert.doesNotMatch(scripts, /unsafe-inline|unsafe-eval|https?:|\*/);
  const known = (code) => scripts.includes(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  for (const [, code] of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)) assert.ok(known(code), code.slice(0, 60));
  for (const [, code] of text.matchAll(/\son[a-z]+="([^"$]+)"/g)) assert.ok(known(code), code);
  assert.ok(known("setAccent('blue')"), 'and the ones the kit writes later');
  assert.ok(!known('alert(1)'));
  assert.equal(headers['x-frame-options'], 'DENY');
  const framed = await start('index.js', { FRAME_ANCESTORS: "https://dash.example.com ;script-src'unsafe-inline'" });
  const loose = (await framed.ask('/setup')).headers;
  assert.match(loose['content-security-policy'], /frame-ancestors https:\/\/dash\.example\.com$/);
  assert.equal(loose['x-frame-options'], undefined);
});

test('signing in: a strict cookie, few guesses, nothing before it', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'um-sec-')), 'password');
  fs.writeFileSync(file, 'correct horse\n');
  const app = await start('index.js', { PASSWORD_FILE: file });
  for (const where of ['state', 'code', 'history?k=x', 'speed', 'icon/0123456789abcdef', 'logs?s=local&id=x'])
    assert.equal((await app.ask(`/api/${where}`)).status, 401, where);
  const cookie = async (more) =>
    String((await app.post('/api/login', { password: 'correct horse' }, more)).headers['set-cookie']);
  assert.match(await cookie(), /; HttpOnly; SameSite=Strict/);
  assert.doesNotMatch(await cookie(), /Secure/);
  assert.match(await cookie({ 'X-Forwarded-Proto': 'https' }), /; Secure/);
  const answers = [];
  for (let i = 0; i < 10; i++) answers.push((await app.post('/api/login', { password: `guess ${i}` })).status);
  assert.deepEqual([...new Set(answers)], [403, 429]);
  assert.equal((await app.post('/api/login', { password: 'correct horse' })).status, 429, 'also for the right one, for a while');
  assert.doesNotMatch(app.out, /correct horse|guess/);
});

test('one caller can’t keep the server busy', async () => {
  const app = await start('index.js');
  const answers = new Set();
  for (let i = 0; i < 90; i++) answers.add((await app.ask('/api/procs?s=nobody')).status);
  assert.ok(answers.has(429));
  assert.equal((await app.ask('/api/state')).status, 200, 'what the page needs goes on');
});

test('errors say what a person needs, and no more', async () => {
  const app = await start('index.js');
  const { text } = await app.post('/api/servers/add', { type: 'peer', url: 'http://127.0.0.1:1', key: { a: 1 } });
  assert.doesNotMatch(text, /node:|\.js:|at .*\(|syscall|127\.0\.0\.1/);
  const secret = await listen((q, res) => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"message":"from the inside"}');
  });
  await app.post('/api/send', { webhook: { url: secret } });
  assert.equal(JSON.parse((await app.post('/api/send/test', { to: 'webhook' })).text).error, 'Error 500');
});

test('no requests to where clouds keep their credentials, and no keys to strangers', async () => {
  for (const ip of ['169.254.169.254', '::ffff:169.254.169.254', 'fe80::1', '224.0.0.1', 'fd00:ec2::254'])
    assert.ok(forbidden(ip), ip);
  for (const ip of ['10.0.0.1', '172.16.0.1', '127.0.0.1', '::1', 'fd12::1', '2001:db8::1']) assert.ok(!forbidden(ip), ip);
  await assert.rejects(request('http://169.254.169.254/latest/meta-data/'), /isn’t allowed/);
  await assert.rejects(request('http://[fe80::1]/'), /isn’t allowed/);
  await assert.rejects(request('file:///etc/passwd'), /http/);
  const got = [];
  const other = await listen((q, res) => {
    got.push(q.headers);
    res.end('{}');
  });
  const first = await listen((q, res) => {
    res.writeHead(302, { Location: other });
    res.end();
  });
  await request(first, { redirect: 1, headers: { Authorization: 'Bearer secret', 'x-api-key': 'secret', Accept: 'text/plain' } });
  assert.equal(got[0].authorization, undefined);
  assert.equal(got[0]['x-api-key'], undefined);
  assert.equal(got[0].accept, 'text/plain');
});

test('whatever another server sends, it has the right form', () => {
  const odd = [
    null,
    5,
    'x',
    [],
    {},
    { docker: null, disks: 'x' },
    { docker: { items: [null, 5, { name: {} }] }, array: { parity: null } },
  ];
  for (const v of odd) {
    const s = shape(v);
    for (const k of ['disks', 'temps', 'fans', 'gpu', 'shares', 'services', 'jobs', 'notes', 'ups'])
      assert.ok(Array.isArray(s[k]), k);
    assert.ok(Array.isArray(s.docker.items) && Array.isArray(s.vms.items));
    assert.equal(typeof s.sys, 'object');
  }
  const c = shape({
    docker: {
      on: 1,
      items: [
        { id: 'a', name: '__proto__', cpu: 'NaN', web: 'javascript:alert(1)', icon: '../../config.json', ports: 'x', extra: 1 },
      ],
    },
  }).docker;
  assert.equal(c.on, false);
  assert.deepEqual(
    [c.items[0].cpu, c.items[0].web, c.items[0].icon, c.items[0].ports, c.items[0].extra],
    [null, '', '', [], undefined],
  );
  assert.equal(shape({ disks: Array(5000).fill({ name: 'd' }) }).disks.length, 200);
  assert.equal(shape({ sys: { host: 'x'.repeat(9999) } }).sys.host.length, 300);
  assert.deepEqual(shapeLines('x'), []);
  assert.deepEqual(shapeProcs(null).list, []);
  assert.equal(shapeSystem({ cpu: { sockets: '<b>' } }).cpu.sockets, null);
});

test('a hostile second server doesn’t bring the app down', async () => {
  const answers = [
    { sys: {}, docker: null },
    {
      sys: { host: { a: 1 } },
      online: true,
      at: Date.now(),
      cpu: 7,
      docker: { items: [null, { name: {} }] },
      disks: 'x',
      ups: [[]],
    },
    { sys: { host: '<b>' }, online: true, at: 1e20, array: { parity: null }, services: [null], jobs: [1], notes: [{ id: 5 }] },
  ];
  let n = 0;
  const evil = await listen((q, res) => res.end(JSON.stringify(answers[n])));
  const app = await start('index.js');
  await app.post('/api/servers/add', { type: 'peer', url: evil, key: 'whatever-code-123' });
  for (n = 0; n < answers.length; n++) {
    await app.ask('/api/state');
    await wait(5600);
    const s = await app.ask('/api/state');
    assert.equal(s.status, 200, s.text);
  }
  await wait(5000);
  assert.ok(app.running(), app.out);
  assert.doesNotMatch(app.out, /TypeError|RangeError/);
});

test('settings are readable by the app’s own user only', async () => {
  const app = await start('index.js');
  await app.post('/api/unit', { unit: 'C' });
  await wait(600);
  assert.equal(fs.statSync(path.join(app.dir, 'config.json')).mode & 0o077, 0);
});

test('Docker through a proxy that only lets questions through', async () => {
  const asked = [];
  const proxy = await listen((q, res) => {
    asked.push(`${q.method} ${q.url}`);
    if (q.method !== 'GET') res.writeHead(403).end();
    else res.end(q.url.startsWith('/containers/json') ? '[]' : '{}');
  });
  const d = new Docker(proxy.replace('http:', 'tcp:'));
  assert.ok(await d.there());
  assert.deepEqual(await d.list(''), []);
  await assert.rejects(d.act('a'.repeat(64), 'stop'));
  assert.deepEqual(asked, ['GET /containers/json?all=1', `POST /containers/${'a'.repeat(64)}/stop`]);
  assert.equal(await new Docker('unix:///nowhere').there(), false);
  await assert.rejects(new Docker('/nowhere').list(''), /isn’t mounted/);
});

test('the speed test’s side door is shut while no test runs', async () => {
  for (const program of ['index.js', 'data.js']) {
    const app = await start(program);
    assert.equal((await app.ask('/speed/down?k=x&n=10')).status, 403);
  }
});

test('the password is kept as a slow, salted hash, and guessing at once doesn’t help', async () => {
  const app = await start('index.js', { PASSWORD: 'correct horse' });
  const [cookie] = String((await app.post('/api/login', { password: 'correct horse' })).headers['set-cookie']).split(';');
  assert.equal((await app.ask('/api/state', { headers: { Cookie: cookie } })).status, 200);
  await wait(700);
  const c = JSON.parse(fs.readFileSync(path.join(app.dir, 'config.json'), 'utf8'));
  assert.match(c.salt, /^[0-9a-f]{32}$/);
  const quick = createHash('sha256')
    .update(cookie.split('=')[1] + 'correct horse')
    .digest('hex');
  assert.notEqual(c.sessions[0].h, quick);
  const all = await Promise.all(Array.from({ length: 20 }, () => app.post('/api/login', { password: 'wrong' })));
  assert.deepEqual([all.filter((r) => r.status === 403).length, all.filter((r) => r.status === 429).length], [8, 12]);
  // a changed password signs everybody out
  await app.stop();
  const other = await start('index.js', { PASSWORD: 'battery staple' }, app.dir);
  assert.equal((await other.ask('/api/state', { headers: { Cookie: cookie } })).status, 401);
});

test('text with HTML in it becomes plain text, however it is nested', () => {
  assert.equal(plain('Disk <b>1</b><br>is &lt;hot&gt;'), 'Disk 1\nis <hot>');
  assert.equal(plain('<scr<b>ipt>x</scr</b>ipt>'), 'x');
});
