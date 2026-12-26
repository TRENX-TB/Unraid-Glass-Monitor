// Containers, straight from Docker's own API on its socket.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { exists, num, round } from './util.js';

const WHY = {
  EACCES: 'This app isn’t allowed to use Docker’s socket. The README says how, under “Permissions”',
  ENOENT: 'Docker’s socket isn’t mounted in this container',
  ECONNREFUSED: 'Docker isn’t running',
};

export class Docker {
  /** @param where Docker's socket, as a path or unix://…, or tcp://host:port of a proxy that stands in front of it */
  constructor(where) {
    const far = /^(tcp|http):\/\//.test(where) ? new URL(where.replace(/^tcp/, 'http')) : null;
    this.to = far ? { host: far.hostname, port: far.port || 2375 } : { socketPath: where.replace(/^unix:\/\//, '') };
    this.info = new Map();
    this.prev = new Map();
    this.stats = new Map();
    this.updates = new Map();
    this.checkedAt = 0;
    this.checking = false;
  }
  async there() {
    return !this.to.socketPath || (await exists(this.to.socketPath));
  }

  call(method, path, { raw = false, timeout = 15000 } = {}) {
    return new Promise((resolve, reject) => {
      const req = http.request({ ...this.to, method, path, headers: { Host: 'docker' }, timeout }, (res) => {
        const parts = [];
        let size = 0;
        res.on('data', (d) => {
          size += d.length;
          if (size > 32e6) {
            req.destroy(new Error('Answer too large'));
            return;
          }
          parts.push(d);
        });
        res.on('end', () => {
          const buf = Buffer.concat(parts);
          let data = buf;
          if (!raw || res.statusCode >= 400) {
            try {
              data = buf.length ? JSON.parse(buf.toString('utf8')) : null;
            } catch (e) {
              data = buf.toString('utf8');
            }
          }
          if (res.statusCode >= 400) {
            const e = new Error((data && data.message) || `Docker error ${res.statusCode}`);
            e.status = res.statusCode;
            reject(e);
          } else resolve(data);
        });
        res.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new Error('Docker did not answer')));
      req.on('error', (e) => reject(WHY[e.code] ? new Error(WHY[e.code]) : e));
      req.end();
    });
  }

  // The list is asked for every time; the details only when a container was started, stopped or replaced
  async list(hostIp) {
    const list = await this.call('GET', '/containers/json?all=1'),
      seen = new Set(),
      out = [];
    await pool(list, 6, async (c) => {
      const id = c.Id;
      seen.add(id);
      const key = `${c.State}|${c.ImageID}|${(c.Status || '').replace(/\d+ (seconds?|minutes?|hours?|days?|weeks?|months?|years?)|About an? \w+|Less than a second|Up|ago/g, '').trim()}`;
      let d = this.info.get(id);
      if (!d || d.key !== key || Date.now() - d.at > 300000) {
        try {
          const i = await this.call('GET', `/containers/${id}/json`);
          d = { key, at: Date.now(), i };
          this.info.set(id, d);
        } catch (e) {
          if (e.status === 404) return;
          if (!d) d = { key, at: 0, i: null };
        }
      }
      out.push(this.shape(c, d.i, hostIp));
    });
    for (const m of [this.info, this.prev, this.stats]) for (const id of m.keys()) if (!seen.has(id)) m.delete(id);
    return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }

  shape(c, i, hostIp) {
    const l = c.Labels || {},
      st = (i && i.State) || {},
      name = ((c.Names && c.Names[0]) || c.Id.slice(0, 12)).replace(/^\//, '');
    const ports = [
      ...new Map(
        (c.Ports || []).map((p) => [
          `${p.PublicPort || ''}:${p.PrivatePort}/${p.Type}`,
          { host: p.PublicPort || null, port: p.PrivatePort, type: p.Type },
        ]),
      ).values(),
    ].sort((a, b) => a.port - b.port);
    const nets = Object.entries((c.NetworkSettings && c.NetworkSettings.Networks) || {}),
      mode = (c.HostConfig && c.HostConfig.NetworkMode) || '';
    const ip = nets.map(([, n]) => n.IPAddress).find(Boolean) || '',
      running = c.State === 'running';
    const health =
      (st.Health && st.Health.Status) || (/\((healthy|unhealthy|health: starting)\)/.exec(c.Status || '') || [])[1] || '';
    const s = this.stats.get(c.Id) || {};
    const img = c.Image && !/^sha256:/.test(c.Image) ? c.Image : (i && i.Config && i.Config.Image) || c.Image || '';
    return {
      id: c.Id,
      name,
      image: img,
      state: c.State,
      status: c.Status || '',
      health: health === 'none' ? '' : health.replace('health: ', ''),
      since: Date.parse(running || c.State === 'paused' ? st.StartedAt : st.FinishedAt) || 0,
      exit: running ? null : num(st.ExitCode, 0),
      oom: !!st.OOMKilled,
      error: st.Error || '',
      cpu: running ? (s.cpu ?? null) : null,
      mem: running ? (s.mem ?? null) : null,
      memMax: s.memMax || null,
      rx: running ? (s.rx ?? null) : null,
      tx: running ? (s.tx ?? null) : null,
      restarts: (i && i.RestartCount) || 0,
      policy: (i && i.HostConfig && i.HostConfig.RestartPolicy && i.HostConfig.RestartPolicy.Name) || '',
      created: (c.Created || 0) * 1000,
      ports,
      ip,
      net: nets.map(([n]) => n)[0] || mode,
      web: webUrl(l['net.unraid.docker.webui'], c, mode, ip, hostIp),
      icon: iconKey(l['net.unraid.docker.icon']),
      iconUrl: l['net.unraid.docker.icon'] || '',
      project: l['com.docker.compose.project'] || '',
      update: this.updates.get(c.Id) ?? null,
      self: c.Id.startsWith(SELF || '-'),
      home: c.Id.startsWith(SELF || '-')
        ? ((c.Mounts || []).find((m) => m.Destination === '/data') || {}).Source || ''
        : undefined,
    };
  }

  // One reading per container; the share of the whole machine comes from the difference to the one before
  async measure(containers) {
    await pool(
      containers.filter((c) => c.state === 'running'),
      6,
      async (c) => {
        let s;
        try {
          s = await this.call('GET', `/containers/${c.id}/stats?stream=false&one-shot=true`, { timeout: 8000 });
        } catch (e) {
          return;
        }
        const cu = s.cpu_stats || {},
          total = num(cu.cpu_usage && cu.cpu_usage.total_usage),
          sys = num(cu.system_cpu_usage),
          m = s.memory_stats || {},
          ms = m.stats || {};
        const net = Object.values(s.networks || {}).reduce(
            (a, n) => ({ rx: a.rx + num(n.rx_bytes), tx: a.tx + num(n.tx_bytes) }),
            { rx: 0, tx: 0 },
          ),
          t = Date.now(),
          p = this.prev.get(c.id);
        const r = {
          mem: Math.max(0, num(m.usage) - num(ms.inactive_file ?? ms.total_inactive_file)),
          memMax: num(m.limit) || null,
          cpu: null,
          rx: null,
          tx: null,
        };
        if (p && total >= p.total && sys > p.sys) r.cpu = round(Math.min(100, ((total - p.total) / (sys - p.sys)) * 100), 2);
        if (p && t > p.t && net.rx >= p.rx && net.tx >= p.tx) {
          r.rx = Math.round(((net.rx - p.rx) / (t - p.t)) * 1000);
          r.tx = Math.round(((net.tx - p.tx) / (t - p.t)) * 1000);
        }
        this.prev.set(c.id, { total, sys, t, ...net });
        this.stats.set(c.id, {
          ...(this.stats.get(c.id) || {}),
          ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)),
        });
      },
    );
  }

  // Compares each image's digest with the one its registry has now. Docker does the asking, so private registries it can't reach stay unknown
  async checkUpdates(containers) {
    if (this.checking) return;
    this.checking = true;
    try {
      const seen = new Map();
      for (const c of containers) {
        const ref = c.image;
        if (!ref || /^sha256:|@sha256:/.test(ref)) continue;
        if (!seen.has(ref)) {
          let v = null;
          try {
            const img = await this.call('GET', `/images/${encodeURIComponent(this.info.get(c.id)?.i?.Image || ref)}/json`),
              have = (img.RepoDigests || []).map((x) => x.split('@')[1]);
            if (have.length) {
              const d = await this.call('GET', `/distribution/${ref.split('/').map(encodeURIComponent).join('/')}/json`, {
                timeout: 25000,
              });
              const now = d && d.Descriptor && d.Descriptor.digest;
              if (now) v = !have.includes(now);
            }
          } catch (e) {}
          seen.set(ref, v);
        }
        if (seen.get(ref) !== null) this.updates.set(c.id, seen.get(ref));
        else this.updates.delete(c.id);
      }
      this.checkedAt = Date.now();
    } finally {
      this.checking = false;
    }
  }

  async logs(id, tail = 200) {
    const i = await this.call('GET', `/containers/${encodeURIComponent(id)}/json`),
      buf = await this.call('GET', `/containers/${encodeURIComponent(id)}/logs?stdout=1&stderr=1&timestamps=1&tail=${tail}`, {
        raw: true,
      });
    return toLines(i.Config && i.Config.Tty ? buf.toString('utf8') : demux(buf));
  }
  act(id, what) {
    if (!['start', 'stop', 'restart', 'pause', 'unpause'].includes(what)) throw new Error('Unknown command');
    return this.call('POST', `/containers/${encodeURIComponent(id)}/${what}`, { timeout: 90000 }).catch((e) => {
      if (e.status !== 304) throw e;
    });
  }
}

let SELF = '';
export function setSelf(id) {
  SELF = id || '';
}
export const iconKey = (url) =>
  /^https?:\/\//i.test(url || '') ? createHash('sha1').update(url).digest('hex').slice(0, 16) : '';

// Docker puts an 8-byte header in front of every piece of a log that isn't a terminal's
function demux(b) {
  let out = [],
    i = 0;
  while (i + 8 <= b.length) {
    const n = b.readUInt32BE(i + 4);
    if (b[i] > 2 || b[i + 1] || b[i + 2] || b[i + 3]) return b.toString('utf8');
    out.push(b.subarray(i + 8, i + 8 + n));
    i += 8 + n;
  }
  return Buffer.concat(out).toString('utf8');
}
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g; // colours and cursor movements
export function toLines(text) {
  return text
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => {
      const m = l.match(/^(\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)) ?(.*)$/),
        msg = (m ? m[2] : l)
          .replace(ANSI, '')
          .replace(/(?!\t)\p{Cc}/gu, '')
          .slice(0, 600);
      return {
        t: m ? Date.parse(m[1]) : 0,
        m: msg,
        l: /\b(error|fatal|critical|panic|exception)\b/i.test(msg) ? 'e' : /\bwarn(ing)?\b/i.test(msg) ? 'w' : '',
      };
    });
}

// Unraid writes a web page as http://[IP]:[PORT:8080]/: the server's address and the port that 8080 is published on
export function webUrl(tpl, c, mode, ip, hostIp) {
  if (!tpl) return '';
  const own =
    /^(host|bridge|default|none|)$/.test(mode) || /^container:/.test(mode) || (c.Ports || []).some((p) => p.PublicPort) ? '' : ip;
  const u = tpl.replace(/\[IP\]/g, own || hostIp || '').replace(/\[PORT:(\d+)\]/g, (m, p) => {
    const q = (c.Ports || []).find((x) => x.PrivatePort === Number(p) && x.PublicPort);
    return String(own ? p : q ? q.PublicPort : p);
  });
  return /^https?:\/\/[^/:]/i.test(u) ? u : '';
}

async function pool(items, n, fn) {
  const q = [...items];
  await Promise.all(
    Array.from({ length: Math.min(n, q.length) }, async () => {
      while (q.length) await fn(q.shift());
    }),
  );
}
