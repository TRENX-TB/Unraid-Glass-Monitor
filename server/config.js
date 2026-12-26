// Everything the app remembers: /data/config.json, readable only by the app's own user because it holds the other servers' keys.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const DATA = process.env.DATA_DIR || '/data';
export const RULES = {
  offline: true,
  temps: true,
  cpuTemp: 85,
  disks: true,
  space: true,
  spaceAt: 95,
  load: true,
  apps: true,
  services: true,
  ups: true,
  checks: true,
  unraid: false,
};
const FILE = path.join(DATA, 'config.json');
export const newId = () => randomBytes(4).toString('hex');

/** What a new install starts with. */
export const fresh = () => ({
  created: Date.now(),
  code: randomBytes(16).toString('hex'),
  setup: { done: false, again: false },
  role: 'main', // or 'client': hands this server's readings to the main one and shows only its code
  demo: false,
  updateCheck: true,
  servers: [],
  waiting: [], // servers from an imported backup whose code or key isn't typed yet
  checks: [],
  watch: {},
  rules: { ...RULES },
  send: { level: 'all', ended: true, ntfy: null, discord: null, telegram: null, webhook: null },
  unit: 'C',
  muted: {},
  hidden: {},
  salt: randomBytes(16).toString('hex'), // for the password's slow hash
  sessions: [],
  log: [],
});

export function load() {
  let c = {},
    known = true; // somebody who has used the app before is never sent to the setup page
  try {
    c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (e) {
    known = e.code !== 'ENOENT';
    if (known) {
      try {
        fs.copyFileSync(FILE, FILE + '.unreadable');
      } catch (x) {}
      console.error('config.json could not be read; a copy is kept as config.json.unreadable');
    }
  }
  const d = fresh();
  if (known) d.setup.done = true;
  c = { ...d, ...c };
  c.rules = { ...d.rules, ...c.rules };
  c.send = { ...d.send, ...c.send };
  return c;
}
/** Erase Everything: no file this app wrote stays behind. */
export function wipe() {
  clearTimeout(timer);
  timer = cur = null;
  for (const f of ['config.json', 'history.bin', 'speed.json'])
    for (const end of ['', '.tmp', '.unreadable']) fs.rmSync(path.join(DATA, f + end), { force: true });
  fs.rmSync(path.join(DATA, 'icons'), { recursive: true, force: true });
}
let timer = null,
  cur = null;
export function save(c, now = false) {
  cur = c;
  if (now) {
    flush();
    return;
  }
  if (!timer) timer = setTimeout(flush, 400);
}
export function flush() {
  clearTimeout(timer);
  timer = null;
  if (!cur) return;
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(cur, null, 1), { mode: 0o600 });
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) {
    console.error('Settings could not be saved: ' + e.message);
  }
  cur = null;
}
