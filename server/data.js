// Unraid Monitor Data: reads the server it runs on and hands that to the app on another one. No page and no history; only its code is saved.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Local } from './local.js';
import { sharer } from './share.js';
import { carry, speedPath, stopSpeed } from './speed.js';
import { listen, where } from './listen.js';
import { Bad, address, fault, secret, send } from './http.js';
import { log } from './util.js';

const CONTROL = /^(1|yes|true|on)$/i.test(process.env.ALLOW_CONTROL || ''),
  FILE = path.join(process.env.DATA_DIR || '/data', 'code');
const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version,
  ICON = fs.readFileSync(new URL('../public/icon-192.png', import.meta.url));

// The code the app asks with: the template's, or one made here on the first start and kept in /data. It is shown in the log
const notes = [];
const CODE = (() => {
  const t = secret('CODE').replace(/\s+/g, '');
  if (t.length >= 16) return t;
  if (t) notes.push('The code in the template is too short (16 characters or more), so this one is used');
  try {
    const k = fs.readFileSync(FILE, 'utf8').trim();
    if (k.length >= 16) return k;
  } catch {}
  const n = randomBytes(16).toString('hex');
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, n + '\n', { mode: 0o600 });
    if (fs.statSync(path.dirname(FILE)).dev === fs.statSync('/').dev && !process.env.DATA_DIR)
      notes.push('App data isn’t set in the template: this code changes when the container is updated');
  } catch (e) {
    notes.push('The code could not be saved, so it changes at the next start: ' + e.message);
  }
  return n;
})();
let seen = 0;
const local = new Local();
const share = sharer({
  code: () => CODE,
  reader: () => local,
  about: () => ({ version: VERSION, dataOnly: true }),
  control: CONTROL,
  onWatch: () => {
    seen = Date.now();
  },
});

async function answer(req, res) {
  try {
    const u = address(req);
    if (u.pathname === '/healthz') return send(req, res, 200, { ok: true });
    if (u.pathname === '/icon.png') return send(req, res, 200, ICON, { 'Content-Type': 'image/png' }); // only for Unraid's own Docker page
    if (speedPath(u)) return carry(req, res, speedPath(u));
    if (!u.pathname.startsWith('/peer/'))
      throw new Bad('Only data here. The page is in the Unraid Monitor app on your main server', 404);
    return send(req, res, 200, await share(req, u));
  } catch (e) {
    fault(req, res, e);
  }
}
process.on('unhandledRejection', (e) => console.error(e));
for (const s of ['SIGTERM', 'SIGINT'])
  process.on(s, () => {
    stopSpeed();
    process.exit(0);
  });
if (!(await Local.available())) log('Unraid’s state folder isn’t mounted: this server can’t be read');
await Promise.race([local.start(() => Date.now() - seen < 20000), new Promise((r) => setTimeout(r, 6000))]);
const open = await listen(answer, 8421);
log(`Unraid Monitor Data ${VERSION} on port ${open.join(' and ')}${CONTROL ? ', start and stop allowed' : ''}`);
where(open);
for (const n of notes) log(n);
console.log(
  `\n    Code:  ${CODE}\n\n    In the app on your main server: Settings, Add a Server. Type this server's address and this code.\n`,
);
