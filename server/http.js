// What both web servers here share: answers, errors, reading JSON, comparing secrets and keeping unwanted callers out.
import fs from 'node:fs';
import net from 'node:net';
import zlib from 'node:zlib';
import { createHash, timingSafeEqual } from 'node:crypto';

/** An error whose text is meant for the person at the other end. */
export class Bad extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const sha = (s) => createHash('sha256').update(String(s)).digest();
export const same = (a, b) => timingSafeEqual(sha(a), sha(b));

/** A setting that is a secret: NAME itself, or the contents of the file that NAME_FILE points to (Docker secrets). */
export function secret(name) {
  const file = process.env[`${name}_FILE`];
  if (process.env[name] || !file) return process.env[name] || '';
  return fs.readFileSync(file, 'utf8').trim();
}

/* ---------- answers ---------- */
const ALWAYS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

export function send(req, res, status, body, headers = {}) {
  let b = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const h = { 'Content-Type': 'application/json; charset=utf-8', ...ALWAYS, ...headers };
  for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k];
  const zips = /gzip/.test(req.headers['accept-encoding'] || '') && !/image\/(png|webp|jpe?g|gif)/.test(h['Content-Type']);
  if (b.length > 1200 && zips) {
    b = zlib.gzipSync(b, { level: 5 });
    h['Content-Encoding'] = 'gzip';
    h.Vary = 'Accept-Encoding';
  }
  h['Content-Length'] = b.length;
  res.writeHead(status, h);
  res.end(req.method === 'HEAD' ? undefined : b);
}

/** Only texts written for people leave the app. Anything unexpected goes to the log, and the caller gets a general answer. */
export function fault(req, res, e) {
  if (res.headersSent) {
    res.end();
    return;
  }
  const ours = e instanceof Bad || (e && e.constructor === Error && !e.syscall);
  if (!ours) console.error(e);
  send(req, res, e instanceof Bad ? e.status : 502, {
    error: ours && e.message ? e.message : 'Something went wrong. The container’s log says more',
    ...(e instanceof Bad && e.at ? { at: e.at } : {}), // the field on the setup page that it is about
  });
}

/* ---------- questions ---------- */
/** The address that was asked for. Raw requests can hold anything, "//" for one, and new URL() throws on that. */
export function address(req) {
  try {
    return new URL(req.url, 'http://x');
  } catch {
    throw new Bad('That address doesn’t look right');
  }
}

const MOST = 200_000;
export const json = (req, most = MOST) =>
  new Promise((ok, no) => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) {
      no(new Bad('JSON expected', 415));
      return;
    }
    let n = 0;
    const parts = [];
    req.on('data', (d) => {
      n += d.length;
      if (n > most) {
        no(new Bad('Too much', 413));
        req.destroy();
      } else parts.push(d);
    });
    req.on('end', () => {
      try {
        const v = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
        if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
        ok(v);
      } catch {
        no(new Bad('That isn’t JSON'));
      }
    });
    req.on('error', no);
  });

/* ---------- unwanted callers ---------- */
// Behind a reverse proxy everybody has the proxy's address, so one stranger's wrong passwords would keep everybody out. Only with
// TRUST_PROXY is the address believed that the proxy added, the last one: anybody can send the ones before it
const PROXY = /^(1|yes|true|on)$/i.test(process.env.TRUST_PROXY || '');
export function caller(req) {
  const last = PROXY
    ? String(req.headers['x-forwarded-for'] || '')
        .split(',')
        .at(-1)
        .trim()
    : '';
  return (net.isIP(last) ? last : req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}

/** So many requests at once, then so many a second, for each address. */
export class Limit {
  constructor(burst, perSecond) {
    this.burst = burst;
    this.rate = perSecond;
    this.left = new Map();
  }
  check(who) {
    const now = Date.now();
    if (this.left.size > 5000)
      for (const [k, x] of this.left) if ((now - x.at) / 1000 > this.burst / this.rate) this.left.delete(k);
    const x = this.left.get(who) || { n: this.burst, at: now };
    x.n = Math.min(this.burst, x.n + ((now - x.at) / 1000) * this.rate);
    x.at = now;
    this.left.set(who, x);
    if (x.n < 1) throw new Bad('Too many requests. Try again in a moment', 429);
    x.n -= 1;
  }
}

/** Wrong passwords and codes: so many within a time, then that address has to wait. */
export class Tries {
  constructor(most, ms) {
    this.most = most;
    this.ms = ms;
    this.bad = new Map();
  }
  blocked(who) {
    const now = Date.now();
    if (this.bad.size > 5000) for (const [k, t] of this.bad) if (now - t.at(-1) > this.ms) this.bad.delete(k);
    return (this.bad.get(who) || []).filter((t) => now - t < this.ms).length >= this.most;
  }
  wrong(who) {
    this.bad.set(who, [...(this.bad.get(who) || []), Date.now()].slice(-this.most));
  }
  right(who) {
    this.bad.delete(who);
  }
}

// Names that only exist inside a home or a private network. Nobody outside can make one of these point here.
const PRIVATE = /^([a-z0-9_-]+|.+\.(local|lan|home|home\.arpa|internal|intranet|localdomain|ts\.net|myunraid\.net))$/;

/**
 * Guards against DNS rebinding. A web page can give its own name the address of a machine in your home; the browser then lets it
 * read everything here. What it can't do is hide that name. IP addresses and private names pass, public ones only when they're allowed.
 */
export function knownHost(req, allowed = []) {
  const host = String(req.headers.host || '').toLowerCase();
  if (!host) return true; // not a browser
  const name = host.replace(/:\d+$/, '').replace(/\.$/, '');
  if (net.isIP(name.replace(/^\[(.*)\]$/, '$1'))) return true;
  return PRIVATE.test(name) || allowed.some((a) => (a.startsWith('*.') ? name.endsWith(a.slice(1)) : name === a));
}

/** A page on another site made the browser send this. */
export const fromElsewhere = (req) => /^(cross-site|same-site)$/.test(req.headers['sec-fetch-site'] || '');
export const overHttps = (req) => /^https/.test(req.headers['x-forwarded-proto'] || '');
