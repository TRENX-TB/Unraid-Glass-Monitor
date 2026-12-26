// The speed tests that were made, and the names people gave their devices: /data/speed.json. Written only right after a test or a change.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATA } from './config.js';
import { Bad } from './http.js';

const FILE = path.join(DATA, 'speed.json'),
  MOST = 500,
  NAMES = 200,
  KINDS = ['iPhone', 'iPad', 'Mac', 'Windows PC', 'Android', 'Linux', 'Chromebook', 'Device'];
export const isDevice = (v) => typeof v === 'string' && /^[0-9a-f]{8,32}$/.test(v);

/** What a browser says it measured, or what a backup says it once did: only the fields known here, and only values that can be true. */
export function result(b) {
  const wrong = () => new Bad('That result doesn’t look right');
  const n = (v, max) => {
    const x = Number(v);
    if (v === null || v === undefined) return null;
    if (!Number.isFinite(x) || x < 0 || x > max) throw wrong();
    return Math.round(x * 100) / 100;
  };
  if (!isDevice(b.dev)) throw wrong();
  const e = {
    dev: b.dev,
    kind: KINDS.includes(b.kind) ? b.kind : 'Device',
    app: String(b.app || '')
      .replace(/[^\w .]/g, '')
      .slice(0, 20),
    down: n(b.down, 1e6),
    up: n(b.up, 1e6),
    ping: n(b.ping, 60000),
    jitter: n(b.jitter, 60000),
    pingDown: n(b.pingDown, 60000),
    pingUp: n(b.pingUp, 60000),
    mode: b.mode === 'bloat' ? 'bloat' : 'speed',
    pingBoth: n(b.pingBoth, 60000),
    bothDown: n(b.bothDown, 1e6),
    bothUp: n(b.bothUp, 1e6),
    browser: n(b.browser, 60000),
    again: n(b.again, 100),
    bytes: n(b.bytes, 1e15),
    busy: !!b.busy,
    via: !!b.via,
  };
  if (e.down === null || e.up === null) throw wrong();
  return e;
}

export class SpeedLog {
  constructor() {
    this.log = [];
    this.names = {};
    try {
      const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      this.log = Array.isArray(j.log) ? j.log : [];
      this.names = j.names || {};
    } catch (e) {}
  }
  latest() {
    const e = this.log[0];
    return e ? { ...e, ip: undefined, who: this.names[e.dev] || '' } : null;
  }
  all() {
    return { log: this.log, names: this.names };
  }
  write() {
    try {
      fs.writeFileSync(FILE + '.tmp', JSON.stringify(this.all()), { mode: 0o600 });
      fs.renameSync(FILE + '.tmp', FILE);
    } catch (e) {
      console.error('The speed test could not be saved: ' + e.message);
    }
  }
  add(b, server, ip) {
    const e = { id: randomBytes(5).toString('hex'), at: Date.now(), server: server.id, name: server.name, ip, ...result(b) };
    this.log.unshift(e);
    this.log.length = Math.min(this.log.length, MOST);
    this.write();
    return e;
  }
  /** Tests and names from a backup, already checked: only what isn't here yet. */
  merge(tests, names) {
    const have = new Set(this.log.map((e) => e.id)),
      more = tests.filter((e) => !have.has(e.id));
    this.log = [...this.log, ...more].sort((a, b) => b.at - a.at).slice(0, MOST);
    for (const [dev, name] of names)
      if (!Object.hasOwn(this.names, dev) && Object.keys(this.names).length < NAMES) this.names[dev] = name;
    this.write();
    return more.length;
  }
  clear() {
    this.log = [];
    this.names = {};
  }
  name(dev, name) {
    if (!isDevice(dev)) throw new Bad('Unknown device');
    if (name && !this.names[dev] && Object.keys(this.names).length >= NAMES) throw new Bad(`${NAMES} named devices is the most`);
    if (name) this.names[dev] = name;
    else delete this.names[dev];
    this.write();
  }
  remove(id) {
    if (id === 'all') this.log = [];
    else this.log = this.log.filter((e) => e.id !== id);
    this.write();
  }
}
