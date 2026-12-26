// HTTP for talking to other servers. A self-signed certificate is remembered when the server is added (its fingerprint), and
// from then on only that exact certificate is accepted, so a key is never sent to something else at that address.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';

// Addresses in your network are what this app is for. These never are: link-local ones, where cloud providers keep a machine's
// credentials (169.254.169.254), and multicast.
const NEVER = new net.BlockList();
NEVER.addSubnet('169.254.0.0', 16, 'ipv4');
NEVER.addSubnet('224.0.0.0', 4, 'ipv4');
NEVER.addSubnet('fe80::', 10, 'ipv6');
NEVER.addSubnet('ff00::', 8, 'ipv6');
NEVER.addAddress('fd00:ec2::254', 'ipv6');

export function forbidden(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  return v4 ? NEVER.check(v4[1], 'ipv4') : NEVER.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
}
const refused = () => Object.assign(new Error('That address isn’t allowed'), { code: 'NOT_ALLOWED' });

/** Looks a name up like Node does, and refuses it when it leads to an address above. */
export function lookup(name, opt, done) {
  dns.lookup(name, opt, (e, found, family) => {
    if (e) done(e);
    else if ([found].flat().some((x) => forbidden(x.address || x))) done(refused());
    else done(null, found, family);
  });
}

const SECRETS = /^(authorization|x-api-key|cookie)$/i;
const plainHost = (u) => u.hostname.replace(/^\[(.*)\]$/, '$1');

const untrusted = (why) => Object.assign(new Error(why), { code: 'CERT' });
export function request(url, options = {}) {
  const { method = 'GET', headers = {}, body, timeout = 10000, pin = '', max = 24e6, redirect = 0, raw = false } = options;
  return new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(url);
    } catch {
      reject(new Error('That address doesn’t look right'));
      return;
    }
    if (!/^https?:$/.test(u.protocol)) {
      reject(new Error('Addresses start with http:// or https://'));
      return;
    }
    const host = plainHost(u);
    if (net.isIP(host) && forbidden(host)) {
      reject(refused());
      return;
    }
    const secure = u.protocol === 'https:';
    const data = body === undefined ? null : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
    let cert = '';
    const opt = {
      method,
      timeout,
      lookup,
      headers: {
        'User-Agent': 'unraid-monitor',
        Accept: '*/*',
        ...(data ? { 'Content-Length': data.length } : {}),
        ...headers,
      },
    };
    if (!secure) opt.agent = false; // with a createConnection of its own, a request uses no agent
    // Unraid makes its own certificate, which nobody vouches for. It is taken only where its fingerprint is asked for (pin 'ask') or known, and
    // nothing is sent before that has been compared. Everywhere else the usual check applies
    if (secure)
      opt.createConnection = (o, done) => {
        const servername = net.isIP(host) ? undefined : host;
        const s = tls.connect({ host, port: u.port || 443, servername, lookup, rejectUnauthorized: !pin, timeout });
        s.once('secureConnect', () => {
          cert = s.getPeerCertificate().fingerprint256 || '';
          if (s.authorized || pin === 'ask' || (pin && pin === cert)) {
            if (s.authorized) cert = '';
            done(null, s);
            return;
          }
          s.destroy();
          done(untrusted('The certificate of that server has changed. Add the server again if that’s expected'));
        });
        s.once('error', (e) => done(s.authorizationError ? untrusted('That server’s certificate isn’t trusted') : e));
        s.once('timeout', () => s.destroy(new Error('No answer')));
      };
    const req = (secure ? https : http).request(u, opt, (res) => {
      if (redirect > 0 && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const to = new URL(res.headers.location, u);
        // a key goes to the server it belongs to and nowhere else
        const keep =
          to.origin === u.origin ? headers : Object.fromEntries(Object.entries(headers).filter(([k]) => !SECRETS.test(k)));
        request(to.href, { ...options, headers: keep, redirect: redirect - 1 }).then(resolve, reject);
        return;
      }
      const parts = [];
      let n = 0;
      res.on('data', (d) => {
        n += d.length;
        if (n > max) req.destroy(new Error('Answer too large'));
        else parts.push(d);
      });
      res.on('error', reject);
      res.on('end', () => {
        const buf = Buffer.concat(parts);
        let j = null;
        if (!raw) {
          try {
            j = JSON.parse(buf.toString('utf8'));
          } catch {}
        }
        resolve({ status: res.statusCode, headers: res.headers, buf, json: j, cert, url: u.href });
      });
    });
    req.on('timeout', () => req.destroy(new Error('No answer')));
    req.on('error', (e) => reject(nice(e)));
    if (data) req.write(data);
    req.end();
  });
}

const SAID = {
  ECONNREFUSED: 'Nothing is listening at that address',
  ENOTFOUND: 'That name can’t be found',
  EAI_AGAIN: 'That name can’t be found',
  EHOSTUNREACH: 'That address can’t be reached',
  ENETUNREACH: 'That address can’t be reached',
  EAFNOSUPPORT: 'That address can’t be reached',
  EADDRNOTAVAIL: 'That address can’t be reached',
  ETIMEDOUT: 'No answer',
  ECONNRESET: 'The connection was cut off',
  EPROTO: 'That port doesn’t speak https',
};
/** The system's error as a sentence. One without a sentence keeps its short code, never its details. */
export function nice(e) {
  if (!e.code || e.code === 'CERT' || e.code === 'NOT_ALLOWED') return e;
  return Object.assign(new Error(SAID[e.code] || `That didn’t work (${e.code})`), { code: e.code });
}

/** "tower.local" → "http://tower.local:8420", keeping whatever was typed. */
export function tidyUrl(s, port) {
  let t = String(s || '')
    .trim()
    .replace(/\/+$/, '');
  if (!t) throw new Error('Type an address');
  if (!/^https?:\/\//i.test(t)) t = 'http://' + t;
  let u;
  try {
    u = new URL(t);
  } catch {
    throw new Error('That address doesn’t look right');
  }
  if (port && !u.port && u.protocol === 'http:' && !/:80$/.test(t)) u.port = String(port);
  return u.origin;
}
