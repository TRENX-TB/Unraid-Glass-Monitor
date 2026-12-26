// Small helpers shared by the collectors.
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';

export const num = (v, d = 0) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : d;
};
export const numOrNull = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
export const round = (v, p = 1) => {
  const f = 10 ** p;
  return Math.round(v * f) / f;
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const readText = (p) => fs.readFile(p, 'utf8').catch(() => null);
export const readDir = (p) => fs.readdir(p).catch(() => []);
// not fs.access(): that one ignores a right the app may have kept (see docker-entrypoint.sh)
export const exists = (p) =>
  fs.stat(p).then(
    () => true,
    () => false,
  );

// Unraid's .ini and .cfg files: [section] or ["section"], key="value". Keys before any section go under ''.
export function parseIni(text) {
  const out = { '': {} };
  let cur = out[''];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === ';' || line[0] === '#') continue;
    const sec = line.match(/^\["?(.*?)"?\]$/);
    if (sec) {
      cur = out[sec[1]] = out[sec[1]] || {};
      continue;
    }
    const i = line.indexOf('=');
    if (i < 1) continue;
    let v = line.slice(i + 1).trim();
    if (v.length > 1 && v[0] === '"' && v.endsWith('"')) v = v.slice(1, -1).replace(/\\(["\\])/g, '$1');
    cur[line.slice(0, i).trim()] = v;
  }
  return out;
}

/** Takes every match out, also those that only appear once another is gone: <<b>i> */
function strip(s, what) {
  let before;
  do {
    before = s;
    s = s.replace(what, '');
  } while (s !== before);
  return s;
}
// Text that Unraid stored with HTML in it, as plain text. The page shows it as text in any case
export function plain(s) {
  return strip(
    String(s || '')
      .slice(0, 20000)
      .replace(/<br\s*\/?>/gi, '\n'),
    /<[^<>]*>/g,
  )
    .replace(/&#(\d+);/g, (m, n) => {
      const c = Number(n);
      return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : '';
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[\u2009\u202f]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// Runs a program and resolves with its output, or null when it fails or takes too long
export function run(cmd, args, timeout = 10000) {
  return new Promise((resolve) => {
    let out = '',
      err = '',
      done = false,
      p;
    const end = (v) => {
      if (!done) {
        done = true;
        clearTimeout(t);
        resolve(v);
      }
    };
    try {
      p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, LC_ALL: 'C' } });
    } catch (e) {
      resolve({ ok: false, out: '', err: e.message });
      return;
    }
    const t = setTimeout(() => {
      try {
        p.kill('SIGKILL');
      } catch (e) {}
      end({ ok: false, out, err: 'Timed out' });
    }, timeout);
    p.stdout.on('data', (d) => {
      out += d;
    });
    p.stderr.on('data', (d) => {
      err += d;
    });
    p.on('error', (e) => end({ ok: false, out: '', err: e.message, missing: e.code === 'ENOENT' }));
    p.on('close', (code) => end({ ok: code === 0, out, err: err.trim() }));
  });
}

// "disk1" → "Disk 1", "parity2" → "Parity 2", "nvme_pool" stays as it is
export function diskLabel(name) {
  const m = String(name).match(/^(parity|disk|cache)(\d*)$/i);
  if (m) return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + (m[2] ? ' ' + m[2] : '');
  if (name === 'flash') return 'Flash';
  return String(name)
    .replace(/~/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

export const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);
