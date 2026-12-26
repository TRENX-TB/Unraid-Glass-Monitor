// Readings over time, in fixed-size rings: every 10 s for an hour, every minute for a day, every 15 minutes for 30 days.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATA } from './config.js';

const TIERS = [
  [10, 360],
  [60, 1440],
  [900, 2880],
]; // [seconds, how many]
const RANGES = { '1h': [0, 3600, 180], '24h': [1, 86400, 288], '7d': [2, 604800, 336], '30d': [2, 2592000, 360] }; // [tier, seconds, points sent]
const FILE = path.join(DATA, 'history.bin');
const DOWN = -1; // a check that got no answer
const MOST = 6000; // lines, of about 17 KB each

export class History {
  constructor() {
    this.s = new Map();
  }
  get(key, small) {
    let x = this.s.get(key);
    if (!x) {
      if (this.s.size >= MOST) return []; // far more than a few big servers need; keeps one that sends new names all the time from filling the memory
      x = TIERS.map(([sec, n], i) =>
        small && i === 0 ? null : { sec, n, v: new Float32Array(n).fill(NaN), last: 0, sum: 0, c: 0, bad: 0 },
      );
      this.s.set(key, x);
    }
    return x;
  }
  add(key, value, t = Date.now(), small = false) {
    if (value === null || value === undefined || !Number.isFinite(value)) return;
    for (const r of this.get(key, small)) {
      if (!r) continue;
      const slot = Math.floor(t / 1000 / r.sec);
      if (slot !== r.last) {
        if (slot < r.last) continue;
        const gap = Math.min(r.n, slot - r.last);
        for (let i = 1; i <= gap; i++) r.v[(r.last + i) % r.n] = NaN;
        if (gap >= r.n) r.v.fill(NaN);
        r.last = slot;
        r.sum = 0;
        r.c = 0;
        r.bad = 0;
      }
      if (value === DOWN) r.bad++;
      else {
        r.sum += value;
        r.c++;
      }
      r.v[slot % r.n] = r.bad ? DOWN : r.sum / r.c;
    }
  }
  read(key, range, now = Date.now()) {
    const [tier, secs, want] = RANGES[range] || RANGES['24h'],
      x = this.s.get(key);
    if (!x) return null;
    const r = x[tier] || x[1],
      end = Math.floor(now / 1000 / r.sec),
      n = Math.min(r.n, Math.round(secs / r.sec)),
      per = Math.max(1, Math.round(n / want)),
      out = [];
    for (let i = n - 1; i >= 0; i -= per) {
      let s = 0,
        c = 0,
        bad = 0;
      for (let k = 0; k < per && i - k >= 0; k++) {
        const slot = end - (i - k);
        if (slot > r.last || slot <= r.last - r.n) continue;
        const v = r.v[slot % r.n];
        if (Number.isNaN(v)) continue;
        if (v === DOWN) bad++;
        else {
          s += v;
          c++;
        }
      }
      out.push(bad ? DOWN : c ? Math.round((s / c) * 100) / 100 : null);
    }
    return { step: r.sec * per, end: (end + 1) * r.sec * 1000, v: out };
  }
  // how much of the last day a check answered, and how long the answers took
  uptime(key) {
    const x = this.s.get(key);
    if (!x) return null;
    const r = x[1];
    let up = 0,
      all = 0;
    const now = Math.floor(Date.now() / 60000);
    for (let i = 0; i < r.n; i++) {
      const slot = now - i;
      if (slot > r.last || slot <= r.last - r.n) continue;
      const v = r.v[slot % r.n];
      if (Number.isNaN(v)) continue;
      all++;
      if (v !== DOWN) up++;
    }
    return all ? Math.round((up / all) * 10000) / 100 : null;
  }
  // from the minutes of the last day: how often something at 0 went to 1, how much of the time it was up, and since when it is as it is
  wakes(key) {
    const x = this.s.get(key);
    if (!x) return null;
    const r = x[1],
      now = Math.floor(Date.now() / 60000);
    let n = 0,
      up = 0,
      woke = 0,
      prev = null,
      since = 0;
    for (let i = r.n - 1; i >= 0; i--) {
      const slot = now - i;
      if (slot > r.last || slot <= r.last - r.n) continue;
      const v = r.v[slot % r.n];
      if (Number.isNaN(v)) continue;
      const on = v > 0;
      n++;
      if (on) up++;
      if (on !== prev) {
        if (prev === false && on) woke++;
        if (prev !== null) since = slot * 60000;
        prev = on;
      }
    }
    return n ? { minutes: n, awake: Math.round((up / n) * 100), woke, since } : null;
  }
  drop(prefix) {
    for (const k of this.s.keys()) if (k.startsWith(prefix)) this.s.delete(k);
  }
  // rings nobody has written to for 30 days go
  tidy() {
    const old = Math.floor(Date.now() / 900000) - 2880;
    for (const [k, x] of this.s) if (x[2].last < old) this.s.delete(k);
  }

  /** For a backup: the day in minutes and the 30 days in quarters of an hour, the most important lines first, until it's "most" long. */
  pack(ids, most) {
    const out = [],
      depth = (k) => k.split('/').length,
      keys = [...this.s.keys()].filter((k) => ids.includes(k.split('/')[0])).sort((a, b) => depth(a) - depth(b));
    let size = 0;
    for (const line of keys)
      for (const r of this.s.get(line).slice(1)) {
        const values = [];
        for (let i = r.n - 1; i >= 0; i--) {
          const v = r.v[(((r.last - i) % r.n) + r.n) % r.n];
          if (Number.isNaN(v)) {
            if (values.length) values.push(null);
          } else values.push(Number(v.toPrecision(4)));
        }
        if (!values.length) continue;
        out.push({ line, every: r.sec, last: r.last, values });
        size += values.reduce((a, v) => a + String(v).length + 1, 60);
        if (size > most) return out;
      }
    return out;
  }
  /** A line from a backup: fills what's empty here and changes nothing that is there. */
  merge(key, { every, last, values }) {
    const small = !/^[^/]+\/(cpu|mem|temp|rx|tx)$/.test(key),
      r = this.get(key, small)[every === 60 ? 1 : 2];
    if (!r || values.length > r.n || last < Math.floor(Date.now() / 1000 / every) - r.n) return;
    if (last > r.last) {
      const gap = Math.min(r.n, last - r.last);
      for (let i = 1; i <= gap; i++) r.v[(r.last + i) % r.n] = NaN;
      Object.assign(r, { last, sum: 0, c: 0, bad: 0 });
    }
    values.forEach((v, i) => {
      const slot = last - (values.length - 1 - i);
      if (v !== null && slot >= 0 && slot > r.last - r.n && Number.isNaN(r.v[slot % r.n])) r.v[slot % r.n] = v;
    });
  }

  save(sync = false) {
    this.tidy();
    const head = [],
      parts = [];
    for (const [k, x] of this.s) {
      head.push([k, x.map((r) => r && r.last)]);
      for (const r of x) if (r) parts.push(Buffer.from(r.v.buffer, r.v.byteOffset, r.v.byteLength));
    }
    const h = Buffer.from(JSON.stringify({ v: 1, tiers: TIERS, head })),
      len = Buffer.alloc(4);
    len.writeUInt32LE(h.length);
    const raw = Buffer.concat([len, h, ...parts]);
    const put = (z) => {
      fs.mkdirSync(DATA, { recursive: true });
      fs.writeFileSync(FILE + '.tmp', z, { mode: 0o600 });
      fs.renameSync(FILE + '.tmp', FILE);
    };
    if (sync) {
      try {
        put(zlib.gzipSync(raw, { level: 1 }));
      } catch (e) {
        console.error('History could not be saved: ' + e.message);
      }
      return Promise.resolve();
    }
    return new Promise((res) =>
      zlib.gzip(raw, { level: 1 }, (e, z) => {
        try {
          if (e) throw e;
          put(z);
        } catch (x) {
          console.error('History could not be saved: ' + x.message);
        }
        res();
      }),
    );
  }
  load() {
    let raw;
    try {
      raw = zlib.gunzipSync(fs.readFileSync(FILE));
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('The saved history could not be read; starting a new one');
      return;
    }
    try {
      const n = raw.readUInt32LE(0),
        h = JSON.parse(raw.subarray(4, 4 + n));
      if (h.v !== 1 || JSON.stringify(h.tiers) !== JSON.stringify(TIERS)) return;
      let at = 4 + n;
      for (const [k, lasts] of h.head) {
        const x = this.get(k, lasts[0] === null);
        x.forEach((r, i) => {
          if (!r) return;
          const b = raw.subarray(at, at + r.n * 4);
          r.v.set(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
          r.last = lasts[i];
          at += r.n * 4;
        });
      }
    } catch (e) {
      console.error('The saved history could not be read; starting a new one');
      this.s.clear();
    }
  }

  // one reading of everything worth a line
  sample(id, s) {
    if (!s.online) return;
    const t = Date.now(),
      hot = s.disks.reduce((a, d) => (d.temp !== null && d.temp > a ? d.temp : a), 0);
    this.add(`${id}/cpu`, s.cpu.pct, t);
    this.add(`${id}/mem`, s.mem.pct, t);
    this.add(`${id}/temp`, s.cpu.temp, t);
    this.add(`${id}/rx`, s.net.rx, t);
    this.add(`${id}/tx`, s.net.tx, t);
    if (hot) this.add(`${id}/hot`, hot, t, true);
    if (s.array && s.array.pct !== null) this.add(`${id}/used`, s.array.pct, t, true);
    if (s.io && s.io.r !== undefined) {
      this.add(`${id}/io`, s.io.r + s.io.w, t, true);
    }
    for (const d of s.disks) if (d.temp !== null && d.temp !== undefined) this.add(`${id}/d/${d.name}`, d.temp, t, true);
    for (const d of s.disks) if (d.kind !== 'boot' && !d.ssd) this.add(`${id}/z/${d.name}`, d.asleep ? 0 : 1, t, true);
    for (const c of s.docker.items)
      if (c.state === 'running' && c.cpu !== null) {
        this.add(`${id}/c/${c.name}/cpu`, c.cpu, t, true);
        if (c.mem !== null) this.add(`${id}/c/${c.name}/mem`, c.mem, t, true);
      }
    for (const v of s.vms.items) if (v.cpu !== null) this.add(`${id}/v/${v.name}/cpu`, v.cpu, t, true);
    if (s.ups[0] && s.ups[0].load !== null) this.add(`${id}/ups`, s.ups[0].load, t, true);
  }
}
