// Virtual machines, through virsh on Unraid's own libvirt socket.
import { exists, num, round, run } from './util.js';

const STATES = {
  0: 'unknown',
  1: 'running',
  2: 'running',
  3: 'paused',
  4: 'stopping',
  5: 'stopped',
  6: 'crashed',
  7: 'suspended',
};
export class Libvirt {
  constructor(sock) {
    this.sock = sock;
    this.prev = new Map();
    this.meta = new Map();
    this.uri = process.env.LIBVIRT_URI || `qemu+unix:///system?mode=legacy&socket=${sock}`;
    this.missing = false;
  }
  virsh(...cmd) {
    return run('virsh', ['-q', '-c', this.uri, ...cmd], 12000);
  }

  async list(ncpu = 1) {
    if (!process.env.LIBVIRT_URI && !(await exists(this.sock))) return { on: false, items: [] };
    // Named groups only: with its disk figures, libvirt opens the image of every stopped VM, and that could wake the disk it is on
    const r = await this.virsh('domstats --raw --state --cpu-total --balloon --vcpu --interface; list --all --autostart --name');
    if (r.missing) return { on: false, items: [], error: 'virsh is missing from this image' };
    if (!r.ok) return { on: false, items: [], error: whyNot(r.err) };
    const { doms, rest } = parseStats(r.out),
      auto = new Set(rest),
      now = Date.now(),
      items = [];
    for (const d of doms) {
      let m = this.meta.get(d.name);
      if (!m || now - m.at > 600000 || m.state !== d.state) {
        const x = await this.virsh('dumpxml', '--domain', d.name);
        m = { at: now, state: d.state, ...(x.ok ? parseXml(x.out) : {}) };
        this.meta.set(d.name, m);
      }
      const p = this.prev.get(d.name);
      let cpu = null,
        rx = null,
        tx = null;
      if (d.state === 'running' && p && now > p.t && d.cpuTime >= p.cpuTime) {
        const dt = (now - p.t) / 1000;
        cpu = round(Math.min(100, ((d.cpuTime - p.cpuTime) / 1e9 / dt / Math.max(1, ncpu)) * 100), 1);
        if (d.rx >= p.rx && d.tx >= p.tx) {
          rx = Math.round((d.rx - p.rx) / dt);
          tx = Math.round((d.tx - p.tx) / dt);
        }
      }
      this.prev.set(d.name, { t: now, cpuTime: d.cpuTime, rx: d.rx, tx: d.tx });
      items.push({
        id: d.name,
        name: d.name,
        state: d.state,
        cpus: m.cpus || d.cpus,
        mem: d.memMax || m.mem || null,
        rss: d.rss || null,
        memUsed: d.state === 'running' && d.unused != null && d.avail ? d.avail - d.unused : null,
        cpu,
        rx,
        tx,
        disks: m.disks || [],
        auto: auto.has(d.name),
        os: m.os || '',
        desc: m.desc || '',
      });
    }
    for (const k of this.meta.keys())
      if (!doms.some((d) => d.name === k)) {
        this.meta.delete(k);
        this.prev.delete(k);
      }
    return { on: true, items: items.sort((a, b) => a.name.localeCompare(b.name)) };
  }

  async act(name, what) {
    const cmd = { start: 'start', stop: 'shutdown', force: 'destroy', restart: 'reboot', pause: 'suspend', resume: 'resume' }[
      what
    ];
    if (!cmd) throw new Error('Unknown command');
    const r = await this.virsh(cmd, '--domain', name);
    if (!r.ok)
      throw new Error(
        (r.err || 'That did not work')
          .replace(/^error:\s*/gm, '')
          .split('\n')
          .pop(),
      );
  }
}

function whyNot(err) {
  if (/authentication|polkit|(permission|access) denied/i.test(err))
    return 'libvirt doesn’t let this app in. Restart the container: it looks for a way at every start';
  return /connect|socket|refused|No such file/i.test(err) ? '' : err.split('\n')[0];
}

export function parseStats(out) {
  const doms = [],
    rest = [];
  let d = null;
  for (const line of out.split('\n')) {
    const h = line.match(/^Domain: '(.*)'\s*$/);
    if (h) {
      d = { name: h[1], state: 'unknown', cpuTime: 0, cpus: 0, rx: 0, tx: 0, memMax: 0, rss: 0, unused: null, avail: null };
      doms.push(d);
      continue;
    }
    const m = line.match(/^\s+([\w.-]+)=(.*)$/);
    if (m && d) {
      const [, k, v] = m;
      if (k === 'state.state') d.state = STATES[v] || 'unknown';
      else if (k === 'cpu.time') d.cpuTime = num(v);
      else if (k === 'vcpu.current') d.cpus = num(v);
      else if (k === 'balloon.maximum') d.memMax = num(v) * 1024;
      else if (k === 'balloon.rss') d.rss = num(v) * 1024;
      else if (k === 'balloon.unused') d.unused = num(v) * 1024;
      else if (k === 'balloon.available') d.avail = num(v) * 1024;
      else if (/^net\.\d+\.rx\.bytes$/.test(k)) d.rx += num(v);
      else if (/^net\.\d+\.tx\.bytes$/.test(k)) d.tx += num(v);
      continue;
    }
    if (line.trim()) rest.push(line.trim());
  }
  return { doms, rest };
}
const dec = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
export function parseXml(x) {
  const one = (re) => {
      const m = x.match(re);
      return m ? dec(m[1]) : '';
    },
    unit = { KiB: 1024, MiB: 1048576, GiB: 1073741824, bytes: 1, b: 1 };
  const mem = x.match(/<memory(?: unit=['"](\w+)['"])?[^>]*>(\d+)<\/memory>/);
  return {
    cpus: num(one(/<vcpu[^>]*>(\d+)<\/vcpu>/)),
    mem: mem ? num(mem[2]) * (unit[mem[1] || 'KiB'] || 1024) : 0,
    os: one(/<vmtemplate[^>]*\bname=['"]([^'"]*)['"]/),
    disks: [...x.matchAll(/<disk type=['"]\w+['"] device=['"]disk['"][\s\S]*?<\/disk>/g)]
      .map((m) => (m[0].match(/<source (?:file|dev)=['"]([^'"]+)['"]/) || [])[1])
      .filter(Boolean)
      .map(dec),
    desc: one(/<description>([^<]*)<\/description>/).slice(0, 200),
  };
}
