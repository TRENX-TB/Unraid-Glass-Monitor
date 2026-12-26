// The server this container runs on: everything is read from Unraid's own state files, /proc, /sys, Docker and libvirt.
// Nothing here wakes a sleeping disk: temperatures, SMART values and usage are the ones Unraid already keeps.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Docker, setSelf } from './docker.js';
import { Libvirt } from './libvirt.js';
import { apcupsd, nut } from './ups.js';
import { SysInfo } from './sysinfo.js';
import { startSpeed } from './speed.js';
import { Reach } from './reach.js';
import { nextRun, parseCrontab, parseCron, describe } from './cron.js';
import { Bad } from './http.js';
import { clamp, diskLabel, exists, num, numOrNull, parseIni, plain, readDir, readText, round, run } from './util.js';

const H = process.env.HOST_ROOT || '/host';
const AT = {
  emhttp: process.env.EMHTTP_DIR || `${H}/emhttp`,
  config: `${H}/config`,
  cron: `${H}/cron.d`,
  tmp: `${H}/tmp`,
  sys: process.env.SYS_DIR || '/sys',
  full: false,
};
const K = 1024;
const PSEUDO_IF = /^(lo|veth|docker\d|br-|virbr|vnet|tunl|sit|ip6|gre|erspan|dummy|ifb|shim-|wg|tailscale|tun|tap|macvtap|vhost)/;

export class Local {
  constructor() {
    this.docker = new Docker(process.env.DOCKER_HOST || '/var/run/docker.sock');
    this.virt = new Libvirt(process.env.LIBVIRT_SOCK || '/var/run/libvirt/libvirt-sock');
    this.s = {
      sys: {},
      cpu: {},
      mem: {},
      net: {},
      io: {},
      temps: [],
      fans: [],
      gpu: [],
      array: null,
      disks: [],
      shares: [],
      docker: { on: false, items: [] },
      vms: { on: false, items: [] },
      services: [],
      jobs: [],
      notes: [],
      ups: [],
    };
    this.p = {};
    this.at = {};
    this.online = false;
    this.reach = new Reach();
    this.error = '';
    this.busy = {};
    this.smart = new Map();
    this.info = new SysInfo(this, AT);
    this.spun = new Set();
  }
  static available() {
    return exists(`${AT.emhttp}/var.ini`);
  }

  async start(watched) {
    this.watched = watched;
    this.proc = (await exists(`${H}/proc/1/stat`)) ? `${H}/proc` : '/proc';
    if (await exists(`${H}/sys/class`)) {
      AT.sys = `${H}/sys`;
      AT.full = true;
    } // the host's own view: network cards and the firmware's table too
    const own = await readText('/proc/self/mountinfo'),
      m = own && own.match(/\/containers\/([0-9a-f]{64})\//);
    setSelf(m ? m[1] : process.env.HOSTNAME && /^[0-9a-f]{12}$/.test(process.env.HOSTNAME) ? process.env.HOSTNAME : '');
    // [name, function, how often while someone is looking (s), how often otherwise (s)]
    const jobs = [
      ['fast', () => this.fast(), 5, 15],
      ['array', () => this.readArray(), 10, 30],
      ['docker', () => this.readDocker(), 6, 20],
      ['stats', () => this.docker.measure(this.s.docker.items), 10, 60],
      ['vms', () => this.readVms(), 10, 60],
      ['slow', () => this.readSlow(), 30, 60],
      ['ups', () => this.readUps(), 15, 30],
      ['smart', () => this.readSmart(), 600, 600],
      ['gpu', () => this.readGpu(), 5, 30],
    ];
    for (const j of ['array', 'fast', 'docker', 'slow']) await this.step(j, jobs.find((x) => x[0] === j)[1]);
    this.timer = setInterval(() => {
      const w = this.watched(),
        now = Date.now();
      for (const [n, fn, a, b] of jobs) if (now - (this.at[n] || 0) >= (w ? a : b) * 1000 - 400) this.step(n, fn);
    }, 1000);
  }
  stop() {
    clearInterval(this.timer);
  }
  async step(name, fn) {
    if (this.busy[name]) return;
    this.busy[name] = true;
    this.at[name] = Date.now();
    try {
      await fn();
    } catch (e) {
      if (this.said !== name + e.message) {
        this.said = name + e.message;
        console.error(`${name}: ${e.message}`);
      }
    } finally {
      this.busy[name] = false;
    }
  }

  /* ---------- processor, memory, network, disk speed, sensors ---------- */
  async fast() {
    const [stat, mem, load, up, nd, ds] = await Promise.all([
      readText(`${this.proc}/stat`),
      readText(`${this.proc}/meminfo`),
      readText(`${this.proc}/loadavg`),
      readText(`${this.proc}/uptime`),
      readText(`${this.proc}/1/net/dev`).then((x) => x || readText(`${this.proc}/net/dev`)),
      readText(`${this.proc}/diskstats`),
    ]);
    const now = Date.now(),
      dt = (now - (this.p.t || now)) / 1000;
    if (stat) {
      const cur = {};
      for (const l of stat.split('\n')) {
        const m = l.match(/^(cpu\d*)\s+(.*)/);
        if (m) {
          const v = m[2].trim().split(/\s+/).map(Number),
            idle = v[3] + (v[4] || 0),
            all = v.slice(0, 8).reduce((a, b) => a + b, 0);
          cur[m[1]] = [all - idle, all];
        }
      }
      const p = this.p.cpu,
        pct = (k) => {
          if (!p || !p[k] || !cur[k]) return null;
          const d = cur[k][1] - p[k][1];
          return d > 0 ? round(clamp(((cur[k][0] - p[k][0]) / d) * 100, 0, 100)) : null;
        };
      const cores = Object.keys(cur).filter((k) => k !== 'cpu');
      this.s.cpu = {
        ...this.s.cpu,
        pct: pct('cpu') ?? this.s.cpu.pct ?? null,
        cores: cores.map(pct).map((x) => x ?? 0),
        load: load ? load.split(' ').slice(0, 3).map(Number) : [],
      };
      this.p.cpu = cur;
      this.threads = cores.length;
    }
    if (mem) {
      const g = (k) => num((mem.match(new RegExp(`^${k}:\\s+(\\d+)`, 'm')) || [])[1]) * K,
        total = g('MemTotal'),
        used = total - g('MemAvailable');
      this.s.mem = {
        total,
        used,
        pct: total ? round((used / total) * 100) : null,
        cache: g('Cached') + g('Buffers') + g('SReclaimable'),
        swap: g('SwapTotal') - g('SwapFree'),
      };
    }
    if (up) {
      const u = num(up.split(' ')[0]);
      this.s.sys.boot =
        this.s.sys.boot && Math.abs(this.s.sys.boot - (now - u * 1000)) < 5000 ? this.s.sys.boot : Math.round(now - u * 1000);
    }
    if (nd) {
      const cur = {};
      for (const l of nd.split('\n').slice(2)) {
        const m = l.match(/^\s*([^:]+):\s*(.*)$/);
        if (m) {
          const v = m[2].trim().split(/\s+/).map(Number);
          cur[m[1].trim()] = [v[0], v[8], v[2] + v[10]];
        }
      }
      const p = this.p.net || {},
        real = Object.keys(cur).filter((k) => !PSEUDO_IF.test(k) && !k.includes('.')),
        eth = real.filter((k) => !/^(bond|br)\d/.test(k)),
        use = eth.length ? eth : real,
        ifaces = [];
      for (const k of use) {
        const r = p[k] && dt > 0.5 ? [Math.max(0, (cur[k][0] - p[k][0]) / dt), Math.max(0, (cur[k][1] - p[k][1]) / dt)] : null;
        if (cur[k][0] + cur[k][1] === 0) continue;
        const o = (this.s.net.ifaces || []).find((i) => i.name === k) || {};
        ifaces.push({
          name: k,
          rx: r ? Math.round(r[0]) : (o.rx ?? null),
          tx: r ? Math.round(r[1]) : (o.tx ?? null),
          errors: cur[k][2],
        });
      }
      const sum = (k) => (ifaces.some((i) => i[k] !== null) ? ifaces.reduce((a, i) => a + (i[k] || 0), 0) : null);
      this.s.net = { rx: sum('rx'), tx: sum('tx'), ifaces };
      this.p.net = cur;
    }
    if (ds) {
      const cur = {};
      for (const l of ds.split('\n')) {
        const v = l.trim().split(/\s+/);
        if (v.length > 9) cur[v[2]] = [num(v[5]) * 512, num(v[9]) * 512];
      }
      const p = this.p.disk || {};
      let r = 0,
        w = 0;
      for (const d of this.s.disks) {
        const c = cur[d.dev],
          q = p[d.dev];
        if (c && q && dt > 0.5) {
          d.rps = Math.max(0, Math.round((c[0] - q[0]) / dt));
          d.wps = Math.max(0, Math.round((c[1] - q[1]) / dt));
        }
        r += d.rps || 0;
        w += d.wps || 0;
      }
      this.s.io = { r, w };
      this.p.disk = cur;
    }
    this.p.t = now;
    await this.readSensors();
  }

  async readSensors() {
    const temps = [],
      fans = [],
      chips = {},
      base = `${AT.sys}/class/hwmon`;
    for (const h of await readDir(base)) {
      const dir = `${base}/${h}`,
        chip = ((await readText(`${dir}/name`)) || '').trim();
      if (!chip || /^(nvme|drivetemp)$/.test(chip)) continue; // disks come from Unraid itself
      const nth = (chips[chip] = (chips[chip] || 0) + 1),
        files = await readDir(dir),
        val = async (f) => numOrNull((await readText(`${dir}/${f}`))?.trim());
      const group = /^(coretemp|k\d+temp|zenpower|cpu_thermal|via_cputemp|fam15h_power)$/.test(chip)
        ? 'CPU'
        : /^(amdgpu|nouveau|radeon|i915|xe)$/.test(chip)
          ? 'Graphics'
          : /^(spd5118|jc42)$/.test(chip)
            ? 'Memory'
            : /^(mlx|ixgbe|bnxt|atlantic|aquantia|enp|eth|r8169|igb|igc|i40e|cxgb|be2net|tg3|bnx)/.test(chip)
              ? 'Network'
              : 'Board';
      for (const f of files) {
        const t = f.match(/^temp(\d+)_input$/),
          fan = f.match(/^fan(\d+)_input$/);
        if (!t && !fan) continue;
        const v = await val(f);
        if (v === null) continue;
        if (fan) {
          // a header with nothing on it reads 0, and so does a fan that stopped: it counts once it has been seen turning
          const id = `${chip}${nth}f${fan[1]}`;
          if (v > 0 && v < 30000) this.spun.add(id);
          if (!this.spun.has(id)) continue;
          const pwm = await val(`pwm${fan[1]}`),
            label = ((await readText(`${dir}/fan${fan[1]}_label`)) || '').trim();
          fans.push({
            id,
            name: label || `Fan ${fan[1]}`,
            rpm: v,
            pct: pwm !== null && pwm <= 255 ? Math.round(pwm / 2.55) : null,
            chip,
          });
          continue;
        }
        const c = v / 1000;
        if (c < 1 || c > 125) continue; // an unconnected sensor reads -128, 0 or 127
        const label = ((await readText(`${dir}/temp${t[1]}_label`)) || '').trim(),
          crit = await val(`temp${t[1]}_crit`),
          max = await val(`temp${t[1]}_max`);
        temps.push({
          id: `${chip}${nth}.${t[1]}`,
          chip,
          label,
          name: sensorName(chip, label, t[1], group),
          group,
          c: round(c),
          crit: crit && crit > 40000 && crit < 125000 ? crit / 1000 : null,
          warn: max && max > 40000 && max < 125000 ? max / 1000 : null,
        });
      }
    }
    const all = temps.map((t) => t.name),
      nth = {};
    for (const t of temps) {
      const n = t.name;
      if (all.filter((x) => x === n).length > 1) t.name = `${n} ${(nth[n] = (nth[n] || 0) + 1)}`;
    } // two processors, four memory sticks
    const cpu = temps.filter((t) => t.group === 'CPU'),
      main =
        cpu.find((t) => /^(Package id|Tdie)/.test(t.label)) ||
        cpu.find((t) => /^(Tctl|CPU)/i.test(t.label)) ||
        cpu[0] ||
        temps.find((t) => /cputin|cpu/i.test(t.label));
    if (main) {
      main.main = true;
      this.s.cpu.temp = main.c;
      this.s.cpu.tempMax = main.crit || main.warn || null;
    } else this.s.cpu.temp = null;
    const g = { CPU: 0, Graphics: 1, Memory: 2, Board: 3, Network: 4 };
    this.s.temps = temps
      .filter((t) => t.group !== 'Board' || t.chip !== 'acpitz' || temps.length === 1)
      .sort(
        (a, b) => g[a.group] - g[b.group] || !!b.main - !!a.main || a.name.localeCompare(b.name, undefined, { numeric: true }),
      )
      .map(({ chip, label, ...t }) => t);
    if (new Set(fans.map((f) => f.chip)).size > 1)
      for (const f of fans)
        if (/^Fan \d+$/.test(f.name) && fans.some((g) => g !== f && g.name === f.name)) f.name += ` (${f.chip})`;
    this.s.fans = fans.map(({ chip, ...f }) => f);
  }

  async readGpu() {
    const out = [];
    if (this.nvidia !== false) {
      const r = await run(
        'nvidia-smi',
        [
          '--query-gpu=index,name,temperature.gpu,utilization.gpu,memory.used,memory.total,power.draw,fan.speed',
          '--format=csv,noheader,nounits',
        ],
        6000,
      );
      if (r.missing) this.nvidia = false;
      if (r.ok)
        for (const l of r.out.trim().split('\n')) {
          const v = l.split(',').map((x) => x.trim());
          if (v.length > 7)
            out.push({
              id: 'nv' + v[0],
              name: v[1].replace(/^NVIDIA\s+/, ''),
              temp: numOrNull(v[2]),
              pct: numOrNull(v[3]),
              memUsed: num(v[4]) * K * K,
              memTotal: num(v[5]) * K * K,
              watts: numOrNull(v[6]),
              fan: numOrNull(v[7]),
            });
        }
    }
    for (const c of (await readDir(`${AT.sys}/class/drm`)).filter((x) => /^card\d+$/.test(x))) {
      const d = `${AT.sys}/class/drm/${c}/device`,
        pct = numOrNull((await readText(`${d}/gpu_busy_percent`))?.trim());
      if (pct === null) continue; // AMD publishes these
      const hw = (await readDir(`${d}/hwmon`))[0],
        t = hw ? numOrNull((await readText(`${d}/hwmon/${hw}/temp1_input`))?.trim()) : null,
        w = hw ? numOrNull((await readText(`${d}/hwmon/${hw}/power1_average`))?.trim()) : null;
      out.push({
        id: c,
        name: 'AMD Graphics',
        temp: t ? round(t / 1000) : null,
        pct,
        memUsed: num(await readText(`${d}/mem_info_vram_used`)),
        memTotal: num(await readText(`${d}/mem_info_vram_total`)),
        watts: w ? round(w / 1e6) : null,
        fan: null,
      });
    }
    this.s.gpu = out;
  }

  /* ---------- array, disks, shares ---------- */
  async readArray() {
    const [vt, dt, st, ut, dyn, mon, net] = await Promise.all([
      readText(`${AT.emhttp}/var.ini`),
      readText(`${AT.emhttp}/disks.ini`),
      readText(`${AT.emhttp}/shares.ini`),
      readText(`${AT.emhttp}/devs.ini`),
      readText(`${AT.config}/plugins/dynamix/dynamix.cfg`),
      readText(`${AT.emhttp}/monitor.ini`),
      readText(`${AT.emhttp}/network.ini`),
    ]);
    if (!vt) {
      this.online = false;
      this.reach.bad(true);
      this.error = 'Unraid’s state folder isn’t mounted in this container';
      return;
    }
    const v = (this.v = parseIni(vt)['']),
      cfg = parseIni(dyn),
      dsp = cfg.display || {};
    this.cfg = cfg;
    this.online = true;
    this.reach.good();
    this.error = '';
    if (v.timeZone && process.env.TZ !== v.timeZone) {
      try {
        new Intl.DateTimeFormat('en', { timeZone: v.timeZone });
        process.env.TZ = v.timeZone;
      } catch (e) {}
    }
    this.lim = {
      hot: num(dsp.hot, 45),
      max: num(dsp.max, 55),
      hotS: num(dsp.hotssd, 60),
      maxS: num(dsp.maxssd, 70),
      warn: num(dsp.warning, 70),
      crit: num(dsp.critical, 90),
    };
    const n = parseIni(net),
      ip =
        Object.values(n)
          .map((s) => s['IPADDR:0'])
          .find((x) => x && x !== '127.0.0.1') || '';
    const cpuinfo = this.cpuName ?? ((await readText(`${this.proc}/cpuinfo`)) || '');
    if (this.cpuName === undefined) {
      this.cpuName = (cpuinfo.match(/^model name\s*:\s*(.*)$/m) || ['', ''])[1]
        .replace(/\((R|TM)\)|CPU |Processor| @.*$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      this.cores = new Set(
        [...cpuinfo.matchAll(/^physical id\s*:\s*(\d+)[\s\S]*?^core id\s*:\s*(\d+)/gm)].map((m) => m[1] + ':' + m[2]),
      ).size;
    }
    const scheme = v.USE_SSL === 'yes' ? 'https' : 'http',
      port = v.USE_SSL === 'yes' ? v.PORTSSL : v.PORT;
    const guid = v.flashGUID || v.regGUID || ''; // tells one server from another; only a hash of it leaves this file
    Object.assign(this.s.sys, {
      uid: /[1-9A-F]/i.test(guid) ? createHash('sha256').update(guid).digest('hex').slice(0, 16) : '',
      host: v.NAME || 'Tower',
      comment: v.COMMENT || '',
      os: v.version || '',
      model: v.SYS_MODEL && v.SYS_MODEL !== 'Custom' ? v.SYS_MODEL : '',
      cpu: this.cpuName,
      cores: this.cores || this.threads,
      threads: this.threads,
      ip,
      tz: v.timeZone || '',
      reg: v.regTy || '',
      url: ip ? `${scheme}://${ip}${port && !['80', '443'].includes(port) ? ':' + port : ''}` : '',
    });
    const old = new Map(this.s.disks.map((d) => [d.name, d])),
      ack = parseIni(mon).smart || {};
    const disks = Object.values(parseIni(dt))
      .filter((d) => d.name)
      .map((d) => this.shapeDisk(d, old.get(d.name), ack))
      .filter(Boolean);
    for (const [k, d] of Object.entries(parseIni(ut)))
      if (k && d.device)
        disks.push(
          this.shapeDisk(
            { ...d, name: d.name || d.device, type: 'Unassigned', status: 'DISK_OK' },
            old.get(d.name || d.device),
            ack,
          ),
        );
    this.s.disks = disks;
    this.s.array = shapeArray(v, disks, await this.parityLog());
    this.s.shares = Object.values(parseIni(st))
      .filter((x) => x.name)
      .map((x) => ({
        name: x.name,
        comment: x.comment || '',
        used: num(x.used) * K,
        free: num(x.free) * K,
        pool: x.useCache === 'no' ? '' : x.cachePool || '',
        where:
          {
            no: 'Array',
            yes: `${diskLabel(x.cachePool || 'cache')} → Array`,
            prefer: `Array → ${diskLabel(x.cachePool || 'cache')}`,
            only: diskLabel(x.cachePool || 'cache'),
          }[x.useCache] || '',
        safe: !/^(yellow|red|orange)/.test(x.color || ''),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  shapeDisk(d, was, ack) {
    const status = d.status || '',
      type = d.type || 'Data';
    if (/^DISK_NP$/.test(status) || (!d.device && !d.id && !d.idSb)) return null; // an empty slot (with one parity disk, Unraid lists a second one as “disabled”)
    const flash = type === 'Flash' || d.name === 'flash',
      ssd = d.rotational === '0',
      L = this.lim,
      kind = flash
        ? 'boot'
        : { Parity: 'parity', Data: 'data', Cache: 'pool', Boot: 'boot', Unassigned: 'unassigned' }[type] || 'data';
    const size = num(d.fsSize) * K,
      used = num(d.fsUsed) * K,
      id = d.id || '',
      m = id.match(/^(.*)[_-]([A-Za-z0-9]{6,})$/),
      col = (d.color || '').split('-');
    const bad = /^(DISK_DSBL|DISK_NP_DSBL|DISK_NP_MISSING|DISK_WRONG|DISK_INVALID)/.test(status) || col[0] === 'red';
    return {
      name: d.name,
      label: kind === 'unassigned' ? d.name.replace(/^dev(\d+)$/i, 'Dev $1') : diskLabel(d.name),
      kind,
      pool: kind === 'pool' ? d.name.replace(/\d+$/, '') || d.name : '',
      dev: d.device || '',
      model: (m ? m[1] : id).replace(/_/g, ' '),
      serial: m ? m[2] : '',
      ssd,
      nvme: d.transport === 'nvme' || /^nvme/.test(d.device || ''),
      size: num(d.size) * K,
      temp: flash ? null : numOrNull(d.temp),
      hot: num(d.hotTemp, -1) >= 0 && d.hotTemp ? num(d.hotTemp) : ssd ? L.hotS : L.hot,
      max: num(d.maxTemp, -1) >= 0 && d.maxTemp ? num(d.maxTemp) : ssd ? L.maxS : L.max,
      asleep: !flash && (d.spundown === '1' || (col[1] === 'blink' && d.temp === '*')),
      status,
      state:
        {
          DISK_OK: 'OK',
          DISK_NP_MISSING: 'Missing',
          DISK_DSBL: 'Disabled',
          DISK_NP_DSBL: 'Disabled and Missing',
          DISK_INVALID: 'Being Rebuilt',
          DISK_WRONG: 'Wrong Disk',
          DISK_NEW: 'New',
          DISK_DSBL_NEW: 'Replaced, Not Rebuilt',
        }[status] || status.replace(/^DISK_/, ''),
      ok: !bad,
      errors: num(d.numErrors),
      reads: num(d.numReads),
      writes: num(d.numWrites),
      fs: (d.fsType || '').replace(/^luks:/, ''),
      locked: /^luks:/.test(d.fsType || '') && d.fsStatus !== 'Mounted',
      mounted: d.fsStatus === 'Mounted' || kind === 'unassigned',
      fsState: d.fsStatus && !['Mounted', '-', ''].includes(d.fsStatus) ? d.fsStatus : '',
      total: size,
      used,
      free: num(d.fsFree) * K,
      pct: size ? round((used / size) * 100) : null,
      warnAt: num(d.warning, 0) || L.warn,
      critAt: num(d.critical, 0) || L.crit,
      comment: d.comment || '',
      rps: was ? was.rps : 0,
      wps: was ? was.wps : 0,
      smart: this.smart.get(d.name) || null,
      ack: ack[`${d.name}.ack`] === 'true',
    };
  }

  async parityLog() {
    const t = await readText(`${AT.config}/parity-checks.log`);
    if (!t) return [];
    return parseParityLog(t).slice(-12).reverse();
  }

  async readSmart() {
    for (const d of this.s.disks) {
      const t = await readText(`${AT.emhttp}/smart/${path.basename(d.name)}`);
      if (t) {
        const s = parseSmart(t);
        if (s) this.smart.set(d.name, s);
      }
      d.smart = this.smart.get(d.name) || null;
    }
  }

  /* ---------- containers and VMs ---------- */
  async readDocker() {
    if (!(await this.docker.there())) {
      this.s.docker = { on: false, items: [], error: 'Docker’s socket isn’t mounted in this container' };
      return;
    }
    try {
      this.s.docker = { on: true, items: await this.docker.list(this.s.sys.ip), checkedAt: this.docker.checkedAt };
    } catch (e) {
      this.s.docker = { on: false, items: this.s.docker.items, error: e.message };
    }
    if (
      this.s.docker.on &&
      process.env.CHECK_UPDATES !== 'no' &&
      Date.now() - this.docker.checkedAt > 86400000 &&
      this.docker.info.size &&
      !this.docker.checking
    ) {
      if (this.firstCheck) this.docker.checkUpdates(this.s.docker.items);
      else {
        this.firstCheck = true;
        this.docker.checkedAt = Date.now() - 86400000 + 120000;
      }
    }
  }
  async readVms() {
    this.s.vms = await this.virt.list(this.threads || 1);
  }

  /* ---------- services, schedules, Unraid's own notifications ---------- */
  async readSlow() {
    const v = this.v || {},
      cfg = `${AT.config}/`,
      names = new Set(),
      dom = parseIni(await readText(`${cfg}domain.cfg`))[''],
      apc = parseIni(await readText(`${cfg}plugins/dynamix.apcupsd/dynamix.apcupsd.cfg`))[''],
      nutc = (await readText(`${cfg}plugins/nut/nut.cfg`)) ?? (await readText(`${cfg}plugins/nut-dw/nut-dw.cfg`));
    if (this.proc !== '/proc')
      for (const pid of (await readDir(this.proc)).filter((x) => /^\d+$/.test(x))) {
        const st = await readText(`${this.proc}/${pid}/status`);
        if (!st) continue;
        const ns = st.match(/^NSpid:\s+(.*)$/m);
        if (ns && ns[1].trim().split(/\s+/).length > 1) continue; // a process inside a container
        const nm = st.match(/^Name:\s+(.*)$/m);
        if (nm) names.add(nm[1]);
      }
    const has = (...x) => x.some((n) => names.has(n)),
      yes = (x) => !['no', '', undefined].includes(x),
      list = [];
    const add = (id, name, desc, on, want, show = true) => {
      if (show && names.size) list.push({ id, name, desc, on, want: !!want });
    };
    const tail = (await exists(`${cfg}plugins/tailscale`)) || (await exists(`${cfg}plugins/tailscale.plg`)),
      dev = Object.keys(this.p.net || {});
    add('web', 'Web Interface', 'Unraid’s own pages', has('nginx') && has('php-fpm', 'php-fpm83', 'php-fpm82'), true);
    add('emhttpd', 'Array Manager', 'emhttpd', has('emhttpd'), true);
    add('docker', 'Docker', 'Containers', has('dockerd'), true);
    add('vms', 'VM Manager', 'libvirt', has('libvirtd'), dom.SERVICE === 'enable');
    add('smb', 'SMB Shares', 'Windows and Mac file sharing', has('smbd'), v.shareSMBEnabled && v.shareSMBEnabled !== 'no');
    add('nfs', 'NFS Shares', 'Linux file sharing', has('nfsd'), yes(v.shareNFSEnabled));
    add('ssh', 'SSH', 'Remote terminal', has('sshd'), yes(v.USE_SSH));
    add(
      'telnet',
      'Telnet',
      'Not encrypted; best left off',
      has('in.telnetd', 'inetd') && yes(v.USE_TELNET),
      false,
      yes(v.USE_TELNET),
    );
    add('ntp', 'Clock Sync', 'ntpd', has('ntpd', 'chronyd'), yes(v.USE_NTP));
    add('syslog', 'System Log', 'rsyslogd', has('rsyslogd'), true);
    add('cron', 'Scheduler', 'crond', has('crond'), true);
    add('avahi', 'Network Discovery', 'Avahi, for Macs', has('avahi-daemon'), yes(v.shareAvahiEnabled));
    add('wsd', 'Windows Discovery', 'WSD', has('wsdd2', 'wsdd'), v.USE_WSD === 'yes');
    add(
      'ups',
      'UPS Monitor',
      nutc !== null ? 'NUT' : 'apcupsd',
      has('apcupsd', 'upsmon', 'upsd'),
      apc.SERVICE === 'enable' || /SERVICE="enable"/.test(nutc || ''),
      apc.SERVICE === 'enable' || nutc !== null || has('apcupsd', 'upsmon'),
    );
    add('tailscale', 'Tailscale', 'Private network', has('tailscaled'), tail, tail || has('tailscaled'));
    add(
      'wireguard',
      'WireGuard',
      'VPN tunnel',
      dev.some((d) => /^wg\d/.test(d)),
      false,
      dev.some((d) => /^wg\d/.test(d)),
    );
    try {
      const b = await fs.statfs('/');
      if (AT.full) this.s.box = { total: b.blocks * b.bsize, used: (b.blocks - b.bfree) * b.bsize };
    } catch (e) {} // the container's own root lies in Docker's storage
    this.s.services = list;
    await this.readJobs();
    await this.readNotes();
  }

  async readJobs() {
    let text = await readText(`${AT.cron}/root`);
    if (text === null) {
      text = '';
      for (const p of await readDir(`${AT.config}/plugins`))
        for (const f of (await readDir(`${AT.config}/plugins/${p}`)).filter((x) => x.endsWith('.cron')))
          text += '\n\n' + (await readText(`${AT.config}/plugins/${p}/${f}`));
    }
    const now = Date.now(),
      jobs = parseCrontab(text),
      us = `${AT.tmp}/user.scripts`,
      running = new Set(await readDir(`${us}/running`)),
      v = this.v || {};
    // User Scripts keeps its hourly, daily, weekly and monthly ones in a file of its own. Slackware's times for those are fixed
    const sj = await readText(`${AT.config}/plugins/user.scripts/schedule.json`),
      FIX = { hourly: '47 * * * *', daily: '40 4 * * *', weekly: '30 4 * * 0', monthly: '20 4 1 * *' },
      EV = {
        start: 'When the Array Starts',
        stop: 'When the Array Stops',
        boot: 'At the First Array Start',
        once: 'At the First Array Start',
      };
    if (sj) {
      try {
        for (const [k, x] of Object.entries(JSON.parse(sj))) {
          const name = (String(x.script || k).match(/\/scripts\/([^/]+)\/script$/) || [])[1],
            f = x.frequency;
          if (!name || !f || f === 'disabled' || f === 'custom') continue;
          if (FIX[f]) {
            const c = parseCron(FIX[f]);
            jobs.push({ name, kind: 'script', cron: c.expr, text: describe(c), cmd: `User Scripts: ${f}`, c, tests: [] });
          } else if (EV[f])
            jobs.push({ name, kind: 'script', cron: '', text: EV[f], cmd: `User Scripts: ${f}`, c: null, tests: [] });
        }
      } catch (e) {}
    }
    const last = this.s.array && this.s.array.parity.history[0],
      out = [],
      ids = new Map();
    for (const j of jobs) {
      const n = (ids.get(j.name) || 0) + 1;
      ids.set(j.name, n);
      let ran = null,
        on = false;
      if (j.kind === 'script') {
        on = running.has(j.name);
        const l = await fs.stat(`${us}/tmpScripts/${j.name}/log.txt`).catch(() => null);
        ran = l ? l.mtimeMs : null;
      } else if (j.name === 'Parity Check') {
        on = !!(this.s.array && this.s.array.parity.running);
        ran = last ? last.at : null;
      } else if (j.kind === 'mover') on = v.shareMoverActive === 'yes';
      out.push({
        id: j.name + (n > 1 ? `#${n}` : ''),
        name: j.name,
        kind: j.kind,
        cron: j.cron,
        text: j.text,
        cmd: j.cmd,
        next: j.c ? nextRun(j.c, now, j.tests) : null,
        after: j.c
          ? (() => {
              const a = [];
              let t = now;
              for (let i = 0; i < 5; i++) {
                t = nextRun(j.c, t, j.tests);
                if (!t) break;
                a.push(t);
              }
              return a;
            })()
          : [],
        last: ran,
        running: on,
      });
    }
    this.s.jobs = out.sort((a, b) => (a.next || 9e15) - (b.next || 9e15));
  }

  async readNotes() {
    const p = ((this.cfg && this.cfg.notify && this.cfg.notify.path) || '/tmp/notifications').replace(/\/+$/, ''),
      dir = p.startsWith('/boot/config') ? AT.config + p.slice(12) : p.startsWith('/tmp') ? AT.tmp + p.slice(4) : null;
    if (!dir) {
      this.s.notes = [];
      return;
    }
    const out = [];
    for (const f of (await readDir(`${dir}/unread`)).filter((x) => x.endsWith('.notify')).slice(-100)) {
      const t = await readText(`${dir}/unread/${f}`);
      if (!t) continue;
      const k = parseIni(t.replace(/^#.*$/gm, ''))[''];
      out.push({
        id: f.slice(0, 80),
        at: num(k.timestamp) * 1000,
        title: plain(k.event),
        subject: plain(k.subject),
        text: plain(k.description),
        level: { alert: 'crit', warning: 'warn' }[k.importance] || 'info',
      });
    }
    this.s.notes = out.sort((a, b) => b.at - a.at).slice(0, 60);
  }

  async readUps() {
    if (!this.upsHost) {
      const r = await readText('/proc/net/route'),
        g =
          r &&
          r
            .split('\n')
            .map((l) => l.trim().split(/\s+/))
            .find((x) => x[1] === '00000000' && x[2] !== '00000000');
      this.upsHost =
        process.env.UPS_HOST ||
        (g
          ? g[2]
              .match(/../g)
              .reverse()
              .map((x) => parseInt(x, 16))
              .join('.')
          : this.s.sys.ip || '127.0.0.1');
    }
    const hosts = [...new Set([this.upsHost, this.s.sys.ip].filter(Boolean))];
    for (const h of hosts) {
      const r = (await apcupsd(h)) || (await nut(h));
      if (r) {
        this.s.ups = r.map((u, i) => ({ id: `ups${i}`, ...u }));
        this.upsSeen = Date.now();
        return;
      }
    }
    if (Date.now() - (this.upsSeen || 0) > 120000) this.s.ups = [];
  }

  /* ---------- sleeping disks ---------- */
  // Where this app's own folder really is. On an array disk, saving there would wake it, so then the app waits until it is awake anyway
  async dataHome() {
    const me = this.s.docker.items.find((c) => c.self),
      src = me && me.home;
    if (!src) return { where: '', array: false };
    let m;
    if ((m = src.match(/^\/mnt\/(disk\d+)(\/|$)/))) return { path: src, where: diskLabel(m[1]), array: true, disk: m[1] };
    if ((m = src.match(/^\/mnt\/user0?\/([^/]+)/))) {
      const t = Object.values(parseIni(await readText(`${AT.emhttp}/shares.ini`))).find((x) => x.name === m[1]),
        arr = !!t && ['no', 'yes'].includes(t.useCache || 'no');
      return { path: src, share: m[1], where: !t ? '' : arr ? 'the array' : diskLabel(t.cachePool || 'cache'), array: arr };
    }
    if ((m = src.match(/^\/mnt\/([^/]+)/))) return { path: src, where: diskLabel(m[1]), array: false };
    return { path: src, where: '', array: false };
  }
  async asleepHome() {
    const h = await this.dataHome();
    if (!h.array) return false;
    return this.s.disks.some((d) => (h.disk ? d.name === h.disk : d.kind === 'data') && d.asleep);
  }
  system() {
    return this.info.info();
  }
  procs() {
    return this.info.procs();
  }
  speed() {
    return startSpeed(this.s.docker.items.find((c) => c.self));
  }

  snapshot() {
    return { online: this.online, error: this.error, at: this.at.fast || 0, ...this.s };
  }
  logs(id) {
    if (!this.s.docker.items.some((c) => c.id === id)) throw new Bad('That container is gone', 404);
    return this.docker.logs(id);
  }
  async act(kind, id, what) {
    if (kind === 'container') {
      const c = this.s.docker.items.find((x) => x.id === id);
      if (!c) throw new Error('That container is gone');
      if (c.self && what !== 'restart') throw new Error('This app can’t stop itself');
      await this.docker.act(id, what);
      this.at.docker = 0;
    } else if (kind === 'vm') {
      if (!this.s.vms.items.some((x) => x.id === id)) throw new Error('That VM is gone');
      await this.virt.act(id, what);
      this.at.vms = 0;
    } else throw new Error('Unknown command');
  }
  checkUpdates() {
    return this.docker.checkUpdates(this.s.docker.items);
  }
}

function sensorName(chip, label, n, group) {
  if (/^Package id/.test(label)) return 'Processor';
  if (/^(Tctl|Tdie)$/.test(label)) return label === 'Tdie' ? 'Processor' : 'Processor (Tctl)';
  const chiplet = label.match(/^Tccd(\d+)$/);
  if (chiplet) return `Chiplet ${chiplet[1]}`;
  if (/^Core \d+$/.test(label)) return label;
  if (group === 'Memory') return 'Memory Stick';
  if (group === 'Network')
    return label && !/^temp/.test(label) ? `Network ${label.replace(/\s*temp(erature)?$/i, '')}` : 'Network Card';
  if (group === 'Graphics')
    return { edge: 'Graphics', junction: 'Graphics Hotspot', mem: 'Graphics Memory' }[label] || label || 'Graphics';
  return (
    { SYSTIN: 'Motherboard', CPUTIN: 'CPU Socket' }[label] ||
    (label ? label.replace(/_/g, ' ') : group === 'CPU' ? 'Processor' : chip === 'acpitz' ? 'System' : `Sensor ${n}`)
  );
}

export function shapeArray(v, disks, history = []) {
  const data = disks.filter((d) => d.kind === 'data'),
    par = disks.filter((d) => d.kind === 'parity'),
    sum = (k) => data.reduce((a, d) => a + d[k], 0),
    started = /^STARTED/.test(v.mdState || ''),
    total = sum('total'),
    used = sum('used');
  const pos = num(v.mdResyncPos),
    size = num(v.mdResyncSize),
    dt = num(v.mdResyncDt),
    db = num(v.mdResyncDb),
    act = (v.mdResyncAction || '').split(/\s+/),
    speed = dt > 0 ? (db / dt) * K : 0,
    running = pos > 0;
  const what =
    act[0] === 'recon'
      ? /^[PQ]/.test(act[1] || '')
        ? 'Parity Sync'
        : 'Disk Rebuild'
      : act[0] === 'clear'
        ? 'Disk Clear'
        : act.length > 1 || act[0] !== 'check'
          ? 'Parity Check'
          : 'Read Check';
  const bad = par.filter((d) => /INVALID|DSBL|MISSING|WRONG/.test(d.status)).length,
    s2 = num(v.sbSynced2) * 1000;
  return {
    state: started ? 'started' : 'stopped',
    label: v.fsState && !['Started', 'Stopped'].includes(v.fsState) ? v.fsState : started ? 'Started' : 'Stopped',
    note: !started && v.fsProgress ? v.fsProgress : '',
    total,
    used,
    free: sum('free'),
    pct: total ? round((used / total) * 100) : null,
    data: data.length,
    disabled: num(v.mdNumDisabled),
    missing: num(v.mdNumMissing),
    invalid: num(v.mdNumInvalid),
    mover: v.shareMoverActive === 'yes',
    parity: {
      has: par.length > 0,
      valid: par.length > 0 && !bad,
      disks: par.length,
      running,
      paused: running && dt === 0,
      what: running ? what : '',
      pct: running && size ? round(clamp((pos / size) * 100, 0, 100)) : null,
      speed,
      eta: running && speed > 0 && size > pos ? Math.round(((size - pos) * K) / speed) : null,
      errors: running ? num(v.sbSyncErrs) : null,
      history: history.length
        ? history
        : s2
          ? [
              {
                at: s2,
                secs: Math.max(0, (s2 - num(v.sbSynced) * 1000) / 1000),
                speed: 0,
                code: num(v.sbSyncExit),
                errors: num(v.sbSyncErrs),
                what,
              },
            ]
          : [],
    },
  };
}

export function parseParityLog(t) {
  return t
    .split('\n')
    .map((l) => {
      const [date, secs, speed, code, errors, action, size] = l.trim().split('|'),
        m = (date || '').match(/^(\d{4}) (\w{3})\s+(\d+) (\d+):(\d+):(\d+)$/);
      if (!m) return null;
      const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[2]);
      if (mo < 0) return null;
      const sp = /^[\d.]+$/.test(speed || '')
          ? num(speed)
          : num(speed) * ({ 'KB/s': 1e3, 'MB/s': 1e6, 'GB/s': 1e9 }[(speed || '').replace(/[\d.\s]+/, '')] || 0),
        a = (action || 'check P').trim().split(/\s+/);
      return {
        at: new Date(+m[1], mo, +m[3], +m[4], +m[5], +m[6]).getTime(),
        secs: num(secs),
        speed: sp,
        code: num(code),
        errors: num(errors),
        what:
          a[0] === 'recon'
            ? /^[PQ]/.test(a[1] || '')
              ? 'Parity Sync'
              : 'Disk Rebuild'
            : a[0] === 'clear'
              ? 'Disk Clear'
              : 'Parity Check',
        size: num(size) * K,
      };
    })
    .filter(Boolean);
}

// smartctl's table (hard disks, SATA SSDs) or its "Name: value" list (NVMe), as Unraid saved it
const WATCH = {
  5: 'Reallocated Sectors',
  187: 'Reported Uncorrectable',
  188: 'Command Timeouts',
  197: 'Pending Sectors',
  198: 'Offline Uncorrectable',
  199: 'Cable (CRC) Errors',
};
export function parseSmart(t) {
  const out = { ok: true, hours: null, wear: null, items: [], failing: [] };
  if (/overall-health.*?:\s*FAILED/i.test(t)) out.ok = false;
  for (const l of t.split('\n')) {
    const m = l.match(/^\s*(\d+)\s+(\S+)\s+0x[0-9a-f]+\s+(\d+)\s+(\d+)\s+(\S+)\s+\S+\s+\S+\s+(\S+)\s+(\d+)/i);
    if (m) {
      const id = +m[1],
        raw = num(m[7]);
      if (id === 9) out.hours = raw;
      if (WATCH[id]) out.items.push({ id, name: WATCH[id], v: raw });
      if ([177, 231, 233].includes(id) && out.wear === null) out.wear = 100 - num(m[3]);
      if (m[6] === 'FAILING_NOW') {
        out.ok = false;
        out.failing.push(m[2].replace(/_/g, ' '));
      }
      continue;
    }
    const k = l.match(/^([A-Z][^:]+):\s+(.+?)\s*$/);
    if (!k) continue;
    const n = num(k[2].replace(/,/g, ''));
    if (k[1] === 'Power On Hours') out.hours = n;
    else if (k[1] === 'Percentage Used') out.wear = n;
    else if (k[1] === 'Media and Data Integrity Errors') out.items.push({ id: 'media', name: 'Media Errors', v: n });
    else if (k[1] === 'Unsafe Shutdowns') out.items.push({ id: 'unsafe', name: 'Unsafe Shutdowns', v: n, info: true });
    else if (k[1] === 'Critical Warning' && parseInt(k[2], 16) > 0) {
      out.ok = false;
      out.failing.push('Critical warning');
    }
  }
  return out.hours === null && !out.items.length && out.ok ? null : out;
}
