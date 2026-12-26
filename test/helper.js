// What several test files need: the programs themselves on a free port, and a small web server.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tidy = [];
after(async () => {
  for (const f of tidy.reverse()) await f();
});

export const listen = (handler) =>
  new Promise((ok) => {
    const s = http.createServer(handler).listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}`));
    tidy.push(() => s.closeAllConnections() || s.close());
  });
export const freePort = () =>
  new Promise((ok) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** Starts index.js or data.js on a free port, in an empty folder or in the one given. */
export async function start(program, env = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'um-'))) {
  const port = await freePort();
  const base = { PORT: port, SPEED_PORT: await freePort(), DATA_DIR: dir, HOST_ROOT: '/nowhere', DOCKER_HOST: '/nowhere' };
  const p = spawn(process.execPath, [path.join(root, 'server', program)], {
    env: { ...process.env, LIBVIRT_SOCK: '/nowhere', UPS_HOST: '127.0.0.1', ...base, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const app = { port, dir, out: '', running: () => p.exitCode === null && p.signalCode === null };
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (app.out += d));
  const over = new Promise((r) => p.once('exit', r));
  app.stop = async () => {
    p.kill();
    await over;
  };
  tidy.push(async () => {
    await app.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  /** One request with exactly these headers; fetch() wouldn't let a test choose its own Host. */
  app.ask = (where, { method = 'GET', headers = {}, body } = {}) =>
    new Promise((ok, no) => {
      const q = http.request({ host: '127.0.0.1', port, path: where, method, headers }, (res) => {
        let text = '';
        res.on('data', (d) => (text += d));
        res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text }));
      });
      q.on('error', no);
      q.end(body);
    });
  app.post = (where, body, headers = {}) =>
    app.ask(where, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-UM': '1', ...headers },
      body: JSON.stringify(body),
    });
  for (let i = 0; i < 100; i++) {
    const up = await app.ask('/healthz').catch(() => null);
    if (up?.status === 200) return app;
    await wait(100);
  }
  throw new Error(`${program} did not start: ${app.out}`);
}
