// Starts the speed test's server (speed/speed.c) when somebody wants a test, and hands out its key. It ends by itself half a minute after the last one.
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Bad, address } from './http.js';

const PORT = Number(process.env.SPEED_PORT) || 8422,
  BIN = [process.env.SPEED_BIN, fileURLToPath(new URL('../speed/speed', import.meta.url)), '/usr/local/bin/speed'].find(
    (p) => p && fs.existsSync(p),
  );
let cur = null;

export async function startSpeed(self) {
  if (!BIN) throw new Error('The speed test isn’t in this image. Build the image again');
  if (!cur) {
    const key = randomBytes(16).toString('hex'),
      p = spawn(BIN, [String(PORT), key, '40'], { stdio: ['ignore', 'pipe', 'pipe'] }),
      me = { key, p };
    cur = me;
    me.ready = new Promise((ok, no) => {
      let err = '';
      p.stdout.on('data', () => ok());
      p.stderr.on('data', (d) => {
        err += d;
      });
      p.on('error', no);
      p.on('exit', () => {
        if (cur === me) cur = null;
        no(
          new Error(
            /Address already in use/.test(err) ? `Port ${PORT} is taken by something else` : 'The speed test could not start',
          ),
        );
      });
    });
  }
  const me = cur;
  await me.ready;
  return { key: me.key, port: hostPort(self) };
}
// which port of the server leads to it: the one Docker published, the same one without a bridge, or none (then the page's own port carries it)
function hostPort(self) {
  if (!self || !self.ports.some((x) => x.host)) return PORT;
  const p = self.ports.find((x) => x.port === PORT);
  return p ? p.host : null;
}
export const stopSpeed = () => {
  if (cur) cur.p.kill();
};

// The way round through the page's own port, for when 8422 isn't published or the page is on https. Slower, but it always works.
// Only while a test runs, and only for its key: whatever else may listen at that port is nobody's business
export const speedPath = (url) =>
  /^\/speed\/(down|up|ping|hello)$/.test(url.pathname) ? url.pathname.slice(6) + url.search : '';
const running = (path) => !!cur && new URL(path, 'http://x').searchParams.get('k') === cur.key;

export function carry(req, res, path) {
  if (!running(path)) throw new Bad('No speed test is running', 403);
  const up = http.request(
    {
      host: '127.0.0.1',
      port: PORT,
      method: req.method,
      path,
      headers: { ...(req.headers['content-length'] ? { 'Content-Length': req.headers['content-length'] } : {}) },
      agent: false,
    },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    },
  );
  up.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502);
    }
    res.end();
  });
  res.on('close', () => up.destroy());
  req.pipe(up);
}
export function carryUpgrade(req, sock, head) {
  sock.on('error', () => sock.destroy());
  let path;
  try {
    path = speedPath(address(req));
  } catch {
    path = '';
  }
  if (path.startsWith('/ping') && running(path)) carrySocket(req, sock, head, path);
  else sock.destroy();
}
function carrySocket(req, sock, head, path) {
  const s = net.connect(PORT, '127.0.0.1', () => {
    s.write(
      `GET ${path} HTTP/1.1\r\nHost: speed\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${String(req.headers['sec-websocket-key'] || '').replace(/[^\w+/=]/g, '')}\r\n\r\n`,
    );
    if (head.length) s.write(head);
    s.pipe(sock);
    sock.pipe(s);
  });
  s.setNoDelay(true);
  sock.setNoDelay(true);
  for (const [a, b] of [
    [s, sock],
    [sock, s],
  ]) {
    a.on('error', () => b.destroy());
    a.on('close', () => b.destroy());
  }
}
