// The user's own checks: does a web page or a port answer? Asked once a minute from here.
import net from 'node:net';
import { forbidden, lookup, nice, request } from './web.js';

export class Checks {
  constructor(cfg, history, on = () => true) {
    this.on = on;
    this.cfg = cfg;
    this.h = history;
    this.r = new Map();
    this.t = setInterval(() => this.all(), 60000);
    setTimeout(() => this.all(), 3000);
  }
  async all() {
    if (!this.on()) return;
    await Promise.all(this.cfg.checks.map((c) => this.one(c)));
  }
  async one(c) {
    const t0 = performance.now();
    let ok = false,
      why = '';
    try {
      if (/^https?:/i.test(c.target)) {
        const r = await request(c.target, { timeout: 10000, pin: 'ask', raw: true, max: 4e6 });
        ok = r.status < 500;
        why = ok ? '' : `Error ${r.status}`;
      } else
        await new Promise((res, rej) => {
          const [host, port] = split(c.target);
          const s = net.connect({ host, port, lookup, timeout: 8000 });
          s.on('connect', () => {
            s.destroy();
            ok = true;
            res();
          });
          s.on('timeout', () => {
            s.destroy();
            rej(new Error('No answer'));
          });
          s.on('error', rej);
        });
    } catch (e) {
      why = nice(e).message;
    }
    const ms = Math.max(1, Math.round(performance.now() - t0)),
      o = this.r.get(c.id) || { fails: 0 };
    if (!this.cfg.checks.includes(c)) return;
    this.r.set(c.id, {
      ok,
      ms: ok ? ms : null,
      why,
      fails: ok ? 0 : o.fails + 1,
      at: Date.now(),
      since: o.ok === ok ? o.since : Date.now(),
    });
    this.h.add(`k/${c.id}`, ok ? ms : -1, Date.now(), true);
  }
  list() {
    return this.cfg.checks.map((c) => ({
      id: c.id,
      name: c.name,
      target: c.target,
      ...(this.r.get(c.id) || { ok: null, ms: null, why: '' }),
      up: this.h.uptime(`k/${c.id}`),
    }));
  }
}
function split(t) {
  const m = t.match(/^\[?([^\]]+?)\]?:(\d+)$/);
  return [m[1], Number(m[2])];
}
function allowed(target) {
  const host = /^https?:/i.test(target) ? new URL(target).hostname.replace(/^\[(.*)\]$/, '$1') : split(target)[0];
  if (net.isIP(host) && forbidden(host)) throw new Error('That address isn’t allowed');
  return target;
}
/** What somebody typed as an address to check, as it is used from then on. */
export function tidyTarget(s) {
  const t = String(s || '').trim();
  if (!t) throw new Error('Type an address');
  if (/^https?:\/\//i.test(t)) {
    if (!URL.canParse(t)) throw new Error('That address doesn’t look right');
    return allowed(new URL(t).href);
  }
  const m = t.match(/^(\[[0-9a-f:]+\]|[\w.-]+):(\d{1,5})$/i);
  if (m && +m[2] > 0 && +m[2] < 65536) return allowed(t);
  if (/^[\w.-]+(\/.*)?$/.test(t)) return allowed(new URL('http://' + t).href);
  throw new Error('Type a web address, or an address and port like tower.local:22');
}
