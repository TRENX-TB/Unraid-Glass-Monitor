// The first start, moving to this version, Demo Mode, backups, erasing, the update check, and a network address of its own (br0).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { check, noSecrets } from '../server/backup.js';
import { atHome, unraidName } from '../server/find.js';
import { ports } from '../server/listen.js';
import { GRACE, Reach } from '../server/reach.js';
import { Updates, newer, notesFrom } from '../server/updates.js';
import { freePort, listen, start, wait } from './helper.js';

const HTML = { headers: { Accept: 'text/html' } };
const state = async (app) => JSON.parse((await app.ask('/api/state')).text);
const folder = (config) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-'));
  if (config) fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
  return dir;
};
/** Stands in for another server's Unraid Monitor Data. */
async function other(code, host = 'vault', uid = 'a'.repeat(16)) {
  const it = { asked: 0 };
  const url = await listen((q, r) => {
    it.asked++;
    const right = q.headers.authorization === `Bearer ${code}`;
    r.writeHead(it.down ? 500 : right ? 200 : 401, { 'Content-Type': 'application/json' });
    r.end(
      JSON.stringify(right ? { online: true, at: Date.now(), sys: { host, uid }, cpu: { pct: 7 } } : { error: 'Wrong code' }),
    );
  });
  return Object.assign(it, { url });
}
// what 1.4.0 left behind, with every kind of secret in it
const OLD = {
  created: 1,
  code: 'c'.repeat(32),
  servers: [
    {
      id: 's1',
      type: 'peer',
      name: 'Attic',
      host: 'attic',
      url: 'http://127.0.0.1:9',
      key: 'KEY-of-attic',
      pin: '',
      tone: 3,
      added: 1,
    },
  ],
  checks: [{ id: 'k1', name: 'Router', target: 'http://192.0.2.1/' }],
  watch: { 's1/container/authelia': true },
  rules: { cpuTemp: 77 },
  send: {
    level: 'crit',
    ntfy: { url: 'https://ntfy.sh', topic: 'TOPIC-mine', token: 'TOKEN-ntfy' },
    telegram: { token: '1:TOKEN-telegram-0123456789', chat: '5' },
  },
  unit: 'F',
  muted: {},
  hidden: { 's1/note.notify': 1 },
  sessions: [{ h: 'SESSION', at: 1 }],
  log: [],
};
const SECRETS = /KEY-of-attic|c{32}|TOKEN|TOPIC|SESSION|192\.0\.2\.1|127\.0\.0\.1/;

test('a new install starts with the setup page, and only that one', async () => {
  const app = await start('index.js');
  const first = await app.ask('/', HTML);
  assert.equal(first.status, 302);
  assert.equal(first.headers.location, '/setup');
  assert.equal(first.headers['cache-control'], 'no-store');
  assert.equal((await app.ask('/setup', HTML)).status, 200);
  assert.deepEqual((await state(app)).setup, { needed: true, again: false });
  assert.equal((await app.post('/api/setup', { cancel: true })).status, 400, 'there is nothing to go back to yet');
  assert.equal((await app.post('/api/setup', { servers: [] })).status, 400, 'nothing to watch');
  await app.stop();
  const later = await start('index.js', {}, app.dir);
  assert.equal((await later.ask('/', HTML)).headers.location, '/setup', 'a restart in the middle changes nothing');
  assert.equal((await later.post('/api/setup', { demo: true })).status, 200);
  assert.equal((await later.ask('/', HTML)).status, 200);
  assert.equal((await later.ask('/setup', HTML)).headers.location, '/');
  assert.equal((await later.post('/api/setup', { demo: true })).status, 409);
});

test('somebody who has the app already never sees the setup page, and keeps everything', async () => {
  for (const config of [OLD, {}]) {
    const app = await start('index.js', {}, folder(config));
    assert.equal((await app.ask('/', HTML)).status, 200);
    assert.equal((await app.ask('/setup', HTML)).headers.location, '/');
    assert.equal((await app.post('/api/setup', { servers: [] })).status, 409);
    await app.stop();
    const now = JSON.parse(fs.readFileSync(path.join(app.dir, 'config.json'), 'utf8'));
    for (const [k, v] of Object.entries(config)) {
      if (k === 'rules' || k === 'send') for (const [x, y] of Object.entries(v)) assert.deepEqual(now[k][x], y, `${k}.${x}`);
      else assert.deepEqual(now[k], v, k);
    }
  }
  // a broken file: the app starts without its settings, but it isn't a new install
  const dir = folder({});
  fs.writeFileSync(path.join(dir, 'config.json'), '{"servers":[');
  assert.equal((await (await start('index.js', {}, dir)).ask('/', HTML)).status, 200);
});

test('setting up saves all of it or nothing', async () => {
  const app = await start('index.js'),
    a = await other('A'.repeat(32), 'attic', '1'.repeat(16)),
    b = await other('B'.repeat(32), 'barn', '2'.repeat(16));
  const good = { type: 'peer', url: a.url, key: 'A'.repeat(32), name: ' <b>Attic</b> ' };
  for (const [bad, at] of [
    [{ ...good, url: b.url }, 'servers.1.key'],
    [{ ...good, url: '' }, 'servers.1.url'],
    [{ ...good, key: '' }, 'servers.1.key'],
    [{ ...good, type: 'x' }, 'servers.1.type'],
    [good, 'servers.1.url'],
    ['text', 'servers.1.type'],
    [{ ...good, url: `http://127.0.0.1:${await freePort()}` }, 'servers.1.url'],
  ]) {
    const r = await app.post('/api/setup', { servers: [good, bad], unit: 'F' });
    assert.equal(r.status, 400, r.text);
    assert.equal(JSON.parse(r.text).at, at, r.text);
    const s = await state(app);
    assert.equal(s.servers.length, 0);
    assert.equal(s.unit, 'C');
    assert.ok(s.setup.needed);
  }
  assert.deepEqual(JSON.parse((await app.post('/api/setup/test', good)).text), { name: 'attic' });
  const done = await app.post('/api/setup', { servers: [good, { type: 'peer', url: b.url, key: 'B'.repeat(32) }], unit: 'F' });
  assert.equal(done.status, 200, done.text);
  const s = await state(app);
  assert.deepEqual(
    s.servers.map((x) => [x.name, x.reach, x.online]),
    [
      ['<b>Attic</b>', 'online', true],
      ['barn', 'online', true],
    ],
  );
  assert.equal(s.unit, 'F');
  assert.doesNotMatch(JSON.stringify(s), /A{32}|B{32}/, 'no code goes back to the page');

  // Start Setup Again: everything stays, and it can be left as it was
  assert.equal((await app.post('/api/reset', { what: 'setup' })).status, 200);
  assert.deepEqual((await state(app)).setup, { needed: true, again: true });
  assert.equal((await app.ask('/', HTML)).headers.location, '/setup');
  assert.equal((await app.post('/api/setup', { cancel: true })).status, 200);
  assert.equal((await state(app)).servers.length, 2);
  await app.post('/api/reset', { what: 'setup' });
  const id = s.servers[0].id;
  assert.equal((await app.post('/api/setup', { names: { [id]: 'Loft', nobody: 'x' } })).status, 200);
  assert.deepEqual(
    (await state(app)).servers.map((x) => x.name),
    ['Loft', 'barn'],
  );
});

test('connecting, online, offline', async () => {
  const r = new Reach(),
    t = Date.now();
  assert.equal(r.state(t), 'connecting');
  assert.equal(r.state(t + GRACE + 100), 'offline');
  r.good();
  assert.equal(r.state(), 'online');
  r.bad();
  assert.equal(r.state(), 'online', 'one missed answer isn’t the end');
  r.bad();
  assert.equal(r.state(Date.now() + GRACE - 1000), 'online');
  assert.equal(r.state(Date.now() + GRACE), 'offline');
  r.good();
  assert.equal(r.state(), 'online');
  r.bad(true);
  assert.equal(r.state(), 'offline', 'a wrong code won’t get better by waiting');

  // a server that is away when the app starts: not offline yet, and no alert
  const app = await start('index.js', {}, folder(OLD));
  const s = await state(app);
  assert.equal(s.servers[0].reach, 'connecting');
  assert.equal(s.servers[0].online, false);
  // a wrong code says so at once
  const o = await other('right');
  const wrong = await start('index.js', {}, folder({ ...OLD, servers: [{ ...OLD.servers[0], url: o.url }] }));
  const w = (await state(wrong)).servers[0];
  assert.equal(w.reach, 'offline');
  assert.match(w.error, /different code/);
});

test('Demo Mode: pretend servers in front, the real ones untouched behind', async () => {
  const o = await other('KEY-of-attic'),
    app = await start('index.js', {}, folder({ ...OLD, servers: [{ ...OLD.servers[0], url: o.url }] }));
  const before = await state(app);
  assert.equal((await app.post('/api/demo', { on: true })).status, 200);
  const d = await state(app);
  assert.ok(d.demo);
  assert.deepEqual(
    d.servers.map((s) => s.name),
    ['Tower', 'Vault', 'Offsite'],
  );
  assert.ok(d.servers.every((s) => s.reach === 'online'));
  assert.doesNotMatch(JSON.stringify(d), /attic/i);
  // what somebody does in the demo reaches nothing real
  assert.equal((await app.post('/api/servers/rename', { id: 'vault', name: 'Renamed' })).status, 200);
  assert.equal((await app.post('/api/unit', { unit: 'C' })).status, 200);
  assert.equal((await app.post('/api/rules', { cpuTemp: 60, made: 'up' })).status, 200);
  assert.equal(
    (await app.post('/api/action', { server: 'local', kind: 'container', id: 'nextcloud-id', what: 'stop' })).status,
    200,
  );
  for (const [where, body] of [
    ['/api/servers/add', { type: 'peer', url: o.url, key: 'KEY-of-attic' }],
    ['/api/send', { ntfy: { topic: 'x' } }],
    ['/api/send/test', { to: 'ntfy' }],
    ['/api/backup', {}],
    ['/api/servers/rename', { id: 's1', name: 'x' }],
  ])
    assert.equal((await app.post(where, body)).status, 400, where);
  for (const where of ['/api/code', '/api/backup']) assert.equal((await app.ask(where)).status, 400, where);
  for (const q of [
    'system?s=local',
    'procs?s=vault',
    'logs?s=local&id=x',
    'history?k=local/cpu&r=1h',
    'speed',
    'sleep?s=vault&d=disk1',
  ])
    assert.equal((await app.ask(`/api/${q}`)).status, 200, q);
  assert.equal((await state(app)).servers[1].name, 'Renamed');
  const asked = o.asked;
  await wait(100);
  await app.post('/api/demo', { on: false });
  const after = await state(app);
  assert.deepEqual([after.unit, after.rules, after.servers.map((s) => s.name)], [before.unit, before.rules, ['Attic']]);
  assert.ok(o.asked >= asked);
  await app.stop();
  assert.doesNotMatch(fs.readFileSync(path.join(app.dir, 'config.json'), 'utf8'), /Renamed|Vault|Offsite/);
});

test('a backup holds no secrets, and gives everything else back', async () => {
  const o = await other('KEY-of-attic', 'attic', '3'.repeat(16)),
    old = await start('index.js', {}, folder({ ...OLD, servers: [{ ...OLD.servers[0], url: o.url }] }));
  const dev = '0123456789abcdef',
    speed = { server: 's1', dev, kind: 'iPhone', down: 900, up: 800, ping: 2 };
  assert.equal((await old.post('/api/speed/save', speed)).status, 200);
  await old.post('/api/speed/name', { dev, name: 'My Phone' });
  await wait(10500); // one reading for the history
  const got = await old.ask('/api/backup');
  assert.equal(got.status, 200, got.text);
  assert.match(got.headers['content-disposition'], /^attachment; filename="unraid-monitor-backup-\d{4}-\d\d-\d\d\.json"$/);
  assert.doesNotMatch(got.text, SECRETS);
  const file = JSON.parse(got.text);
  assert.ok(file.data.history.some((h) => h.line === 's1/cpu' && h.values.at(-1) === 7));

  // into a new install: the names and history wait for that server's code
  const app = await start('index.js');
  const r = await app.post('/api/backup', file);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(JSON.parse(r.text).waiting, ['Attic']);
  const s = await state(app);
  assert.deepEqual([s.unit, s.rules.cpuTemp, s.send.level, s.send.ntfy, s.waiting], ['F', 77, 'crit', null, ['Attic']]);
  assert.ok(s.setup.needed, 'a backup alone doesn’t finish the setup');
  assert.equal((await app.post('/api/setup', { servers: [{ type: 'peer', url: o.url, key: 'KEY-of-attic' }] })).status, 200);
  const now = await state(app),
    id = now.servers[0].id;
  assert.deepEqual([now.servers[0].name, now.servers[0].tone, now.waiting], ['Attic', 3, []]);
  assert.ok(now.watch[`${id}/container/authelia`]);
  const h = JSON.parse((await app.ask(`/api/history?k=${id}/cpu&r=24h`)).text)[`${id}/cpu`];
  assert.ok(h.v.includes(7), 'its old readings are in the chart');
  const sp = JSON.parse((await app.ask('/api/speed')).text);
  assert.deepEqual([sp.log.length, sp.log[0].down, sp.names[dev]], [1, 900, 'My Phone']);

  // a second time adds nothing, and what was changed here stays
  await app.post('/api/servers/rename', { id, name: 'Loft' });
  await app.post('/api/speed/name', { dev, name: 'New Name' });
  assert.equal(JSON.parse((await app.post('/api/backup', file)).text).tests, 0);
  assert.equal((await state(app)).servers[0].name, 'Loft');
  assert.equal(JSON.parse((await app.ask('/api/speed')).text).names[dev], 'New Name');
});

test('a damaged or hostile backup changes nothing', async () => {
  const app = await start('index.js', {}, folder(OLD));
  const file = JSON.parse((await app.ask('/api/backup')).text),
    settings = () => {
      const { sessions, log, ...c } = JSON.parse(fs.readFileSync(path.join(app.dir, 'config.json'), 'utf8'));
      return c;
    };
  await app.post('/api/unit', { unit: 'F' });
  await wait(600);
  const before = settings();
  const change = (fn) => {
    const c = structuredClone(file);
    fn(c, c.data);
    return c;
  };
  const line = { line: 's1/cpu', every: 60, last: 1, values: [1] };
  const bad = [
    {},
    { format: 'another-app-backup', version: 1, data: {} },
    change((c) => (c.version = 2)),
    change((c) => (c.version = '1')),
    change((c) => (c.data = null)),
    change((c) => (c.data = [])),
    change((c, d) => delete d.servers),
    change((c, d) => (d.servers[0].id = '__proto__')),
    change((c, d) => (d.servers[0].id = '../x')),
    change((c, d) => d.servers.push(d.servers[0])),
    change((c, d) => (d.servers[0].tone = 1e9)),
    change((c, d) => (d.settings.rules.cpuTemp = 5)),
    change((c, d) => (d.settings.rules.cpuTemp = '80')),
    change((c, d) => (d.settings.rules.offline = 'yes')),
    change((c, d) => (d.watched[0].server = 'nobody')),
    change((c, d) => (d.watched[0].kind = 'x')),
    change((c, d) => (d.watched = { length: 1 })),
    change((c, d) => (d.watched = Array(2001).fill(d.watched[0]))),
    change((c, d) => (d.history = [{ ...line, line: 's1/../x' }])),
    change((c, d) => (d.history = [{ ...line, line: 'k/k1' }])),
    change((c, d) => (d.history = [{ ...line, every: 1 }])),
    change((c, d) => (d.history = [{ ...line, last: 1e12 }])),
    change((c, d) => (d.history = [{ ...line, values: Array(3000).fill(1) }])),
    change((c, d) => (d.history = [{ ...line, values: ['1'] }])),
    change((c, d) => (d.history = [{ ...line, values: [1e300] }])),
    change((c, d) => (d.speed.tests = [{ id: 'x', at: 1, dev: 'nope', down: 1, up: 1 }])),
    change((c, d) => (d.speed.tests = [null])),
    change((c, d) => (d.speed.devices = [{ dev: '__proto__', name: 'x' }])),
  ];
  for (const [i, b] of bad.entries()) {
    const r = await app.post('/api/backup', b);
    assert.equal(r.status, 400, `${i}: ${r.text}`);
    assert.match(JSON.parse(r.text).error, /^This backup can’t be used: /, String(i));
  }
  const raw = (body) =>
    app.ask('/api/backup', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-UM': '1' }, body });
  assert.equal((await raw('{"format":')).status, 400);
  await raw(`{"x":"${'x'.repeat(33 * 1024 * 1024)}"}`).then(
    (r) => assert.equal(r.status, 413),
    (e) => assert.match(e.code, /ECONNRESET|EPIPE/), // cut off in the middle
  );
  await wait(600);
  assert.deepEqual(settings(), before);
  // names are taken as text, and stay text
  const named = change((c, d) => (d.servers[0].name = '<img src=x onerror=alert(1)>'));
  assert.equal(check(named).servers[0].name, '<img src=x onerror=alert(1)>');
  assert.throws(() => noSecrets({ a: [{ apiKey: 1 }] }), /doesn’t belong/);
});

test('Erase Everything leaves nothing in the folder', async () => {
  const o = await other('KEY-of-attic'),
    dir = folder({ ...OLD, servers: [{ ...OLD.servers[0], url: o.url }] });
  for (const f of ['config.json.unreadable', 'config.json.tmp']) fs.writeFileSync(path.join(dir, f), 'TOKEN-ntfy');
  fs.mkdirSync(path.join(dir, 'icons'));
  fs.writeFileSync(path.join(dir, 'icons', 'x'), 'x');
  const app = await start('index.js', {}, dir);
  await app.post('/api/speed/save', { server: 's1', dev: '0123456789abcdef', down: 1, up: 1 });
  for (const no of [{}, { what: 'everything' }, { what: 'everything', confirm: 'erase' }])
    assert.equal((await app.post('/api/reset', no)).status, 400);
  assert.equal((await state(app)).servers.length, 1);
  await app.post('/api/unit', { unit: 'C' }); // a change that is about to be saved doesn't bring anything back
  assert.equal((await app.post('/api/reset', { what: 'everything', confirm: 'ERASE' })).status, 200);
  const all = () =>
    fs
      .readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => fs.readFileSync(path.join(f.parentPath, f.name), 'latin1'))
      .join('\n');
  await wait(700);
  assert.doesNotMatch(all(), SECRETS);
  assert.doesNotMatch(all(), /attic|authelia/i);
  const s = await state(app);
  assert.deepEqual([s.servers, s.checks, s.speed, s.unit, s.setup.needed], [[], [], null, 'C', true]);
  assert.equal((await app.ask('/', HTML)).headers.location, '/setup');
  const asked = o.asked;
  await wait(6000);
  assert.equal(o.asked, asked, 'and nobody is asked with the old code any more');
  await app.stop();
  assert.doesNotMatch(all(), SECRETS);
});

test('a saved ntfy token never goes to another address', async () => {
  const app = await start('index.js', {}, folder(OLD));
  const token = async () => (await state(app)).send.ntfy.token;
  assert.equal((await app.post('/api/send', { ntfy: { topic: 'other', url: 'https://ntfy.sh/' } })).status, 200);
  assert.equal(await token(), true, 'same address: kept');
  assert.equal((await app.post('/api/send', { ntfy: { topic: 'other', url: 'https://ntfy.example.com' } })).status, 200);
  assert.equal(await token(), false);
  await wait(600);
  assert.doesNotMatch(fs.readFileSync(path.join(app.dir, 'config.json'), 'utf8'), /TOKEN-ntfy/);
});

test('is there a newer version?', async () => {
  assert.ok(newer('1.10.0', '1.9.9'));
  assert.ok(!newer('1.5.0', '1.5.0'));
  for (const silly of ['1.5', '1.5.0-beta', 'v2.0.0', '99999.0.0', '', null, {}, '1.5.0\n'])
    assert.ok(!newer(silly, '1.4.0'), String(silly));
  const text =
    '# Changelog\n\n## 1.6.0\n\n### New\n- **Bold** and `code` and [a link](https://evil.example)\n  goes on\n\n## 1.5.0\n- old\n';
  assert.equal(notesFrom(text, '1.5.0'), '1.6.0\n\nNew\n- Bold and code and a link goes on');

  let how = new Map();
  const base = await listen((q, r) => {
    const f = how.get(q.url);
    if (typeof f !== 'function') return r.writeHead(404).end();
    return f(r);
  });
  const says = (body) => (r) => r.end(body);
  const ask = async (files) => {
    how = new Map(Object.entries(files));
    return new Updates({ repo: 'a/b', current: '1.5.0', enabled: () => true, base }).check();
  };
  const good = await ask({ '/package.json': says('{"version":"1.6.0"}'), '/CHANGELOG.md': says(text) });
  assert.deepEqual([good.latest, good.newer, good.error], ['1.6.0', true, '']);
  assert.match(good.notes, /^1\.6\.0/);
  for (const [files, error] of [
    [{}, /no public version/],
    [
      { '/package.json': (r) => r.writeHead(302, { Location: '/other' }).end(), '/other': says('{"version":"9.0.0"}') },
      /reach GitHub/,
    ],
    [{ '/package.json': says(`{"version":"9.0.0","x":"${'x'.repeat(7e4)}"}`) }, /more than expected/],
    [{ '/package.json': says('{"version":"9.9.9<b>"}') }, /no version number/],
    [{ '/package.json': says('null') }, /no version number/],
    [{ '/package.json': says('<html>') }, /something unexpected/],
    [{ '/package.json': (r) => r.destroy() }, /reach GitHub/],
    [{ '/package.json': (r) => r.writeHead(500).end() }, /answered 500/],
  ]) {
    const u = await ask(files);
    assert.match(u.error, error);
    assert.deepEqual([u.latest, u.newer], [null, false]);
  }
});

test('br0: the port from the template as well as its own', async () => {
  assert.deepEqual(ports(8420, {}), [8420]);
  assert.deepEqual(ports(8420, { TCP_PORT_8420: '8420' }), [8420]);
  assert.deepEqual(ports(8420, { TCP_PORT_8420: '9000', TCP_PORT_8422: '9002' }), [8420, 9000]);
  assert.deepEqual(ports(8420, { PORT: '80', TCP_PORT_8420: '9000', TCP_PORT_80: '81' }), [80, 81, 9000]);
  for (const v of ['', 'x', '0', '70000', '1.5']) assert.deepEqual(ports(8421, { TCP_PORT_8421: v }), [8421], v);
  for (const [program, usual] of [
    ['index.js', 8420],
    ['data.js', 8421],
  ]) {
    const port = await freePort(),
      app = await start(program, { [`TCP_PORT_${usual}`]: port });
    assert.equal((await fetch(`http://127.0.0.1:${port}/healthz`)).status, 200);
    assert.match(app.out, new RegExp(`on port ${app.port} and ${port}`));
  }
});

test('searching: only at home, and only what is Unraid', () => {
  for (const ip of ['192.168.1.4', '10.0.0.9', '172.16.0.1', '172.31.9.9']) assert.ok(atHome(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '127.0.0.1', '169.254.1.1', '192.168.1', 'tower', '', undefined])
    assert.ok(!atHome(ip), String(ip));
  const page = (title, more = 'docs.unraid.net') => `<html><title>${title}</title>${more}`;
  assert.equal(unraidName(200, {}, page('Tower/Login')), 'Tower');
  assert.equal(unraidName(200, {}, page('Bob&#039;s &amp; Co/Login')), 'Bob’s & Co');
  assert.equal(unraidName(200, {}, page('Router/Login', '')), null);
  assert.equal(unraidName(200, {}, page('Welcome')), null);
  assert.equal(unraidName(302, { location: 'https://192-168-1-4.abc.myunraid.net/login' }, ''), '');
  assert.equal(unraidName(302, { location: 'https://evil.example/myunraid.net/login' }, ''), null);
});

test('behind a proxy, one stranger’s wrong passwords don’t shut out everybody', async () => {
  const guess = (app, who, password) => app.post('/api/login', { password }, { 'X-Forwarded-For': who });
  const app = await start('index.js', { PASSWORD: 'right', TRUST_PROXY: '1' });
  for (let i = 0; i < 9; i++) await guess(app, `203.0.113.${i}, 198.51.100.7`, 'wrong');
  assert.equal((await guess(app, '203.0.113.1, 198.51.100.7', 'right')).status, 429);
  assert.equal((await guess(app, '198.51.100.8', 'right')).status, 200);
  // without it the header is only a claim
  const plain = await start('index.js', { PASSWORD: 'right' });
  for (let i = 0; i < 9; i++) await guess(plain, `198.51.100.${i}`, 'wrong');
  assert.equal((await guess(plain, '198.51.100.99', 'right')).status, 429);
});

test('one app, main or client', async () => {
  const host = fs.mkdtempSync(path.join(os.tmpdir(), 'um-host-'));
  fs.mkdirSync(path.join(host, 'emhttp'));
  fs.writeFileSync(path.join(host, 'emhttp', 'var.ini'), 'NAME="Vault"\nversion="7.2.3"\nflashGUID="0781-5571-AAAA-1234"\n');
  assert.equal(
    (await (await start('index.js')).post('/api/setup', { role: 'client' })).status,
    400,
    'only on a server it can read',
  );
  const client = await start('index.js', { HOST_ROOT: host });
  assert.equal((await client.post('/api/setup', { role: 'client' })).status, 200);
  const s = await state(client);
  assert.deepEqual([s.role, s.me.name, s.servers, s.asked], ['client', 'Vault', [], null]);
  const { code } = JSON.parse((await client.ask('/api/code')).text);
  assert.ok(client.out.includes(code), 'its code is in the log');
  for (const [where, body] of [
    ['/api/servers/add', {}],
    ['/api/demo', { on: true }],
    ['/api/unit', { unit: 'F' }],
    ['/api/speed/remove', {}],
  ])
    assert.equal((await client.post(where, body)).status, 400, where);
  assert.equal((await client.ask('/api/history?k=local/cpu')).status, 400);

  // a main one that had it under an older address and code goes on with the same server, its name and its history
  const main = await start('index.js');
  const at = `http://127.0.0.1:${client.port}`;
  assert.equal((await main.post('/api/setup', { servers: [{ type: 'peer', url: at, key: code, name: 'Mine' }] })).status, 200);
  const [one] = (await state(main)).servers;
  assert.deepEqual([one.name, one.dataOnly, one.reach], ['Mine', true, 'online']);
  assert.ok((await state(client)).asked.at > 0);
  assert.equal((await main.post('/api/servers/add', { type: 'peer', url: at, key: code })).status, 400, 'not twice');
  const moved = JSON.parse(
    (await main.post('/api/servers/add', { type: 'peer', url: `http://localhost:${client.port}`, key: code })).text,
  );
  assert.deepEqual([moved.id, moved.name, moved.moved], [one.id, 'Mine', true]);
  assert.equal((await state(main)).servers.length, 1);

  await client.stop();
  const again = await start('index.js', { HOST_ROOT: host }, client.dir);
  assert.equal((await state(again)).role, 'client', 'also after a restart');
  await again.post('/api/reset', { what: 'setup' });
  assert.equal((await again.post('/api/setup', { servers: [] })).status, 200);
  const now = await state(again);
  assert.deepEqual([now.role, now.servers.length], ['main', 1]);
});
