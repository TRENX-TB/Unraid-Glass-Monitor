// npm test     Runs without Unraid, Docker or a network: the readers get text, and messages go to a server in this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
process.env.TZ = 'Europe/London';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'um-'));
const { parseCrontab, nextRun, parseCron, describe } = await import('../server/cron.js');
const { parseIni, plain, diskLabel } = await import('../server/util.js');
const { parseParityLog, parseSmart, shapeArray } = await import('../server/local.js');
const { parseStats, parseXml } = await import('../server/libvirt.js');
const { webUrl, toLines } = await import('../server/docker.js');
const { Alerts } = await import('../server/alerts.js');
const { History } = await import('../server/history.js');
const { RULES } = await import('../server/config.js');
const { tidyTarget } = await import('../server/checks.js');
const { tidyUrl } = await import('../server/web.js');

test('Unraid settings files', () => {
  const i = parseIni('version="7.2.3"\n["disk1"]\nname="disk1"\ntemp="*"\n[eth0]\nIPADDR:0="192.0.2.10"\nX="a\\"b"\n; note\n');
  assert.equal(i[''].version, '7.2.3');
  assert.equal(i.disk1.temp, '*');
  assert.equal(i.eth0['IPADDR:0'], '192.0.2.10');
  assert.equal(i.eth0.X, 'a"b');
  assert.equal(plain('45&#8201;&#176;C<br>&lt;b&gt;'), '45 °C\n<b>');
  assert.equal(diskLabel('disk12'), 'Disk 12');
  assert.equal(diskLabel('nvme_pool'), 'Nvme_pool');
});

test('schedules', () => {
  const from = new Date(2026, 11, 23, 20, 0).getTime(),
    at = (e, t = []) => {
      const d = new Date(nextRun(parseCron(e), from, t));
      return `${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
  assert.equal(at('40 3 * * *'), '12-24 3:40');
  assert.equal(at('*/15 * * * *'), '12-23 20:15');
  assert.equal(at('0 0 1 * *'), '1-1 0:00');
  assert.equal(at('30 4 * * 0'), '12-27 4:30');
  assert.equal(at('30 4 * * 7'), '12-27 4:30');
  assert.equal(at('0 9 29 2 *'), '2-29 9:00');
  const j = parseCrontab(
    '# Generated parity check schedule:\n0 2 * * 0 [[ $(date +%e) -le 7 ]] && /usr/local/sbin/mdcmd check NOCORRECT &> /dev/null || :\n# Generated system monitoring schedule:\n*/1 * * * * /usr/local/emhttp/plugins/dynamix/scripts/monitor &> /dev/null\n0 */6 * * * /usr/local/bin/my_job.sh > /dev/null\n*/5 * * * * /usr/local/emhttp/plugins/user.scripts/startCustom.php /boot/config/plugins/user.scripts/scripts/Sync Photos/script > /dev/null 2>&1',
  );
  assert.deepEqual(
    j.map((x) => x.name),
    ['Parity Check', 'My Job', 'Sync Photos'],
  );
  assert.equal(j[0].text, 'First Sunday of the Month at 02:00');
  assert.equal(new Date(nextRun(j[0].c, from, j[0].tests)).getDate(), 3);
  assert.equal(j[2].kind, 'script');
  assert.equal(describe(parseCron('0 4 * * 1,4')), 'Mondays, Thursdays at 04:00');
  assert.equal(describe(parseCron('17 3 5 1-6 2')), '17 3 5 1-6 2');
  assert.equal(parseCron('61 * * * *'), null);
  assert.equal(parseCron('nonsense'), null);
  // the hour that the clocks skip in spring doesn't exist: the next real run is a day later
  assert.equal(new Date(nextRun(parseCron('30 1 * * *'), new Date(2027, 2, 27, 12).getTime())).getDate(), 29);
});

test('parity, SMART and array', () => {
  const p = parseParityLog(
    '2026 Dec  6 21:01:19|68479|256700000|0|0|check P|17578328012\n2022 Nov 15 03:02:11|3600|210.0 MB/s|-4|7|recon D1\nrubbish\n',
  );
  assert.equal(p.length, 2);
  assert.equal(p[0].speed, 256700000);
  assert.equal(p[1].speed, 210e6);
  assert.equal(p[1].what, 'Disk Rebuild');
  assert.equal(p[1].code, -4);
  const s = parseSmart(
    '  5 Reallocated_Sector_Ct   0x0033   100   100   005    Pre-fail  Always       -       8\n  9 Power_On_Hours          0x0012   096   096   000    Old_age   Always       -       21344\n197 Current_Pending_Sector  0x0022   001   001   010    Old_age   Always   FAILING_NOW 16',
  );
  assert.equal(s.hours, 21344);
  assert.equal(s.items[0].v, 8);
  assert.equal(s.ok, false);
  assert.equal(
    parseSmart(
      'Critical Warning:                   0x00\nPercentage Used:                    7%\nPower On Hours:                     11,206',
    ).wear,
    7,
  );
  assert.equal(parseSmart('Device is in STANDBY mode'), null);
  const a = shapeArray(
    {
      mdState: 'STARTED',
      fsState: 'Started',
      mdResyncPos: '500',
      mdResyncSize: '1000',
      mdResyncDt: '10',
      mdResyncDb: '1000',
      mdResyncAction: 'check P',
    },
    [
      { kind: 'data', total: 100, used: 40, free: 60, status: 'DISK_OK' },
      { kind: 'parity', status: 'DISK_OK' },
    ],
  );
  assert.equal(a.pct, 40);
  assert.equal(a.parity.pct, 50);
  assert.equal(a.parity.eta, 5);
  assert.equal(a.parity.valid, true);
});

test('containers and VMs', () => {
  const c = { Ports: [{ PrivatePort: 8080, PublicPort: 9000 }] };
  assert.equal(webUrl('http://[IP]:[PORT:8080]/x', c, 'bridge', '203.0.113.2', '192.0.2.10'), 'http://192.0.2.10:9000/x');
  assert.equal(webUrl('http://[IP]:[PORT:8080]/', { Ports: [] }, 'br0', '192.0.2.50', '192.0.2.10'), 'http://192.0.2.50:8080/');
  assert.equal(webUrl('javascript:alert(1)', c, 'bridge', '', '1.2.3.4'), '');
  const l = toLines('2026-12-23T20:00:00.123456789Z \x1b[31mERROR no\x1b[0m\n\nplain');
  assert.equal(l[0].m, 'ERROR no');
  assert.equal(l[0].l, 'e');
  assert.equal(l[1].t, 0);
  const v = parseStats(
    "Domain: 'Win 11'\n  state.state=1\n  cpu.time=5\n  balloon.maximum=1024\n  net.0.rx.bytes=3\n  net.1.rx.bytes=4\n\nWin 11\n",
  );
  assert.equal(v.doms[0].state, 'running');
  assert.equal(v.doms[0].rx, 7);
  assert.deepEqual(v.rest, ['Win 11']);
  assert.equal(
    parseXml("<memory unit='GiB'>2</memory><vcpu placement='static'>4</vcpu><description>A &amp; B</description>").desc,
    'A & B',
  );
});

test('addresses', () => {
  assert.equal(tidyUrl('192.0.2.11', 8420), 'http://192.0.2.11:8420');
  assert.equal(tidyUrl('https://tower.local/x', 0), 'https://tower.local');
  assert.throws(() => tidyUrl(''));
  assert.equal(tidyTarget('192.0.2.10:22'), '192.0.2.10:22');
  assert.equal(tidyTarget('router.lan'), 'http://router.lan/');
  assert.throws(() => tidyTarget('file:///etc/passwd'));
  assert.throws(() => tidyTarget('1.1.1.1:99999'));
});

const S = (x = {}) => ({
  id: 'a',
  name: 'Tower',
  online: true,
  at: Date.now(),
  cpu: { pct: 5, temp: 50 },
  mem: { pct: 20 },
  temps: [],
  gpu: [],
  disks: [],
  docker: { items: [] },
  vms: { items: [] },
  services: [],
  ups: [],
  notes: [],
  array: null,
  ...x,
});
const cfg = (send = {}) => ({
  unit: 'C',
  created: 0,
  rules: { ...RULES },
  watch: {},
  muted: {},
  log: [],
  send: { level: 'all', ended: true, ntfy: null, discord: null, telegram: null, webhook: null, ...send },
});
const disk = {
  name: 'disk1',
  label: 'Disk 1',
  kind: 'data',
  temp: 47,
  hot: 45,
  max: 55,
  ok: true,
  errors: 0,
  pct: 50,
  status: 'DISK_OK',
  smart: null,
};

test('an alert waits, starts once, and ends once', () => {
  const c = cfg(),
    a = new Alerts(c, () => {}),
    out = [];
  a.push = (l) => out.push(...l.map(([x, end]) => `${end ? '-' : '+'}${x.title}`));
  const t = Date.now(),
    hot = [S({ disks: [disk] })],
    fine = [S({ disks: [{ ...disk, temp: 40 }] })];
  a.tick(hot, [], t);
  assert.equal(a.list().length, 0);
  a.tick(hot, [], t + 61000);
  assert.equal(a.list()[0].title, 'Disk 1 Is Hot');
  a.tick(hot, [], t + 71000);
  a.tick(fine, [], t + 80000);
  assert.equal(a.list().length, 1);
  a.tick(fine, [], t + 111000);
  assert.equal(a.list().length, 0);
  assert.deepEqual(out, ['+Disk 1 Is Hot', '-Disk 1 Is Hot']);
  assert.ok(c.log[0].until);
});
test('an offline server keeps its other alerts as they were', () => {
  const a = new Alerts(cfg(), () => {}),
    out = [];
  a.push = (l) => out.push(...l.map(([x, end]) => `${end ? '-' : '+'}${x.title}`));
  const t = Date.now(),
    bad = { ...disk, temp: 30, errors: 3 };
  a.tick([S({ disks: [bad] })], [], t);
  for (let i = 1; i < 20; i++) a.tick([S({ online: false, error: 'No answer' })], [], t + i * 10000);
  assert.deepEqual(out, ['+Disk 1 Has Read Errors', '+Tower Is Offline']);
  assert.equal(a.list().length, 2);
});
test('muted, switched off, and watched', () => {
  const c = cfg(),
    a = new Alerts(c, () => {});
  let n = 0;
  a.push = (l) => {
    n += l.length;
  };
  const t = Date.now(),
    bad = [S({ disks: [{ ...disk, temp: 30, errors: 3 }] })],
    ok = [S({ disks: [{ ...disk, temp: 30 }] })];
  a.tick(bad, [], t);
  c.muted['a/disk-errors-disk1'] = true;
  a.tick(ok, [], t + 1000);
  a.tick(ok, [], t + 40000);
  assert.equal(n, 1);
  assert.deepEqual(c.muted, {});
  c.rules.disks = false;
  a.tick(bad, [], t + 50000);
  assert.equal(a.list().length, 0);
  const off = (x) => [
    S({ docker: { items: [{ id: '1', name: 'web', state: 'exited', exit: 0, since: 1, status: 'Exited (0)', ...x }] } }),
  ];
  a.tick(off(), [], t + 1e5);
  a.tick(off(), [], t + 2e5);
  assert.equal(a.list().length, 0, 'stopped by hand is fine');
  c.watch['a/container/web'] = true;
  a.tick(off(), [], t + 3e5);
  a.tick(off(), [], t + 4e5);
  assert.equal(a.list()[0].title, 'web Isn’t Running');
  assert.equal(a.list()[0].level, 'crit');
});
test('a crash counts, an old one doesn’t', () => {
  const c = { ...cfg(), created: 1e12 },
    a = new Alerts(c, () => {});
  a.push = () => {};
  const x = (since) => [S({ docker: { items: [{ id: '1', name: 'web', state: 'exited', exit: 1, since, status: '' }] } })],
    t = Date.now();
  a.tick(x(1), [], t);
  a.tick(x(1), [], t + 90000);
  assert.equal(a.list().length, 0);
  a.tick(x(2e12), [], t + 91000);
  a.tick(x(2e12), [], t + 200000);
  assert.equal(a.list()[0].title, 'web Has Crashed');
});

test('messages arrive in each service’s own form', async () => {
  const got = [],
    srv = http.createServer((q, r) => {
      let b = '';
      q.on('data', (d) => {
        b += d;
      });
      q.on('end', () => {
        got.push([q.url, q.headers.authorization, JSON.parse(b)]);
        r.end('{"ok":true}');
      });
    });
  await new Promise((r) => srv.listen(0, r));
  const u = `http://127.0.0.1:${srv.address().port}`;
  const a = new Alerts(
    cfg({
      ntfy: { url: u, topic: 'tower', token: 'tk' },
      discord: { url: u + '/dc' },
      telegram: { token: '1:abc', chat: '42' },
      webhook: { url: u + '/hook' },
    }),
    () => {},
  );
  a.telegram = u;
  a.push([[{ name: 'Tower', title: 'Disk 1 Is Hot', text: '47 °C', level: 'crit' }, false]]);
  while (got.length < 4) await new Promise((r) => setTimeout(r, 10));
  srv.close();
  const by = Object.fromEntries(got.map((g) => [g[0], g]));
  assert.equal(by['/'][1], 'Bearer tk');
  assert.deepEqual(by['/'][2], {
    topic: 'tower',
    title: 'Tower: Disk 1 Is Hot',
    message: '47 °C',
    priority: 5,
    tags: ['rotating_light'],
  });
  assert.equal(by['/dc'][2].embeds[0].title, 'Tower: Disk 1 Is Hot');
  assert.equal(by['/bot1:abc/sendMessage'][2].chat_id, '42');
  assert.equal(by['/hook'][2].state, 'started');
});

test('history: averages, gaps, no answers, and a restart', async () => {
  const h = new History(),
    t = Math.floor(Date.now() / 60000) * 60000;
  for (let i = 0; i < 60; i++) if (i < 20 || i > 40) h.add('a/cpu', i, t - (60 - i) * 60000);
  h.add('k/x', 12, t - 60000, true);
  h.add('k/x', -1, t, true);
  const r = h.read('a/cpu', '24h', t);
  assert.equal(r.v.length, 288);
  assert.ok(r.v.at(-3) > 40);
  assert.ok(r.v.at(-8) === null);
  assert.equal(h.read('k/x', '24h', t).v.at(-1), -1);
  assert.equal(h.uptime('k/x'), 50);
  await h.save();
  const g = new History();
  g.load();
  assert.deepEqual(g.read('a/cpu', '24h', t), r);
  assert.equal(g.read('a/none', '1h'), null);
  g.drop('a/');
  assert.equal(g.read('a/cpu', '1h'), null);
});

test('the web server: password, other sites, other servers, commands', async () => {
  const port = 18420 + Math.floor(Math.random() * 1000),
    env = {
      ...process.env,
      PORT: port,
      PASSWORD: 'secret',
      HOST_ROOT: '/nowhere',
      DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'um-')),
    },
    p = spawn(process.execPath, [new URL('../server/index.js', import.meta.url).pathname], { env, stdio: 'ignore' }),
    u = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 80; i++) {
      try {
        await fetch(u + '/healthz');
        break;
      } catch (e) {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    const post = (path_, b, h = {}) =>
      fetch(u + path_, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UM': '1', ...h },
        body: JSON.stringify(b),
      });
    assert.equal((await fetch(u + '/')).status, 200);
    assert.equal((await fetch(u + '/api/state')).status, 401);
    assert.equal((await fetch(u + '/api/code')).status, 401);
    assert.equal((await post('/api/login', { password: 'wrong' })).status, 403);
    const r = await post('/api/login', { password: 'secret' }),
      ck = r.headers.get('set-cookie');
    assert.match(ck, /HttpOnly; SameSite=Strict/);
    const h = { cookie: ck.split(';')[0] };
    assert.equal((await fetch(u + '/api/state', { headers: h })).status, 200);
    assert.equal(
      (await fetch(u + '/api/rules', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: '{}' }))
        .status,
      403,
      'a form on another site can’t press buttons',
    );
    assert.equal((await post('/api/rules', { cpuTemp: 900 }, h)).status, 200);
    const s = await (await fetch(u + '/api/state', { headers: h })).json();
    assert.equal(s.rules.cpuTemp, 105);
    assert.equal(s.control, false);
    assert.equal((await fetch(u + '/peer/state', { headers: { Authorization: 'Bearer no' } })).status, 401);
    assert.equal((await fetch(u + '/../package.json')).status, 404);
    assert.equal((await fetch(u + '/%2e%2e/server/index.js')).status, 404);
    assert.equal((await fetch(u + '/api/constructor', { headers: h })).status, 404);
    assert.equal((await post('/api/logout', {}, h)).status, 200);
    assert.equal((await fetch(u + '/api/state', { headers: h })).status, 401);
    assert.equal(fs.statSync(path.join(env.DATA_DIR, 'config.json')).mode & 0o777, 0o600);
    for (let i = 0; i < 9; i++) await post('/api/login', { password: 'x' });
    assert.equal((await post('/api/login', { password: 'secret' })).status, 429);
  } finally {
    p.kill();
  }
});

test('the data container: no page, no settings, one code', async () => {
  const run = async (env, fn) => {
    const port = 19420 + Math.floor(Math.random() * 1000),
      p = spawn(process.execPath, [new URL('../server/data.js', import.meta.url).pathname], {
        env: {
          ...process.env,
          PORT: port,
          HOST_ROOT: '/nowhere',
          DOCKER_HOST: '/nowhere',
          LIBVIRT_SOCK: '/nowhere',
          UPS_HOST: '127.0.0.1',
          ...env,
        },
        stdio: 'ignore',
      }),
      u = `http://127.0.0.1:${port}`;
    try {
      for (let i = 0; i < 80; i++) {
        try {
          await fetch(u + '/healthz');
          break;
        } catch (e) {
          await new Promise((r) => setTimeout(r, 100));
        }
      }
      await fn((path_, o = {}) =>
        fetch(u + path_, {
          ...o,
          headers: { 'Content-Type': 'application/json', ...(o.code ? { Authorization: `Bearer ${o.code}` } : {}) },
        }),
      );
    } finally {
      p.kill();
    }
  };
  const code = '0123456789abcdef0123456789abcdef';
  await run({ CODE: code }, async (get) => {
    assert.equal((await get('/healthz')).status, 200);
    for (const x of ['/', '/index.html', '/api/state', '/api/code', '/api/pair']) assert.equal((await get(x)).status, 404, x);
    assert.equal((await get('/icon.png')).headers.get('content-type'), 'image/png');
    assert.equal((await get('/peer/state')).status, 401);
    assert.equal((await get('/peer/state', { code: 'x'.repeat(32) })).status, 401);
    const s = await (await get('/peer/state', { code })).json();
    assert.equal(s.dataOnly, true);
    assert.equal(s.control, false);
    assert.equal(s.online, false);
    assert.match(s.error, /isn’t mounted/);
    assert.equal(
      (await get('/peer/action', { method: 'POST', code, body: '{"kind":"container","id":"x","what":"stop"}' })).status,
      403,
    );
    for (let i = 0; i < 25; i++) await get('/peer/state', { code: 'no' });
    assert.equal((await get('/peer/state', { code })).status, 429);
  });
  // without one it makes its own, shows it in the log, and keeps it
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-')),
    said = async (env) => {
      let out = '';
      const p = spawn(process.execPath, [new URL('../server/data.js', import.meta.url).pathname], {
        env: {
          ...process.env,
          PORT: 19300 + Math.floor(Math.random() * 90),
          HOST_ROOT: '/nowhere',
          DOCKER_HOST: '/nowhere',
          LIBVIRT_SOCK: '/nowhere',
          DATA_DIR: dir,
          ...env,
        },
      });
      p.stdout.on('data', (d) => {
        out += d;
      });
      for (let i = 0; i < 100 && !/Code: /.test(out); i++) await new Promise((r) => setTimeout(r, 100));
      p.kill();
      return [(out.match(/Code:\s+(\S+)/) || [])[1], out];
    };
  const [one] = await said({ CODE: '' }),
    [two] = await said({}),
    [three, text3] = await said({ CODE: 'short' }),
    [four] = await said({ CODE: code });
  assert.match(one, /^[0-9a-f]{32}$/);
  assert.equal(two, one, 'the same after a restart');
  assert.equal(three, one);
  assert.match(text3, /too short/);
  assert.equal(four, code);
  assert.equal(fs.statSync(path.join(dir, 'code')).mode & 0o777, 0o600);
});

/* ---------- reading the server ---------- */
const { parseDmi } = await import('../server/sysinfo.js');
const { Local } = await import('../server/local.js');

test('libvirt is never asked for disk figures: they open the image of a stopped VM and wake its disk', () => {
  const src = fs.readFileSync(new URL('../server/libvirt.js', import.meta.url), 'utf8'),
    asked = src.match(/domstats[^;']*/g);
  assert.ok(asked.length);
  for (const q of asked) {
    assert.match(q, /--state/);
    assert.doesNotMatch(q, /--block/);
  }
  for (const f of fs.readdirSync(new URL('../server/', import.meta.url))) {
    const s = fs.readFileSync(new URL('../server/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(s.replace(/\/\/.*$/gm, ''), /smartctl|hdparm|sdspin/, f + ' asks a disk something');
  }
});

test('where the app keeps its own files, and whether saving there would wake a disk', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-')),
    l = new Local({ id: 'local' }),
    at = async (home) => {
      l.s.docker.items = [{ self: true, home }];
      return l.dataHome();
    };
  assert.deepEqual(await at('/mnt/disk3/appdata/x'), {
    path: '/mnt/disk3/appdata/x',
    where: 'Disk 3',
    array: true,
    disk: 'disk3',
  });
  assert.equal((await at('/mnt/cache/appdata/x')).array, false);
  assert.equal((await at('/mnt/nvme/appdata/x')).array, false);
  l.s.docker.items = [{ self: true, home: '/mnt/disk3/appdata/x' }];
  l.s.disks = [
    { name: 'disk3', kind: 'data', asleep: true },
    { name: 'disk1', kind: 'data', asleep: false },
  ];
  assert.equal(await l.asleepHome(), true);
  l.s.disks[0].asleep = false;
  assert.equal(await l.asleepHome(), false);
  fs.rmSync(dir, { recursive: true });
});

test('the firmware’s table of memory sticks', () => {
  const s = (type, body, strs) =>
      Buffer.concat([
        Buffer.from([type, 4 + body.length, 0, 0]),
        Buffer.from(body),
        ...(strs.length ? strs.map((x) => Buffer.from(x + '\0')) : [Buffer.from('\0')]),
        Buffer.from('\0'),
      ]),
    le = (n) => [n & 255, n >> 8];
  const stick = (mb, slot) =>
      s(
        17,
        [0, 0, 0, 0, 72, 0, 64, 0, ...le(mb), 9, 0, 1, 2, 0x1a, 0, 0, ...le(3200), 3, 0, 0, 4],
        [slot, 'BANK 0', 'Samsung', 'M391A2K43'],
      ),
    t = Buffer.concat([
      s(16, [3, 3, 5, 0, 0, 0, 8, 0xfe, 0xff, 2, 0], []),
      stick(16384, 'DIMM 0'),
      stick(0, 'DIMM 1'),
      s(127, [], []),
    ]),
    d = parseDmi(t);
  assert.equal(d.slots, 2);
  assert.equal(d.modules.length, 1);
  assert.deepEqual(
    [d.modules[0].bytes, d.modules[0].type, d.modules[0].speed, d.modules[0].maker, d.modules[0].part, d.ecc, d.max],
    [2 ** 34, 'DDR4', 3200, 'Samsung', 'M391A2K43', 'ECC', 2 ** 37],
  );
  for (let i = 0; i < 400; i++) {
    const b = Buffer.from(t.subarray(0, 1 + Math.floor(Math.random() * t.length)));
    for (let k = 0; k < 4; k++) b[Math.floor(Math.random() * b.length)] = Math.floor(Math.random() * 256);
    parseDmi(b);
  } // a broken table must not stop anything
});

test('speed tests: saved, named, refused when they make no sense; notifications hidden here only', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-')),
    port = 18490 + Math.floor(Math.random() * 90),
    env = { ...process.env, PORT: String(port), DATA_DIR: dir, HOST_ROOT: dir + '/host', SPEED_PORT: String(port + 100) },
    start = () => spawn(process.execPath, [new URL('../server/index.js', import.meta.url).pathname], { env, stdio: 'ignore' });
  fs.mkdirSync(dir + '/host/emhttp', { recursive: true });
  fs.writeFileSync(dir + '/host/emhttp/var.ini', 'version="7.2.3"\nNAME="Tower"\n');
  let p = start();
  const u = `http://127.0.0.1:${port}`,
    up = async () => {
      for (let i = 0; i < 60; i++) {
        try {
          if ((await fetch(u + '/healthz')).ok) return;
        } catch (e) {}
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    get = async (x) => (await fetch(u + x, { headers: { 'X-UM': '1' } })).json(),
    post = async (x, b) => {
      const r = await fetch(u + x, {
        method: 'POST',
        headers: { 'X-UM': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      });
      return [r.status, await r.json()];
    };
  try {
    await up();
    const id = (await get('/api/state')).servers[0].id,
      e = {
        server: id,
        dev: 'ab12cd34ef56ab78',
        kind: 'iPad',
        app: 'Safari',
        mode: 'bloat',
        down: 9410.4,
        up: 9388,
        ping: 0.3,
        pingDown: 2.1,
        pingUp: 1.4,
        pingBoth: 3,
        bytes: 1e10,
      };
    const [s1, r1] = await post('/api/speed/save', e);
    assert.equal(s1, 200);
    assert.equal(r1.down, 9410.4);
    assert.equal((await get('/api/state')).speed.kind, 'iPad');
    assert.equal((await get('/api/state')).speed.ip, undefined);
    for (const bad of [
      { ...e, down: -1 },
      { ...e, up: 'fast' },
      { ...e, down: null },
      { ...e, dev: '../../x' },
      { ...e, server: 'nobody' },
    ])
      assert.notEqual((await post('/api/speed/save', bad))[0], 200);
    assert.equal((await post('/api/speed/save', { ...e, kind: '<img src=x>', app: '<b>x</b>' }))[1].kind, 'Device');
    await post('/api/speed/name', { dev: e.dev, name: 'Kitchen iPad' });
    assert.equal((await get('/api/state')).speed.who, 'Kitchen iPad');
    assert.equal((await post('/api/notes/hide', { keys: [`${id}/x.notify`] }))[0], 200);
    assert.equal((await post('/api/servers/tone', { id, tone: 9 }))[0], 400);
    assert.equal((await post('/api/servers/tone', { id, tone: 4 }))[0], 200);
    p.kill();
    await new Promise((r) => p.on('exit', r));
    p = start();
    await up();
    assert.equal((await get('/api/speed')).log.length, 2, 'still there after a restart');
    assert.equal((await get('/api/state')).servers[0].tone, 4);
    assert.equal(JSON.parse(fs.readFileSync(dir + '/config.json')).hidden[`${id}/x.notify`], 1);
    await post('/api/speed/name', { dev: e.dev, name: '' });
    assert.equal((await get('/api/state')).speed.who, '');
    await post('/api/speed/remove', { id: 'all' });
    assert.equal((await get('/api/speed')).log.length, 0);
    assert.equal((await fetch(u + '/speed/down?k=nokey')).status >= 400, true);
    assert.equal(
      (await fetch(u + '/api/speed/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }))
        .status,
      403,
    );
  } finally {
    if (p.exitCode === null) {
      const gone = new Promise((r) => p.on('exit', r));
      p.kill();
      await gone;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  } // it saves on its way out
});

test('Colourful: every hue is readable, in both styles', async () => {
  const src = fs.readFileSync(new URL('../web-src/src/extra.js', import.meta.url), 'utf8'),
    cut = src.slice(src.indexOf('const lin ='), src.indexOf('const TONES')),
    pal = src.slice(src.indexOf('function palette('), src.indexOf('let tintT'));
  const { palette, contrast } = new Function(
      `const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), WHITE = [255, 255, 255];${cut}${pal};return { palette, contrast };`,
    )(),
    rgb = (s) => s.match(/\d+/g).map(Number);
  for (const dark of [true, false])
    for (let h = 0; h < 360; h += 5)
      for (const k of [1, 0.12])
        for (const chosen of [false, true]) {
          const p = palette([h, k, chosen], dark),
            page = rgb(p['--mbg']),
            cell = rgb(p['--mcell']),
            acc = rgb(p['--accent']),
            t = `hue ${h}, ${dark ? 'dark' : 'light'}`;
          assert.ok(contrast(page, [255, 255, 255]) >= 4.5, 'titles, ' + t);
          assert.ok(contrast(cell, acc) >= 4.4, 'accent on a card, ' + t);
          assert.ok(contrast(cell, dark ? [255, 255, 255] : [0, 0, 0]) >= 12, 'text on a card, ' + t);
          assert.ok(contrast(acc, p['--accent-ink'] === '#fff' ? [255, 255, 255] : [16, 16, 20]) >= 3, 'text on a button, ' + t);
        }
});

test('a second server whose code is the same as this one’s can be added; this server itself can’t', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-')),
    port = 18690 + Math.floor(Math.random() * 90),
    on = [],
    host = (n, guid) => {
      fs.mkdirSync(`${dir}/${n}/emhttp`, { recursive: true });
      fs.writeFileSync(`${dir}/${n}/emhttp/var.ini`, `version="7.2.3"\nNAME="${n}"\nflashGUID="${guid}"\n`);
      return `${dir}/${n}`;
    };
  const run = (f, env) => {
      const p = spawn(process.execPath, [new URL('../server/' + f, import.meta.url).pathname], {
        env: { ...process.env, ...env },
        stdio: 'ignore',
      });
      on.push(p);
      return p;
    },
    up = async (u) => {
      for (let i = 0; i < 100; i++) {
        try {
          if ((await fetch(u + '/healthz')).ok) return;
        } catch (e) {}
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    u = `http://127.0.0.1:${port}`,
    H = { 'X-UM': '1', 'Content-Type': 'application/json' },
    add = async (at, key) =>
      (
        await fetch(u + '/api/servers/add', {
          method: 'POST',
          headers: H,
          body: JSON.stringify({ type: 'peer', url: `127.0.0.1:${at}`, key }),
        })
      ).json();
  try {
    run('index.js', { HOST_ROOT: host('Tower', '0781-5571-0000-AAAA'), DATA_DIR: dir + '/a', PORT: String(port) });
    await up(u);
    const { code } = await (await fetch(u + '/api/code', { headers: H })).json();
    const second = host('Vault', '0781-5571-0000-BBBB');
    run('data.js', { HOST_ROOT: second, DATA_DIR: dir + '/b', PORT: String(port + 100), CODE: code });
    run('data.js', { HOST_ROOT: second, DATA_DIR: dir + '/c', PORT: String(port + 200), CODE: 'another-code-of-its-own' });
    await up(`http://127.0.0.1:${port + 100}`);
    await up(`http://127.0.0.1:${port + 200}`);
    assert.match((await add(port + 200, code)).error, /another code/);
    assert.match((await add(port, code)).error, /the server this app runs on/);
    assert.equal((await add(port + 100, code)).name, 'Vault');
  } finally {
    for (const p of on)
      if (p.exitCode === null) {
        const gone = new Promise((r) => p.on('exit', r));
        p.kill();
        await gone;
      }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
