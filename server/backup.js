// Export and import in one JSON file: names, choices, 30 days of readings and the speed tests. Never a code, key, token, password or address, so
// after an import each other server needs its code once more. What's in a file isn't trusted: every value is checked before the first is used.
import net from 'node:net';
import { RULES, newId } from './config.js';
import { Bad } from './http.js';
import { isDevice, result } from './speedlog.js';

const FORMAT = 'unraid-monitor-backup',
  VERSION = 1;
export const LIMIT = 32 * 1024 * 1024;
const SECRET = /pass(word|wd)?|token|secret|api_?key|^key$|^code$|credential|auth|cookie|e-?mail|address|^url$|^ip$/i;

/* a second pair of eyes: a field that sounds like a secret stops the export */
export function noSecrets(v) {
  if (Array.isArray(v)) v.forEach(noSecrets);
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      if (SECRET.test(k)) throw new Error(`“${k}” doesn’t belong in a backup`);
      noSecrets(x);
    }
  return v;
}

/** here: the servers as the page sees them. */
export function make({ cfg, here, hist, speeds }) {
  const known = [
    ...cfg.servers.map((s) => {
      const sys = here.find((x) => x.id === s.id).sys,
        host = s.type === 'local' ? sys.host : s.host; // the name it gives itself, never the address that was typed
      return {
        id: s.id,
        uid: sys.uid || '',
        type: s.type,
        name: s.name,
        host: net.isIP(host || '') ? '' : host || '',
        tone: s.tone,
      };
    }),
    ...cfg.waiting.map(({ id, uid, type, name, host, tone }) => ({ id, uid, type, name, host, tone })),
  ];
  const parts = (o) =>
    Object.keys(o).map((k) => {
      const i = k.indexOf('/');
      return [k.slice(0, i), k.slice(i + 1)];
    });
  const data = {
    servers: known,
    settings: { unit: cfg.unit, updateCheck: cfg.updateCheck, rules: cfg.rules, level: cfg.send.level, ended: cfg.send.ended },
    watched: parts(cfg.watch).map(([server, rest]) => {
      const i = rest.indexOf('/');
      return { server, kind: rest.slice(0, i), name: rest.slice(i + 1) };
    }),
    dismissed: parts(cfg.hidden).map(([server, id]) => ({ server, id })),
    history: hist.pack(
      known.map((s) => s.id),
      LIMIT * 0.75,
    ),
    speed: {
      tests: speeds.log.map(({ ip, ...e }) => e),
      devices: Object.entries(speeds.names).map(([dev, name]) => ({ dev, name })),
    },
  };
  return { format: FORMAT, version: VERSION, created: new Date().toISOString(), data: noSecrets(data) };
}

/* ---------- looking at a file ---------- */
const bad = (why) => {
  throw new Bad(`This backup can’t be used: ${why}`);
};
const ID = /^[a-z0-9][a-z0-9-]{0,19}$/i;
const text = (v, max, empty = false) => {
  if (typeof v !== 'string') bad('a name is missing');
  const t = v
    .replace(/\p{Cc}/gu, '')
    .trim()
    .slice(0, max);
  return t || empty ? t : bad('a name is missing');
};
const list = (v, max, each) => (Array.isArray(v) && v.length <= max ? v.map(each) : bad('a list is damaged'));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : bad('a part of it is damaged'));
const number = (v, min, max) => (typeof v === 'number' && v >= min && v <= max ? v : bad('a number is out of range'));
const flag = (v) => (typeof v === 'boolean' ? v : bad('a switch is neither on nor off'));

/** Everything in the file, checked, in a new object. Throws at the first thing that isn't right. */
export function check(file) {
  if (!file || file.format !== FORMAT) bad('it wasn’t made by this app');
  if (!Number.isInteger(file.version) || file.version < 1) bad('it doesn’t say which version it is');
  if (file.version > VERSION) bad('it was made by a newer version of the app. Update first');
  const d = obj(file.data),
    s = obj(d.settings),
    r = obj(s.rules),
    sp = obj(d.speed),
    ids = new Set();
  const servers = list(d.servers, 60, (x) => {
    const id = obj(x).id;
    if (typeof id !== 'string' || !ID.test(id) || ids.has(id)) bad('a server is damaged');
    ids.add(id);
    if (!['local', 'peer', 'api'].includes(x.type)) bad('a server is damaged');
    return {
      id,
      uid: /^[0-9a-f]{16}$/.test(x.uid) ? x.uid : '',
      type: x.type,
      name: text(x.name, 60, true),
      host: text(x.host, 60, true),
      tone: Math.floor(number(x.tone, 0, 99)),
    };
  });
  const of = (id) => (ids.has(id) ? id : bad('something in it belongs to no server'));
  const rules = {};
  for (const [k, def] of Object.entries(RULES))
    if (Object.hasOwn(r, k))
      rules[k] =
        typeof def === 'boolean' ? flag(r[k]) : Math.round(number(r[k], k === 'cpuTemp' ? 50 : 60, k === 'cpuTemp' ? 105 : 100));
  return {
    servers,
    settings: {
      unit: s.unit === 'F' ? 'F' : 'C',
      updateCheck: flag(s.updateCheck),
      rules,
      level: s.level === 'crit' ? 'crit' : 'all',
      ended: flag(s.ended),
    },
    watched: list(d.watched, 2000, (x) => ({
      server: of(obj(x).server),
      kind: ['vm', 'container'].includes(x.kind) ? x.kind : bad('a watched container is damaged'),
      name: text(x.name, 200),
    })),
    dismissed: list(d.dismissed, 5000, (x) => ({ server: of(obj(x).server), id: text(x.id, 250) })),
    history: list(d.history, 12000, (x) => {
      const m =
        /^([^/]+)\/((?:cpu|mem|temp|rx|tx|hot|used|io|ups)|(?:d|z)\/[^\p{Cc}]{1,80}|c\/[^\p{Cc}]{1,200}\/(?:cpu|mem)|v\/[^\p{Cc}]{1,200}\/cpu)$/u.exec(
          typeof obj(x).line === 'string' ? x.line : '',
        );
      if (!m) bad('a line of the history is damaged');
      if (x.every !== 60 && x.every !== 900) bad('a line of the history is damaged');
      return {
        server: of(m[1]),
        line: m[2],
        every: x.every,
        last: Math.floor(number(x.last, 0, Date.now() / 1000 / x.every + 1)),
        values: list(x.values, 2880, (v) => (v === null || v === -1 ? null : number(v, -100, 1e15))),
      };
    }),
    tests: list(sp.tests, 500, (x) => {
      if (typeof obj(x).id !== 'string' || !/^\w{1,20}$/.test(x.id)) bad('a speed test is damaged');
      let e;
      try {
        e = result(x);
      } catch {
        bad('a speed test is damaged');
      }
      return {
        id: x.id,
        at: number(x.at, 0, Date.now() + 864e5),
        server: of1(x.server),
        name: text(x.name, 60, true),
        ip: '',
        ...e,
      };
    }),
    devices: list(sp.devices, 200, (x) => (isDevice(obj(x).dev) ? [x.dev, text(x.name, 40)] : bad('a device is damaged'))),
  };
}
const of1 = (v) => (typeof v === 'string' && ID.test(v) ? v : ''); // a test may be of a server that is long gone

/* ---------- taking it in ---------- */
const same = (a, b) => (a.uid && b.uid ? a.uid === b.uid : !!a.host && a.host.toLowerCase() === (b.host || '').toLowerCase());

/** Adds what isn't here yet; what is here wins. b: from check(). blank: a new install, which may take over the colours too. */
export function store(b, { cfg, here, hist, speeds, blank }) {
  const now = here.map((s) => ({ id: s.id, uid: s.sys.uid || '', host: s.sys.host || '' })),
    id = new Map(); // a server's id in the file → its id here
  for (const s of b.servers) {
    const it = now.find((x) => same(x, s)) || cfg.waiting.find((x) => same(x, s));
    if (it) {
      id.set(s.id, it.id);
      const mine = cfg.servers.find((x) => x.id === it.id);
      if (mine && !mine.name) mine.name = s.name;
      if (mine && blank) mine.tone = s.tone;
      continue;
    }
    // not here yet: its name and history wait until its code is typed
    const taken = [...cfg.servers, ...cfg.waiting].some((x) => x.id === s.id) || s.id === 'local';
    const w = { ...s, id: taken ? newId() : s.id, at: Date.now() };
    if (cfg.waiting.length < 30) cfg.waiting.push(w);
    id.set(s.id, w.id);
  }
  // a choice that was changed here stays as it is
  const S = b.settings;
  if (cfg.unit === 'C') cfg.unit = S.unit;
  if (cfg.updateCheck) cfg.updateCheck = S.updateCheck;
  for (const [k, v] of Object.entries(S.rules)) if (cfg.rules[k] === RULES[k]) cfg.rules[k] = v;
  if (cfg.send.level === 'all') cfg.send.level = S.level;
  if (cfg.send.ended) cfg.send.ended = S.ended;
  const add = (o, k, v, most) => {
    if (!Object.hasOwn(o, k) && Object.keys(o).length < most) o[k] = v;
  };
  for (const x of b.watched) add(cfg.watch, `${id.get(x.server)}/${x.kind}/${x.name}`, true, 2000);
  for (const x of b.dismissed) add(cfg.hidden, `${id.get(x.server)}/${x.id}`, 1, 5000);
  for (const x of b.history) hist.merge(`${id.get(x.server)}/${x.line}`, x);
  const tests = speeds.merge(
    b.tests.map((e) => ({ ...e, server: id.get(e.server) || e.server })),
    b.devices,
  );
  return { servers: b.servers.length, waiting: cfg.waiting.map((w) => w.name || w.host), tests, lines: b.history.length };
}
