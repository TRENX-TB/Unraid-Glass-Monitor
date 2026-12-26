// Looks for Unraid servers on the home network, and only when somebody taps Search. It knocks on every address next to a known one: 8420 and 8421,
// where this app and the older data container answer, and the web page's own ports. No password, code or key is sent, and nothing outside a private network is asked.
import net from 'node:net';
import os from 'node:os';
import { request } from './web.js';

const HOME = /^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/;
export const atHome = (ip) => net.isIPv4(ip || '') && HOME.test(ip);

const knock = (host, port, ms = 700) =>
  new Promise((done) => {
    const s = net.connect({ host, port }),
      end = (v) => {
        s.destroy();
        done(v);
      };
    s.setTimeout(ms, () => end(false));
    s.once('connect', () => end(true));
    s.once('error', () => end(false));
  });

const NAME = /<title>\s*([^<>/]{1,60}?)\s*\/\s*Login\s*<\/title>/i; // the title of Unraid's sign-in page: Tower/Login
const plain = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, '’')
    .replace(/\p{Cc}/gu, '');

/** Unraid's name for itself, "" when it's Unraid but doesn't say, null when it isn't Unraid. */
export function unraidName(status, headers, body) {
  const to = String(headers.location || '');
  if (status >= 300 && status < 400) return /^https:\/\/[^/]+\.(my)?unraid\.net(:\d+)?\//i.test(to) ? '' : null;
  const m = status === 200 && /unraid/i.test(body) && NAME.exec(body);
  return m ? plain(m[1]) : null;
}

async function web(ip) {
  const opt = { pin: 'ask', timeout: 2500, max: 4e5 };
  for (const [port, base] of [
    [80, `http://${ip}`],
    [443, `https://${ip}`],
  ]) {
    if (!(await knock(ip, port))) continue;
    const r = await request(`${base}/login`, opt).catch(() => null),
      name = r && unraidName(r.status, r.headers, r.buf.toString('utf8'));
    if (name !== null && name !== undefined && r) return name;
  }
  return null;
}
async function data(ip) {
  // the app, main or client, says so at its health check
  if (await knock(ip, 8420)) {
    const r = await request(`http://${ip}:8420/healthz`, { timeout: 2500, max: 5000 }).catch(() => null);
    if (r && r.json && r.json.app === 'unraid-monitor') return true;
  }
  if (!(await knock(ip, 8421))) return false;
  const r = await request(`http://${ip}:8421/`, { timeout: 2500, max: 5000 }).catch(() => null);
  return !!(r && r.json && /Unraid Monitor/.test(r.json.error || ''));
}

let running = null;
/** near: addresses in the networks to look at. skip: those already in the app, with their names. → [{ address, name, data }] */
export function find(near, skip) {
  running ||= look(near, skip).finally(() => {
    running = null;
  });
  return running;
}
async function look(near, skip) {
  const nets = [...new Set(near.filter(atHome).map((ip) => ip.replace(/\.\d+$/, '')))].slice(0, 2);
  if (!nets.length)
    throw new Error('This app can’t tell which network is yours. Open it by its IP address, or type the server in');
  const mine = new Set([
      ...skip.addresses,
      ...Object.values(os.networkInterfaces())
        .flat()
        .map((a) => a.address),
    ]),
    names = new Set(skip.names.map((n) => n.toLowerCase())),
    todo = nets.flatMap((n) => Array.from({ length: 254 }, (_, i) => `${n}.${i + 1}`)).filter((ip) => !mine.has(ip)),
    out = [];
  const worker = async () => {
    for (let ip; (ip = todo.shift());) {
      const [d, name] = await Promise.all([data(ip), web(ip)]);
      if ((d || name !== null) && !(name && names.has(name.toLowerCase()))) out.push({ address: ip, name: name || '', data: d });
    }
  };
  await Promise.all(Array.from({ length: 48 }, worker));
  return out.sort((a, b) => b.data - a.data || Number(a.address.split('.')[3]) - Number(b.address.split('.')[3])).slice(0, 30);
}
