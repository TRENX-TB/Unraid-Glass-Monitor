// Unraid Monitor: web page, API and the loop that watches every server.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import * as conf from './config.js';
import { Local } from './local.js';
import { Peer } from './peer.js';
import { meet } from './join.js';
import { atHome, find } from './find.js';
import { LIMIT, check as checkBackup, make as makeBackup, store as storeBackup } from './backup.js';
import { pretend } from './demo.js';
import { Updates } from './updates.js';
import { listen, where } from './listen.js';
import { shape } from './shape.js';
import { UnraidApi } from './unraidapi.js';
import { History } from './history.js';
import { Checks, tidyTarget } from './checks.js';
import { Alerts } from './alerts.js';
import { request } from './web.js';
import { log } from './util.js';
import { Bad, Limit, Tries, address, caller, fault, fromElsewhere, json, knownHost, overHttps, secret, send } from './http.js';
import { sharer } from './share.js';
import { carry, speedPath, startSpeed, stopSpeed } from './speed.js';
import { SpeedLog } from './speedlog.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  PUB = path.join(ROOT, 'public');
const { version: VERSION, repository } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const PASSWORD = secret('PASSWORD'),
  CONTROL = /^(1|yes|true|on)$/i.test(process.env.ALLOW_CONTROL || '');
const words = (v) =>
  String(v || '')
    .split(/[\s,]+/)
    .filter(Boolean);
const HOSTS = words(process.env.ALLOWED_HOSTS).map((h) => h.toLowerCase()),
  FRAMES = words(process.env.FRAME_ANCESTORS).filter((x) => !/[;']/.test(x));
const cfg = conf.load(),
  save = () => conf.save(cfg);
conf.save(cfg, true);
// What the app wants to save on its own account waits while the disk it would go to is asleep. What a person changes is saved at once
let asleep = false,
  owed = { cfg: false, hist: false };
const later = () => {
  if (asleep) owed.cfg = true;
  else save();
};
const hist = new History();
hist.load();
const checks = new Checks(cfg, hist, () => cfg.role !== 'client'),
  alerts = new Alerts(cfg, later),
  speeds = new SpeedLog();
const isClient = () => cfg.role === 'client';
let asked = null; // { at, by }: when a main one last asked for this server's readings
const updates = new Updates({
  repo: String(repository).replace(/^github:/, ''), // package.json is the one place that says where the project lives
  current: VERSION,
  enabled: () => cfg.updateCheck,
});
const live = new Map(); // server id → its collector
let seen = 0;
const watched = () => Date.now() - seen < 20000;

function attach(s) {
  const c = s.type === 'local' ? new Local() : s.type === 'peer' ? new Peer(s) : new UnraidApi(s);
  live.set(s.id, c);
  return c.start(watched);
}
const tone = () => {
  for (let i = 0; i < 99; i++) if (!cfg.servers.some((s) => s.tone === i)) return i;
  return 0;
};
const view = (s) => {
  const c = live.get(s.id),
    x = c ? c.snapshot() : shape({}),
    reach = c ? c.reach.state() : 'connecting';
  return {
    ...x,
    reach,
    online: reach === 'online',
    id: s.id,
    name: s.name || x.sys.host || s.host || 'Server',
    type: s.type,
    tone: s.tone,
    address: s.type === 'local' ? x.sys.ip || '' : s.url.replace(/^https?:\/\//, ''),
    control: CONTROL && (s.type !== 'peer' || !!x.control),
  };
};
const views = () => cfg.servers.map(view);

/** How far the first start is. Only a new install, or one that asked for it again, ever needs the setup page. */
const inSetup = () => !cfg.setup.done;
const setupState = () => ({ needed: inSetup(), again: inSetup() && cfg.setup.again });
const waiting = () => cfg.waiting.map((w) => w.name || w.host || 'Server');

/** A server that said who it is. One that came with a backup gets its old name, colour and history back. */
function place(m) {
  const w = cfg.waiting.find((x) => (x.uid && m.uid ? x.uid === m.uid : x.host && x.host.toLowerCase() === m.host.toLowerCase()));
  if (w) cfg.waiting = cfg.waiting.filter((x) => x !== w);
  const old = m.same && cfg.servers.find((x) => x.id === m.same);
  if (old) {
    live.get(old.id)?.stop();
    Object.assign(old, { type: m.type, host: m.host, url: m.url, key: m.key, pin: m.pin }, m.name ? { name: m.name } : {});
    log(`${m.host} is now at ${m.url}`);
    return old;
  }
  const s = {
    id: w ? w.id : conf.newId(),
    type: m.type,
    name: m.name || (w ? w.name : ''),
    host: m.host,
    url: m.url,
    key: m.key,
    pin: m.pin,
    tone: w && !cfg.servers.some((x) => x.tone === w.tone) ? w.tone : tone(),
    added: Date.now(),
  };
  cfg.servers.push(s);
  log(`Added ${m.host} (${m.url})`);
  return s;
}
/** Watches what this one's role needs: a client only reads the server it runs on. What a main one had set up is kept for later. */
function watch() {
  for (const s of cfg.servers) {
    const wanted = !isClient() || s.type === 'local';
    if (!wanted && live.has(s.id)) {
      live.get(s.id).stop();
      live.delete(s.id);
    }
  }
  const news = cfg.servers.filter((s) => !live.has(s.id) && (!isClient() || s.type === 'local'));
  return Promise.allSettled(news.map(attach));
}
const sayCode = () =>
  console.log(
    `\n    This one is a client. Code:  ${cfg.code}\n\n    On your main Unraid Monitor: Settings, Add a Server. Type this server's address and this code.\n`,
  );
const here = () => cfg.servers.map((s) => ({ ...view(s), url: s.url }));
const settle = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
async function addLocal() {
  if (!(await Local.available())) return false;
  if (!cfg.servers.some((s) => s.type === 'local'))
    cfg.servers.unshift({ id: 'local', type: 'local', name: '', url: '', key: '', tone: tone(), added: Date.now() });
  return true;
}

/* ---------- Demo Mode: pretend servers in front of the real ones, which stay watched ---------- */
let show = null; // { api, at: when it was last looked at }
function demo() {
  if (!cfg.demo) return (show = null);
  // a fresh one for whoever comes after a while, so that nothing somebody tried stays, and its times stay believable
  if (!show || Date.now() - show.at > 600000 || Date.now() - show.born > 12 * 3600000)
    show = { api: pretend(VERSION), born: Date.now() };
  show.at = Date.now();
  return show.api;
}
const NOT_IN_DEMO = 'Turn Demo Mode off first. This would be about your own servers';
const REAL = new Set(
  ['demo', 'setup', 'setup/test', 'reset', 'find', 'update', 'update/check', 'update/auto', 'logout', 'speed/start'].map(
    (x) => `/api/${x}`,
  ),
);
/** What the demo answers, or undefined when the question isn't for it. */
function fromDemo(p, input) {
  if (isClient()) return undefined;
  const api = !REAL.has(p) && !inSetup() && demo();
  if (!api) return undefined;
  if (p === '/api/state') return { ...api[p](), version: VERSION, password: !!PASSWORD, ...common() };
  if (!Object.hasOwn(api, p) || ['/api/code', '/api/servers/add', '/api/send', '/api/send/test', '/api/backup'].includes(p))
    throw new Bad(NOT_IN_DEMO);
  try {
    return api[p](input) || { ok: true };
  } catch (e) {
    throw new Bad(e.constructor === Error ? e.message : 'The demo has nothing like that');
  }
}

/* ---------- the loop ---------- */
// One odd reading must not end the whole app
const every = (ms, fn) =>
  setInterval(async () => {
    try {
      await fn();
    } catch (e) {
      console.error(e);
    }
  }, ms);
every(10000, () => {
  if (isClient()) return;
  const v = views();
  for (const s of v) if (s.online && Date.now() - s.at < 90000) hist.sample(s.id, s);
  alerts.tick(v, checks.list());
});
every(3600000, () => {
  owed.hist = true;
});
every(20000, async () => {
  const l = [...live.values()].find((c) => c instanceof Local);
  try {
    asleep = l ? await l.asleepHome() : false;
  } catch {
    asleep = false;
  }
  if (asleep) return;
  if (owed.hist) {
    owed.hist = false;
    hist.save();
  }
  if (owed.cfg) {
    owed.cfg = false;
    save();
  }
  // notifications that Unraid no longer has needn't stay on the list of dismissed ones
  for (const s of views())
    if (s.online) {
      const have = new Set(s.notes.map((n) => n.id));
      for (const k of Object.keys(cfg.hidden))
        if (k.startsWith(s.id + '/') && !have.has(k.slice(s.id.length + 1))) {
          delete cfg.hidden[k];
          later();
        }
    }
});

/* ---------- answers ---------- */
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
  },
  files = new Map();
let scripts;
try {
  scripts = fs.readFileSync(path.join(PUB, 'scripts.txt'), 'utf8');
} catch {
  console.error('The page isn’t built yet. Run: npm --prefix web-src ci && npm run build');
  process.exit(1);
}
// The page's own scripts, by their fingerprints (web-src/build.mjs writes them down). A script that got into the page any other
// way, through the name of a container for one, doesn't run. The speed test may ask other servers, so connections stay open
const POLICY = [
  "default-src 'none'",
  `script-src ${scripts.trim()}`,
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self' http: https: ws: wss:",
  'worker-src blob:',
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  `frame-ancestors ${FRAMES.join(' ') || "'none'"}`,
].join('; ');
const PAGE = {
  'Content-Security-Policy': POLICY,
  'X-Frame-Options': FRAMES.length ? undefined : 'DENY',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
function file(req, res, name) {
  const f = path.join(PUB, name);
  let c = files.get(name);
  const m = fs.statSync(f).mtimeMs;
  if (!c || c.m !== m) {
    const b = fs.readFileSync(f);
    c = { m, b, tag: `"${createHash('sha1').update(b).digest('hex').slice(0, 16)}"` };
    files.set(name, c);
  }
  const h = {
    'Content-Type': MIME[path.extname(name)] || 'application/octet-stream',
    ETag: c.tag,
    'Cache-Control': 'no-cache',
    ...(name.endsWith('.html') ? PAGE : {}),
  };
  if (req.headers['if-none-match'] === c.tag) {
    res.writeHead(304, JSON.parse(JSON.stringify(h)));
    res.end();
    return;
  }
  send(req, res, 200, c.b, h);
}

/* ---------- signing in, only when PASSWORD is set ---------- */
const tries = new Tries(8, 300000);
// Slow on purpose and with a salt: whoever gets hold of config.json can't try out passwords quickly
const slowly = promisify(scrypt);
let passKey = PASSWORD ? scryptSync(PASSWORD, cfg.salt, 32) : null;
const stamp = (c) => createHmac('sha256', passKey).update(c).digest('hex');
const cookie = (req) => ((req.headers.cookie || '').match(/(?:^|;\s*)um_session=([0-9a-f]{64})/) || [])[1];
const inside = (req) => {
  if (!PASSWORD) return true;
  const c = cookie(req);
  if (!c) return false;
  const h = stamp(c);
  return cfg.sessions.some((s) => s.h === h && Date.now() - s.at < 180 * 86400000);
}; // changing the password signs everyone out
async function signIn(req, res, body) {
  const who = caller(req);
  if (tries.blocked(who)) throw new Bad('Too many tries. Wait five minutes', 429);
  tries.wrong(who); // counted before the slow part, or many at once would all get through
  if (!PASSWORD || !timingSafeEqual(await slowly(String(body.password || ''), cfg.salt, 32), passKey)) {
    throw new Bad('That password isn’t right', 403);
  }
  tries.right(who);
  const c = randomBytes(32).toString('hex');
  cfg.sessions = [{ h: stamp(c), at: Date.now() }, ...cfg.sessions].slice(0, 30);
  save();
  const secure = overHttps(req) ? '; Secure' : '';
  send(
    req,
    res,
    200,
    { ok: true },
    { 'Set-Cookie': `um_session=${c}; Path=/; HttpOnly; SameSite=Strict; Max-Age=15552000${secure}` },
  );
}

/* ---------- container pictures: fetched once, kept in /data/icons ---------- */
const ICONS = path.join(conf.DATA, 'icons'),
  noIcon = new Map();
const sniff = (b) =>
  b[0] === 0x89 && b[1] === 0x50
    ? 'image/png'
    : b[0] === 0xff && b[1] === 0xd8
      ? 'image/jpeg'
      : b.subarray(0, 3).toString() === 'GIF'
        ? 'image/gif'
        : b.subarray(8, 12).toString() === 'WEBP'
          ? 'image/webp'
          : b[0] === 0 && b[1] === 0 && b[2] === 1
            ? 'image/x-icon'
            : /<svg[\s>]/i.test(b.subarray(0, 1000).toString())
              ? 'image/svg+xml'
              : '';
async function iconFile(req, res, key) {
  const f = path.join(ICONS, key);
  let b = null;
  try {
    b = fs.readFileSync(f);
  } catch {}
  if (!b) {
    if (noIcon.get(key) > Date.now()) throw new Bad('No picture', 404);
    let url = '';
    for (const s of views()) for (const c of s.docker ? s.docker.items : []) if (c.icon === key) url = c.iconUrl;
    if (!url) throw new Bad('No picture', 404);
    try {
      const r = await request(url, { redirect: 4, raw: true, max: 2e6, timeout: 12000 });
      if (r.status !== 200 || !sniff(r.buf)) throw new Error('not a picture');
      b = r.buf;
      fs.mkdirSync(ICONS, { recursive: true });
      if (fs.readdirSync(ICONS).length < 1000) fs.writeFileSync(f, b, { mode: 0o600 });
    } catch {
      if (noIcon.size > 5000) noIcon.clear();
      noIcon.set(key, Date.now() + 3600000);
      throw new Bad('No picture', 404);
    }
  }
  send(req, res, 200, b, {
    'Content-Type': sniff(b),
    'Cache-Control': 'private, max-age=604800',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  });
}

/* ---------- the API ---------- */
const server = (id) => {
  const s = cfg.servers.find((x) => x.id === id);
  if (!s) throw new Bad('That server is gone', 404);
  return s;
};
const text = (v, max = 60) =>
  String(v ?? '')
    .replace(/\p{Cc}/gu, '')
    .trim()
    .slice(0, max);
const hide = (s) => ({
  level: s.level,
  ended: s.ended,
  ntfy: s.ntfy && { url: s.ntfy.url, topic: s.ntfy.topic, token: !!s.ntfy.token },
  discord: s.discord && true,
  telegram: s.telegram && { chat: s.telegram.chat },
  webhook: s.webhook && { url: s.webhook.url.replace(/^(https?:\/\/[^/]+).*/, '$1/…') },
});
/** What both the real answer and the demo's hold. */
function common() {
  const { latest, newer, at, error, missing, auto, repo } = updates.status();
  return {
    now: Date.now(),
    demo: cfg.demo && !isClient(),
    role: cfg.role,
    setup: setupState(),
    waiting: waiting(),
    update: { latest, newer, at, error, missing, auto, repo },
  };
}
/** All a client's page shows. */
function clientState() {
  const l = cfg.servers.find((s) => s.type === 'local'),
    v = l && view(l);
  const me = { name: v?.name || '', os: v?.sys.os || '', address: v?.sys.ip || '', online: !!v?.online, error: v?.error || '' };
  const nothing = { servers: [], checks: [], alerts: [], log: [], speed: null, watch: {}, waiting: [] };
  return {
    version: VERSION,
    ...common(),
    control: CONTROL,
    password: !!PASSWORD,
    unit: cfg.unit,
    rules: cfg.rules,
    send: hide({}),
    ...nothing,
    me,
    asked,
  };
}
function state() {
  if (isClient() && !inSetup()) return clientState();
  return {
    version: VERSION,
    ...common(),
    control: CONTROL,
    password: !!PASSWORD,
    unit: cfg.unit,
    servers: views().map((s) => ({
      ...s,
      docker: s.docker && { ...s.docker, items: s.docker.items.map(({ iconUrl, home, ...c }) => c) },
      notes: s.notes.map((n) => (cfg.hidden[`${s.id}/${n.id}`] ? { ...n, hidden: true } : n)),
      control: s.control,
    })),
    checks: checks.list(),
    alerts: alerts.list(),
    log: alerts.log.filter((l) => l.until).slice(0, 60),
    speed: speeds.latest(),
    watch: cfg.watch,
    rules: cfg.rules,
    send: hide(cfg.send),
  };
}
const isKey = (k) => typeof k === 'string' && /^[\w.-]+(\/.+)?$/.test(k) && k.length < 300;
const ofServer = (k) => isKey(k) && cfg.servers.some((s) => k.startsWith(s.id + '/'));
const room = (o, k, most, what) => {
  if (!Object.hasOwn(o, k) && Object.keys(o).length >= most) throw new Bad(`${most} ${what} is the most`);
};

const GET = {
  '/api/state': (q, req, res) => {
    if (!cfg.demo) seen = Date.now();
    const b = JSON.stringify(fromDemo('/api/state') || state()),
      tag = `"${createHash('sha1')
        .update(b.replace(/"now":\d+/, ''))
        .digest('hex')
        .slice(0, 16)}"`;
    if (req.headers['if-none-match'] === tag) {
      res.writeHead(304, { ETag: tag });
      res.end();
    } else send(req, res, 200, b, { ETag: tag, 'Cache-Control': 'no-cache' });
  },
  '/api/history': (q) => {
    const out = {};
    for (const k of (q.get('k') || '').split('|').filter(isKey).slice(0, 24)) {
      const r = hist.read(k, q.get('r'));
      if (r) out[k] = r;
    }
    return out;
  },
  '/api/logs': async (q) => {
    const s = server(q.get('s'));
    return { lines: await live.get(s.id).logs(text(q.get('id'), 200)) };
  },
  '/api/system': (q) => live.get(server(q.get('s')).id).system(),
  '/api/procs': (q) => live.get(server(q.get('s')).id).procs(),
  '/api/sleep': (q) => hist.wakes(`${server(q.get('s')).id}/z/${text(q.get('d'), 60)}`) || {},
  '/api/speed': () => speeds.all(),
  '/api/code': () => ({ code: cfg.code, port: open[0] }),
  '/api/update': () => updates.status(),
  '/api/backup': (q, req, res) => {
    const out = makeBackup({ cfg, here: views(), hist, speeds });
    send(req, res, 200, out, {
      'Content-Disposition': `attachment; filename="${out.format}-${out.created.slice(0, 10)}.json"`,
    });
  },
};
const POST = {
  '/api/action': async (b) => {
    const s = view(server(b.server));
    if (!s.control) throw new Bad('Starting and stopping is turned off for this server', 403);
    await live.get(s.id).act(b.kind, String(b.id), String(b.what));
    log(`${s.name}: ${b.what} ${b.kind} ${String(b.name || b.id).slice(0, 60)}`);
    return { ok: true };
  },
  '/api/servers/add': async (b) => {
    if (cfg.servers.length >= 30) throw new Bad('30 servers is the most');
    const m = await meet(b, { here: here(), code: cfg.code }),
      s = place(m);
    save();
    await settle(attach(s), 4000);
    return { id: s.id, name: s.name || s.host, moved: !!m.same };
  },
  '/api/servers/rename': (b) => {
    server(b.id).name = text(b.name);
    save();
    return { ok: true };
  },
  '/api/servers/move': (b) => {
    const i = cfg.servers.findIndex((s) => s.id === b.id),
      j = i + (b.by < 0 ? -1 : 1);
    if (i >= 0 && cfg.servers[j]) {
      [cfg.servers[i], cfg.servers[j]] = [cfg.servers[j], cfg.servers[i]];
      save();
    }
    return { ok: true };
  },
  '/api/servers/remove': (b) => {
    const s = server(b.id);
    if (s.type === 'local') throw new Bad('This is the server the app runs on');
    live.get(s.id)?.stop();
    live.delete(s.id);
    cfg.servers = cfg.servers.filter((x) => x !== s);
    alerts.drop(s.id);
    hist.drop(s.id + '/');
    for (const o of [cfg.watch, cfg.hidden, cfg.muted]) for (const k of Object.keys(o)) if (k.startsWith(s.id + '/')) delete o[k];
    save();
    return { ok: true };
  },
  '/api/checks/add': async (b) => {
    const target = tidyTarget(b.target),
      c = { id: conf.newId(), name: text(b.name) || target.replace(/^https?:\/\//, '').replace(/\/$/, ''), target };
    if (cfg.checks.length >= 50) throw new Bad('50 checks is the most');
    cfg.checks.push(c);
    save();
    await Promise.race([checks.one(c), new Promise((r) => setTimeout(r, 5000))]);
    return { id: c.id, name: c.name };
  },
  '/api/checks/remove': (b) => {
    cfg.checks = cfg.checks.filter((c) => c.id !== b.id);
    checks.r.delete(b.id);
    hist.drop(`k/${b.id}`);
    alerts.on.delete(`check/${b.id}`);
    const l = alerts.log.find((x) => x.key === `check/${b.id}` && !x.until);
    if (l) l.until = Date.now();
    save();
    return { ok: true };
  },
  '/api/watch': (b) => {
    const s = server(b.server),
      k = `${s.id}/${b.kind === 'vm' ? 'vm' : 'container'}/${text(b.name, 200)}`;
    if (b.on) {
      room(cfg.watch, k, 2000, 'watched things');
      cfg.watch[k] = true;
    } else delete cfg.watch[k];
    save();
    return { ok: true };
  },
  '/api/mute': (b) => {
    if (typeof b.key === 'string' && alerts.on.has(b.key)) {
      if (b.on) cfg.muted[b.key] = true;
      else delete cfg.muted[b.key];
      save();
    }
    return { ok: true };
  },
  '/api/notes/hide': (b) => {
    for (const k of (Array.isArray(b.keys) ? b.keys : []).filter(ofServer).slice(0, 300)) {
      if (b.on === false) delete cfg.hidden[k];
      else {
        room(cfg.hidden, k, 5000, 'dismissed notifications');
        cfg.hidden[k] = 1;
      }
    }
    save();
    return { ok: true };
  },
  '/api/servers/tone': (b) => {
    const t = Number(b.tone);
    if (!(t >= 0 && t < 8)) throw new Bad('Unknown colour');
    server(b.id).tone = Math.floor(t);
    save();
    return { ok: true };
  },
  '/api/speed/start': async (b) => {
    if (cfg.demo) return startSpeed(null); // a real one, to this container
    const s = server(b.server);
    return live.get(s.id).speed();
  },
  '/api/speed/save': (b, req) => {
    const s = server(b.server),
      e = speeds.add(b, { id: s.id, name: view(s).name }, caller(req));
    log(
      `Speed test: ${e.kind}${speeds.names[e.dev] ? ` “${speeds.names[e.dev]}”` : ''} to ${e.name}, ${Math.round(e.down)} down, ${Math.round(e.up)} up (Mbps)`,
    );
    return e;
  },
  '/api/speed/name': (b) => {
    speeds.name(b.dev, text(b.name, 40));
    return { ok: true };
  },
  '/api/speed/remove': (b) => {
    speeds.remove(b.id);
    return { ok: true };
  },
  '/api/log/clear': () => {
    cfg.log = alerts.log = alerts.log.filter((l) => !l.until);
    save();
    return { ok: true };
  },
  '/api/rules': (b) => {
    for (const [k, d] of Object.entries(conf.RULES))
      if (k in b) {
        if (typeof d === 'boolean') cfg.rules[k] = !!b[k];
        else {
          const n = Number(b[k]);
          if (Number.isFinite(n))
            cfg.rules[k] = Math.round(Math.max(k === 'cpuTemp' ? 50 : 60, Math.min(k === 'cpuTemp' ? 105 : 100, n)));
        }
      }
    save();
    alerts.tick(views(), checks.list());
    return { ok: true };
  },
  '/api/unit': (b) => {
    cfg.unit = b.unit === 'F' ? 'F' : 'C';
    save();
    alerts.tick(views(), checks.list());
    return { ok: true };
  },
  '/api/send': (b) => {
    const S = cfg.send,
      url = (u) => {
        let x;
        try {
          x = new URL(text(u, 1000));
        } catch {
          throw new Bad('That address doesn’t look right');
        }
        if (!/^https?:$/.test(x.protocol)) throw new Bad('That address doesn’t look right');
        return x.href;
      };
    if ('level' in b) S.level = b.level === 'crit' ? 'crit' : 'all';
    if ('ended' in b) S.ended = !!b.ended;
    if ('ntfy' in b) {
      if (!b.ntfy) S.ntfy = null;
      else {
        const topic = text(b.ntfy.topic, 64);
        if (!/^[\w-]{1,64}$/.test(topic)) throw new Bad('A topic is letters, numbers, - and _');
        const to = url(b.ntfy.url || 'https://ntfy.sh').replace(/\/+$/, '');
        // the saved access token belongs to the address it was typed for, and never goes to another one
        const kept = b.ntfy.token === undefined && S.ntfy && S.ntfy.url === to ? S.ntfy.token : '';
        S.ntfy = { url: to, topic, token: text(b.ntfy.token, 300) || kept };
      }
    }
    if ('discord' in b) {
      if (!b.discord) S.discord = null;
      else {
        const u = url(b.discord.url);
        if (!/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(u))
          throw new Bad('A Discord webhook starts with https://discord.com/api/webhooks/');
        S.discord = { url: u };
      }
    }
    if ('telegram' in b) {
      if (!b.telegram) S.telegram = null;
      else {
        const token = text(b.telegram.token, 100),
          chat = text(b.telegram.chat, 60);
        if (!/^\d+:[\w-]{20,}$/.test(token)) throw new Bad('That bot token doesn’t look right');
        if (!/^-?\d+$|^@\w+$/.test(chat)) throw new Bad('A chat ID is a number, or @channel');
        S.telegram = { token, chat };
      }
    }
    if ('webhook' in b) S.webhook = b.webhook ? { url: url(b.webhook.url) } : null;
    save();
    return { ok: true };
  },
  '/api/send/test': async (b) => {
    const ch = String(b.to);
    if (!alerts.channels().includes(ch)) throw new Bad('Save it first');
    await alerts.deliver(ch, {
      title: 'Test from Unraid Monitor',
      text: 'Alerts will arrive here',
      level: 'warn',
      ended: false,
      server: '',
    });
    return { ok: true };
  },
  '/api/updates': async (b) => {
    const list = b.server ? [server(b.server)] : cfg.servers;
    await Promise.race([
      Promise.allSettled(list.map((s) => live.get(s.id).checkUpdates())),
      new Promise((r) => setTimeout(r, 20000)),
    ]);
    return { ok: true };
  },
  /* ---------- the setup page ---------- */
  '/api/find': async () => {
    const l = cfg.servers.find((s) => s.type === 'local'),
      names = views().flatMap((s) => [s.name, s.sys.host || '']);
    const near = [l && view(l).sys.ip, ...cfg.servers.filter((s) => s.url).map((s) => new URL(s.url).hostname)];
    return { found: await find([...near, ...lastHosts].filter(Boolean), { addresses: near, names }) };
  },
  '/api/setup/test': async (b) => {
    const m = await meet(b, { here: here(), code: cfg.code });
    return { name: m.host };
  },
  // all of it at once, or nothing: every new server is asked first, and only then is anything saved
  '/api/setup': async (b) => {
    if (!inSetup()) throw new Bad('The app is already set up', 409);
    if (b.cancel === true) {
      if (!cfg.setup.again) throw new Bad('Set the app up first');
    } else if (b.demo === true) {
      cfg.demo = true;
      cfg.role = 'main';
    } else if (b.role === 'client') {
      const l = cfg.servers.find((s) => s.type === 'local');
      if (!l) throw new Bad('A client has to run on an Unraid server, and this isn’t one');
      if (b.names && typeof b.names === 'object' && 'local' in b.names) l.name = text(b.names.local);
      cfg.role = 'client';
      asked = null;
      watch();
      log('This one is a client now');
      sayCode();
    } else {
      const want = Array.isArray(b.servers) ? b.servers : [],
        met = [];
      if (!want.length && !cfg.servers.length) throw new Bad('Add a server first, or turn on Demo Mode');
      if (want.length + cfg.servers.length > 30) throw new Bad('30 servers is the most');
      const asked = await Promise.allSettled(
        want.map((x) => meet(x && typeof x === 'object' ? x : {}, { here: here(), code: cfg.code })),
      );
      asked.forEach((r, i) => {
        const no = (why, at) => Object.assign(new Bad(why), { at: `servers.${i}.${at}` });
        if (r.status === 'rejected') throw r.reason instanceof Bad ? no(r.reason.message, r.reason.at || 'url') : r.reason;
        if (met.some((m) => m.url === r.value.url || (m.uid && m.uid === r.value.uid)))
          throw no('This is the same server as another one here', 'url');
        met.push(r.value);
      });
      if (!inSetup()) throw new Bad('The app is already set up', 409); // somebody else was faster
      for (const [id, name] of Object.entries(b.names && typeof b.names === 'object' ? b.names : {})) {
        const s = cfg.servers.find((x) => x.id === id);
        if (s) s.name = text(name);
      }
      if ('unit' in b) cfg.unit = b.unit === 'F' ? 'F' : 'C';
      cfg.demo = false;
      cfg.role = 'main';
      for (const s of met.map(place)) live.delete(s.id);
      await settle(watch(), 4000);
    }
    cfg.setup = { done: true, again: false };
    save();
    return { ok: true };
  },
  '/api/demo': (b) => {
    cfg.demo = !!b.on;
    show = null;
    save();
    return { ok: true };
  },
  '/api/backup': (b) => {
    if (cfg.demo && !inSetup()) throw new Bad(NOT_IN_DEMO);
    const out = storeBackup(checkBackup(b), { cfg, here: views(), hist, speeds, blank: inSetup() && !cfg.setup.again });
    owed.hist = true;
    save();
    log(`Backup imported: ${out.servers} servers, ${out.lines} lines of history, ${out.tests} speed tests`);
    return out;
  },
  '/api/reset': async (b) => {
    if (b.what === 'setup') {
      cfg.setup = { done: false, again: true };
      save();
      return { ok: true };
    }
    if (b.what !== 'everything') throw new Bad('Choose what to reset');
    if (b.confirm !== 'ERASE') throw new Bad('Type ERASE to confirm');
    await erase();
    return { ok: true };
  },
  '/api/update/check': () => updates.check(),
  '/api/update/auto': (b) => {
    cfg.updateCheck = !!b.on;
    save();
    return { ok: true };
  },
  '/api/logout': (b, req) => {
    const c = cookie(req);
    if (c && passKey) {
      const h = stamp(c);
      cfg.sessions = cfg.sessions.filter((s) => s.h !== h);
      save();
    }
    return { ok: true };
  },
};
/** Erase Everything: as if newly installed. What is in the container's own settings, like PASSWORD, stays. */
async function erase() {
  for (const c of live.values()) c.stop();
  live.clear();
  conf.wipe();
  for (const k of Object.keys(cfg)) delete cfg[k];
  Object.assign(cfg, conf.fresh());
  if (PASSWORD) passKey = scryptSync(PASSWORD, cfg.salt, 32);
  hist.s.clear();
  speeds.clear();
  checks.r.clear();
  alerts.clear();
  noIcon.clear();
  owed = { cfg: false, hist: false };
  show = null;
  await addLocal();
  conf.save(cfg, true);
  log('Everything was erased');
  await settle(Promise.allSettled(cfg.servers.map(attach)), 4000);
}

// for another server's Unraid Monitor, with this server's code
const mine = () => {
  const s = cfg.servers.find((x) => x.type === 'local');
  if (!s) throw new Bad('This copy isn’t watching a server of its own', 404);
  return s;
};
const share = sharer({
  code: () => cfg.code,
  reader: () => live.get(mine().id),
  about: () => ({ version: VERSION, ...(isClient() ? { dataOnly: true } : {}) }),
  control: CONTROL,
  onWatch: () => {
    seen = Date.now();
  },
});

/** What a browser shows at a public name that nobody allowed: how to allow it. */
const strangers = new Set(); // each name is only worth one line in the log
function stranger(req, res) {
  const name = String(req.headers.host)
    .replace(/:\d+$/, '')
    .replace(/[^\w.-]/g, '')
    .slice(0, 200);
  if (strangers.size < 50 && !strangers.has(name)) {
    strangers.add(name);
    log(`Refused a page opened as “${name}”. If that name is yours, set ALLOWED_HOSTS=${name}`);
  }
  const help = `This app doesn’t know the name “${name}”. If it’s yours, set ALLOWED_HOSTS=${name} for the container, or set a PASSWORD. Until then, open it by its IP address.`;
  if (!/text\/html/.test(req.headers.accept || '')) throw new Bad(help, 403);
  send(
    req,
    res,
    403,
    `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unraid Monitor</title><p>${help}</p>`,
    {
      'Content-Type': 'text/html; charset=utf-8',
    },
  );
}
// The page itself needs a few requests a second at most. What makes a server work, or sends something out, gets much less
const often = new Limit(1500, 50),
  seldom = new Limit(60, 2),
  COSTLY = new Set(
    [
      ...['logs', 'system', 'procs', 'servers/add', 'checks/add', 'speed/start', 'send/test', 'updates', 'action'],
      ...['find', 'setup', 'setup/test', 'backup', 'reset', 'update/check'],
    ].map((x) => `/api/${x}`),
  );
const CLIENT = new Set(
  ['state', 'code', 'update', 'update/check', 'update/auto', 'setup', 'reset', 'logout'].map((x) => `/api/${x}`),
);
// The addresses this app was opened at lately: which network is yours, for the search
const lastHosts = [];
function remember(req) {
  const ip = String(req.headers.host || '').replace(/:\d+$/, '');
  if (atHome(ip) && !lastHosts.includes(ip)) lastHosts.splice(0, lastHosts.length, ip, ...lastHosts.slice(0, 1));
}
const STATIC = new Set(fs.readdirSync(PUB).filter((f) => /\.(html|png|webmanifest|svg)$/.test(f)));
async function answer(req, res) {
  try {
    const u = address(req),
      p = u.pathname,
      get = req.method === 'GET' || req.method === 'HEAD';
    if (p === '/healthz') return send(req, res, 200, { ok: true, app: 'unraid-monitor' });
    if (speedPath(u)) return carry(req, res, speedPath(u)); // its key was handed out by /api/speed/start
    if (p.startsWith('/peer/')) {
      const out = await share(req, u);
      asked = { at: Date.now(), by: caller(req) };
      return send(req, res, 200, out);
    }
    often.check(caller(req));
    if (!PASSWORD && !knownHost(req, HOSTS)) return stranger(req, res);
    if (get && (p === '/' || p === '/setup')) {
      if (inSetup() === (p === '/setup')) {
        remember(req);
        return file(req, res, 'index.html');
      }
      res.writeHead(302, { Location: inSetup() ? '/setup' : '/', 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (get && STATIC.has(p.slice(1))) return file(req, res, p.slice(1));
    // a page on another site can't send this header, so it can't press buttons here
    if (!get && (req.headers['x-um'] !== '1' || fromElsewhere(req))) throw new Bad('Not allowed', 403);
    if (p === '/api/login' && req.method === 'POST') return await signIn(req, res, await json(req));
    if (p.startsWith('/api/') && !inside(req)) throw new Bad('Sign in first', 401);
    if (get && /^\/api\/icon\/[0-9a-f]{16}$/.test(p)) return await iconFile(req, res, p.slice(10));
    const routes = get ? GET : req.method === 'POST' ? POST : {};
    if (!Object.hasOwn(routes, p)) throw new Bad('Not found', 404);
    if (isClient() && !inSetup() && !CLIENT.has(p))
      throw new Bad('This one is a client. Your main Unraid Monitor shows everything');
    if (COSTLY.has(p)) seldom.check(caller(req));
    const input = get ? u.searchParams : await json(req, p === '/api/backup' ? LIMIT : undefined);
    // the state asks the demo itself, because it has to be compared with what the page has already
    const out = (p !== '/api/state' && fromDemo(p, input)) || (await routes[p](input, req, res));
    if (!res.headersSent) send(req, res, 200, out);
  } catch (e) {
    fault(req, res, e);
  }
}
process.on('unhandledRejection', (e) => console.error(e));

const readable = await addLocal();
if (!readable)
  log(
    cfg.servers.some((s) => s.type === 'local')
      ? 'Unraid’s state folder isn’t mounted: this server can’t be read'
      : 'Unraid’s state folder isn’t mounted: only other servers can be watched',
  );
save();
await settle(watch(), 6000);
updates.start();
const open = await listen(answer, 8420),
  n = cfg.servers.length;
log(
  `Unraid Monitor ${VERSION} on port ${open.join(' and ')}, ${isClient() ? 'client' : `watching ${n} server${n === 1 ? '' : 's'}`}${PASSWORD ? ', password on' : ''}${CONTROL ? ', start and stop allowed' : ''}`,
);
where(open);
if (isClient()) sayCode();
for (const sig of ['SIGTERM', 'SIGINT'])
  process.on(sig, () => {
    stopSpeed();
    conf.save(cfg, true);
    hist.save(true);
    process.exit(0);
  });
