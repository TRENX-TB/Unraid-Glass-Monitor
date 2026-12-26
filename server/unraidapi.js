// A server with nothing installed: Unraid's own API (built in from Unraid 7.2, in the Unraid Connect plugin before that) and an API key.
// Every part is asked for on its own, newest wording first; when that server's version doesn't know a field, the next simpler one is used.
import { request, nice } from './web.js';
import { iconKey, toLines } from './docker.js';
import { shapeArray } from './local.js';
import { describe, nextRun, parseCron } from './cron.js';
import { Reach } from './reach.js';
import { shape } from './shape.js';
import { diskLabel, num, numOrNull, plain, round } from './util.js';

const DISK =
  'name device size status temp numReads numWrites numErrors fsSize fsFree fsUsed type rotational warning critical fsType comment transport color';
export const Q = {
  metrics: [
    '{ metrics { cpu { percentTotal cpus { percentTotal } } memory { total available percentTotal swapUsed buffcache } temperature { sensors { id name type location warning critical current { value unit } } } network { name operstate rxSec txSec receiveErrors transmitErrors bytesReceived } } }',
    '{ metrics { cpu { percentTotal cpus { percentTotal } } memory { total available percentTotal swapUsed buffcache } temperature { sensors { id name type location warning critical current { value unit } } } } }',
    '{ metrics { cpu { percentTotal cpus { percentTotal } } memory { total available percentTotal swapUsed buffcache } } }',
  ],
  array: [
    `{ array { state boot { ${DISK} } parities { ${DISK} isSpinning } disks { ${DISK} isSpinning } caches { ${DISK} isSpinning } parityCheckStatus { date duration speed status errors progress paused running } } }`,
    `{ array { state boot { ${DISK} } parities { ${DISK} } disks { ${DISK} } caches { ${DISK} } } }`,
    '{ array { state parities { name device size status temp numErrors type } disks { name device size status temp numErrors fsSize fsFree fsUsed type } caches { name device size status temp numErrors fsSize fsFree fsUsed type } } }',
  ],
  docker: [
    '{ docker { containers { id names image state status created ports { privatePort publicPort type } autoStart isUpdateAvailable iconUrl webUiUrl labels } } }',
    '{ docker { containers { id names image state status created ports { privatePort publicPort type } autoStart labels } } }',
  ],
  vms: ['{ vms { domains { id name state } } }', '{ vms { domain { uuid name state } } }'],
  info: [
    '{ info { os { hostname uptime kernel } cpu { manufacturer brand cores threads } system { model } versions { core { unraid } } primaryNetwork { ipAddress } } }',
    '{ info { os { hostname uptime kernel } cpu { manufacturer brand cores threads } } }',
  ],
  vars: [
    '{ vars { version name comment sysModel regTy timeZone mdState mdNumDisabled mdNumInvalid mdNumMissing mdResync mdResyncPos mdResyncDb mdResyncDt mdResyncAction mdResyncSize sbSynced sbSynced2 sbSyncErrs sbSyncExit fsState fsProgress shareMoverSchedule shareMoverActive } }',
    '{ vars { version name comment sysModel regTy mdState mdNumDisabled mdNumInvalid mdResyncPos mdResyncDb mdResyncDt mdResyncAction mdResyncSize sbSynced sbSynced2 sbSyncErrs fsState shareMoverSchedule } }',
    '{ vars { version name mdState shareMoverSchedule } }',
  ],
  history: ['{ parityHistory { date duration speed status errors } }'],
  shares: ['{ shares { name comment free used size color } }'],
  notes: [
    '{ notifications { list(filter: { type: UNREAD, offset: 0, limit: 50 }) { id title subject description importance timestamp } } }',
  ],
  ups: [
    '{ upsDevices { id name model status battery { chargeLevel estimatedRuntime } power { inputVoltage loadPercentage nominalPower currentPower } } }',
  ],
  services: ['{ services { id name online version } }'],
};
export const M = {
  container: {
    start: ['mutation($id: PrefixedID!) { docker { start(id: $id) { id } } }'],
    stop: ['mutation($id: PrefixedID!) { docker { stop(id: $id) { id } } }'],
    restart: ['mutation($id: PrefixedID!) { docker { restart(id: $id) { id } } }'],
  },
  vm: {
    start: ['mutation($id: PrefixedID!) { vm { start(id: $id) } }'],
    stop: ['mutation($id: PrefixedID!) { vm { stop(id: $id) } }'],
    force: ['mutation($id: PrefixedID!) { vm { forceStop(id: $id) } }'],
    restart: ['mutation($id: PrefixedID!) { vm { reboot(id: $id) } }'],
    pause: ['mutation($id: PrefixedID!) { vm { pause(id: $id) } }'],
    resume: ['mutation($id: PrefixedID!) { vm { resume(id: $id) } }'],
  },
};
export const SYSTEM = [
  '{ info { baseboard { manufacturer model version memMax memSlots } cpu { manufacturer brand cores threads processors stepping speedmax } memory { layout { size type clockSpeed manufacturer partNum bank formFactor } } system { manufacturer model } os { kernel uefi } networkInterfaces { name macAddress mtu speed duplex operstate virtual } } }',
  '{ info { baseboard { manufacturer model version } cpu { manufacturer brand cores threads processors stepping speedmax } memory { layout { size type clockSpeed manufacturer partNum bank formFactor } } system { manufacturer model } os { kernel uefi } } }',
  '{ info { cpu { manufacturer brand cores threads processors stepping speedmax } system { manufacturer model } os { kernel } } }',
];
export const LOGS = 'query($id: PrefixedID!) { docker { logs(id: $id, tail: 200) { lines { timestamp message } } } }';

const REFUSED = 'Unraid doesn’t accept this API key',
  refused = () => Object.assign(new Error(REFUSED), { final: true }); // asking again won't change that

export class UnraidApi {
  constructor(cfg) {
    this.cfg = cfg;
    this.pick = {};
    this.d = {};
    this.reach = new Reach();
    this.error = '';
    this.at = {};
    this.seen = 0;
    this.no = {};
  }
  async gql(query, variables, timeout = 15000) {
    const r = await request(this.cfg.url + '/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': this.cfg.key },
      body: { query, variables },
      pin: this.cfg.pin || '',
      timeout,
    });
    if (r.status === 401 || r.status === 403) throw refused();
    if (!r.json) throw new Error('Unraid’s API isn’t answering at that address');
    return r.json;
  }
  async part(name) {
    const forms = Q[name];
    if (this.no[name] && Date.now() < this.no[name]) return;
    for (let i = this.pick[name] || 0; i < forms.length; i++) {
      const j = await this.gql(forms[i]),
        errs = (j.errors || []).map((e) => e.message || '');
      if (
        errs.some((m) => /Cannot query field|Unknown (argument|type|field)|GRAPHQL_VALIDATION|Field ".*" of type/i.test(m)) ||
        (j.errors || []).some((e) => e.extensions && e.extensions.code === 'GRAPHQL_VALIDATION_FAILED')
      ) {
        this.pick[name] = i + 1;
        continue;
      }
      if (errs.some((m) => /unauthori[sz]ed|forbidden|permission|API key/i.test(m)) && !(j.data && Object.values(j.data)[0])) {
        this.no[name] = Date.now() + 300000;
        if (/API key|unauthenticated/i.test(errs.join())) throw refused();
        this.denied = { ...this.denied, [name]: true };
        return;
      }
      this.pick[name] = i;
      if (j.data) this.d[name] = j.data;
      return;
    }
    this.no[name] = Date.now() + 3600000;
    this.pick[name] = 0;
  }
  start(watched) {
    this.watched = watched;
    const every = {
      metrics: [5, 30],
      array: [15, 60],
      docker: [10, 60],
      vms: [15, 60],
      info: [600, 600],
      vars: [15, 60],
      history: [600, 900],
      shares: [120, 300],
      notes: [30, 60],
      ups: [15, 60],
      services: [60, 120],
    };
    const loop = async () => {
      const now = Date.now(),
        w = watched(),
        due = Object.keys(every).filter(
          (k) => now - (this.at[k] || 0) >= every[k][w ? 0 : 1] * 1000 - 500 && !(this.no[k] > now),
        );
      const r = await Promise.allSettled(
          due.map((k) => {
            this.at[k] = now;
            return this.part(k);
          }),
        ),
        bad = r.filter((x) => x.status === 'rejected');
      if (due.length) {
        if (bad.length === due.length) {
          const why = bad[0].reason;
          this.error = nice(why).message;
          this.reach.bad(why.final || why.code === 'CERT');
          due.forEach((k) => {
            this.at[k] = now - every[k][w ? 0 : 1] * 1000 + 10000;
          });
        } else {
          this.reach.good();
          this.error = '';
          this.seen = Date.now();
        }
      }
      if (!this.gone) this.t = setTimeout(loop, 1500);
    };
    return loop();
  }
  stop() {
    this.gone = true;
    clearTimeout(this.t);
  }

  /** What this server answered, in this app's form. An answer that makes no sense counts as none. */
  snapshot() {
    try {
      return shape(this.read());
    } catch (e) {
      console.error(e);
      return { ...shape({}), error: 'This server’s answer makes no sense' };
    }
  }
  read() {
    const d = this.d,
      v = (d.vars && d.vars.vars) || {},
      inf = (d.info && d.info.info) || {},
      m = (d.metrics && d.metrics.metrics) || {},
      a = d.array && d.array.array,
      host = v.name || (inf.os && inf.os.hostname) || '',
      url = this.cfg.url,
      ip = (inf.primaryNetwork && inf.primaryNetwork.ipAddress) || new URL(url).hostname;
    const cpu = m.cpu || {},
      mem = m.memory || {},
      sens = ((m.temperature && m.temperature.sensors) || []).filter((t) => !/^(DISK|NVME)$/.test(t.type || '') && t.current);
    const c = (r) => round(r.unit === 'FAHRENHEIT' ? (r.value - 32) / 1.8 : r.unit === 'KELVIN' ? r.value - 273.15 : r.value),
      grp = { CPU_PACKAGE: 'CPU', CPU_CORE: 'CPU', GPU: 'Graphics' };
    const temps = sens
        .map((t) => ({
          id: t.id,
          name: t.name,
          group: grp[t.type] || 'Board',
          c: c(t.current),
          warn: numOrNull(t.warning),
          crit: numOrNull(t.critical),
          main: t.type === 'CPU_PACKAGE',
        }))
        .filter((t) => t.c > 0 && t.c < 126),
      main = temps.find((t) => t.main) || temps.find((t) => t.group === 'CPU');
    const disks = a
        ? [...(a.parities || []), ...(a.disks || []), ...(a.caches || []), ...(a.boot ? [a.boot] : [])].map(apiDisk)
        : [],
      up = inf.os && inf.os.uptime,
      boot = up ? (/^\d+(\.\d+)?$/.test(up) ? Date.now() - Number(up) * 1000 : Date.parse(up) || 0) : 0;
    const nets = (m.network || []).filter(
      (n) => !/^(lo|veth|docker|br-|virbr|vnet|bond\d|br\d|shim|wg|tailscale)/.test(n.name) && num(n.bytesReceived) > 0,
    );
    const hist = ((d.history && d.history.parityHistory) || [])
      .map((h) => ({
        at: Date.parse(h.date) || 0,
        secs: num(h.duration),
        speed: num(h.speed) * (num(h.speed) < 1e5 ? 1e6 : 1),
        code: { CANCELLED: -4, FAILED: -5 }[h.status] || 0,
        errors: num(h.errors),
        what: 'Parity Check',
      }))
      .filter((h) => h.at)
      .sort((x, y) => y.at - x.at)
      .slice(0, 12);
    const vv = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'boolean' ? (x ? 'yes' : 'no') : x]));
    if (a && !vv.mdState) vv.mdState = a.state;
    const arr = a ? shapeArray(vv, disks, hist) : null,
      pc = a && a.parityCheckStatus;
    // the API sends the size of a check as a 32-bit number, which big disks don't fit in: then its own percentage is used
    if (arr && pc && arr.parity.running && (arr.parity.pct === null || !num(vv.mdResyncSize))) {
      const big = Math.max(0, ...disks.filter((x) => x.kind === 'parity').map((x) => x.size));
      arr.parity.pct = numOrNull(pc.progress);
      arr.parity.eta =
        arr.parity.speed > 0 && arr.parity.pct !== null && big
          ? Math.round((big * (1 - arr.parity.pct / 100)) / arr.parity.speed)
          : null;
    }
    if (arr && pc && pc.running && !arr.parity.running)
      Object.assign(arr.parity, {
        running: true,
        paused: !!pc.paused,
        what: 'Parity Check',
        pct: numOrNull(pc.progress),
        errors: numOrNull(pc.errors),
        speed: num(pc.speed) * 1e6,
      });
    const jobs = [],
      mc = v.shareMoverSchedule && parseCron(v.shareMoverSchedule);
    if (mc) {
      const after = [];
      let t = Date.now();
      for (let i = 0; i < 5; i++) {
        t = nextRun(mc, t);
        if (t) after.push(t);
      }
      jobs.push({
        id: 'Mover',
        name: 'Mover',
        kind: 'mover',
        cron: mc.expr,
        text: describe(mc),
        cmd: '',
        next: after[0] || null,
        after,
        last: null,
        running: v.shareMoverActive === true,
      });
    }
    return {
      online: this.reach.state() === 'online',
      error: this.error,
      at: this.seen,
      limited: true,
      denied: Object.keys(this.denied || {}),
      sys: {
        host: host || new URL(url).hostname,
        comment: v.comment || '',
        os: v.version || (inf.versions && inf.versions.core && inf.versions.core.unraid) || '',
        model: v.sysModel && v.sysModel !== 'Custom' ? v.sysModel : (inf.system && inf.system.model) || '',
        cpu: inf.cpu
          ? `${/intel|amd/i.test(inf.cpu.brand || '') ? '' : (inf.cpu.manufacturer || '') + ' '}${inf.cpu.brand || ''}`
              .replace(/\((R|TM)\)|®|™/g, '')
              .trim()
          : '',
        cores: inf.cpu && inf.cpu.cores,
        threads: inf.cpu && inf.cpu.threads,
        ip,
        tz: v.timeZone || '',
        reg: v.regTy ? String(v.regTy).replace(/^./, (x) => x.toUpperCase()) : '',
        url,
        boot: Math.round(boot),
      },
      cpu: {
        pct: cpu.percentTotal !== undefined ? round(cpu.percentTotal) : null,
        cores: (cpu.cpus || []).map((x) => round(x.percentTotal)),
        load: [],
        temp: main ? main.c : null,
        tempMax: main ? main.crit || main.warn : null,
      },
      mem: mem.total
        ? {
            total: num(mem.total),
            used: num(mem.total) - num(mem.available),
            pct: round((1 - num(mem.available) / num(mem.total)) * 100),
            cache: num(mem.buffcache),
            swap: num(mem.swapUsed),
          }
        : {},
      net: {
        rx: m.network ? Math.round(nets.reduce((s, n) => s + num(n.rxSec), 0)) : null,
        tx: m.network ? Math.round(nets.reduce((s, n) => s + num(n.txSec), 0)) : null,
        ifaces: nets.map((n) => ({
          name: n.name,
          rx: Math.round(num(n.rxSec)),
          tx: Math.round(num(n.txSec)),
          errors: num(n.receiveErrors) + num(n.transmitErrors),
        })),
      },
      io: {},
      temps: temps.sort((x, y) => !!y.main - !!x.main || x.group.localeCompare(y.group)),
      fans: [],
      gpu: [],
      array: arr,
      disks,
      shares: ((d.shares && d.shares.shares) || [])
        .map((s) => ({
          name: s.name,
          comment: s.comment || '',
          used: num(s.used) * 1024,
          free: num(s.free) * 1024,
          pool: '',
          where: '',
          safe: !/^(yellow|red|orange)/i.test(s.color || ''),
        }))
        .sort((x, y) => String(x.name).localeCompare(y.name)),
      docker:
        d.docker && d.docker.docker
          ? {
              on: true,
              items: (d.docker.docker.containers || [])
                .map(apiContainer)
                .sort((x, y) => x.name.localeCompare(y.name, undefined, { sensitivity: 'base' })),
            }
          : { on: false, items: [] },
      vms:
        d.vms && d.vms.vms
          ? {
              on: true,
              items: (d.vms.vms.domains || d.vms.vms.domain || []).map((x) => ({
                id: x.id || x.uuid,
                name: x.name || 'VM',
                state:
                  {
                    RUNNING: 'running',
                    IDLE: 'running',
                    PAUSED: 'paused',
                    SHUTDOWN: 'stopping',
                    SHUTOFF: 'stopped',
                    CRASHED: 'crashed',
                    PMSUSPENDED: 'suspended',
                  }[x.state] || 'unknown',
                cpus: null,
                mem: null,
                memUsed: null,
                cpu: null,
                rx: null,
                tx: null,
                disk: null,
                auto: null,
                os: '',
                desc: '',
              })),
            }
          : { on: false, items: [] },
      services: ((d.services && d.services.services) || [])
        .filter((s) => s.name)
        .map((s) => ({
          id: s.id,
          name: s.name.replace(/^./, (x) => x.toUpperCase()),
          desc: s.version || '',
          on: !!s.online,
          want: false,
        })),
      jobs,
      notes: ((d.notes && d.notes.notifications && d.notes.notifications.list) || [])
        .map((n) => ({
          id: n.id,
          at: Date.parse(n.timestamp) || num(n.timestamp) * 1000,
          title: plain(n.title),
          subject: plain(n.subject),
          text: plain(n.description),
          level: { ALERT: 'crit', WARNING: 'warn' }[n.importance] || 'info',
        }))
        .sort((x, y) => y.at - x.at),
      ups: ((d.ups && d.ups.upsDevices) || []).map((u, i) => {
        const on = /batt|discharg|\bOB\b/i.test(u.status) && !/line|online/i.test(u.status);
        return {
          id: `ups${i}`,
          name: u.name,
          model: u.model,
          state: on ? 'battery' : 'ok',
          status: on ? 'On Battery' : 'On Mains',
          charge: numOrNull(u.battery.chargeLevel),
          runtime: numOrNull(u.battery.estimatedRuntime),
          load: numOrNull(u.power.loadPercentage),
          watts:
            numOrNull(u.power.currentPower) ??
            (u.power.nominalPower ? Math.round((u.power.nominalPower * u.power.loadPercentage) / 100) : null),
          volts: numOrNull(u.power.inputVoltage),
        };
      }),
    };
  }
  async logs(id) {
    const j = await this.gql(LOGS, { id }, 20000),
      l = j.data && j.data.docker && j.data.docker.logs;
    if (!l) throw new Error('This server’s Unraid version doesn’t share logs');
    return toLines(l.lines.map((x) => `${new Date(x.timestamp).toISOString()} ${x.message}`).join('\n'));
  }
  async act(kind, id, what) {
    const f = Object.hasOwn(M, kind) && Object.hasOwn(M[kind], what) && M[kind][what];
    if (!f) throw new Error('Unknown command');
    const j = await this.gql(f[0], { id }, 95000);
    if (j.errors && what === 'restart' && kind === 'container' && /Cannot query field/.test(j.errors[0].message)) {
      await this.act(kind, id, 'stop');
      await this.act(kind, id, 'start');
      return;
    }
    if (j.errors)
      throw new Error(
        /permission|forbidden|unauthori/i.test(j.errors[0].message)
          ? 'This API key may only look, not start or stop'
          : j.errors[0].message,
      );
    this.at[kind === 'vm' ? 'vms' : 'docker'] = 0;
  }
  async system() {
    let j = null;
    for (const q of SYSTEM) {
      j = await this.gql(q, undefined, 30000);
      if (j.data && j.data.info) break;
    }
    const i = j && j.data && j.data.info;
    if (!i) throw new Error('This server’s Unraid version doesn’t share its hardware');
    const b = i.baseboard || {},
      c = i.cpu || {},
      s = this.snapshot(),
      m = s.mem || {};
    const mods = ((i.memory && i.memory.layout) || [])
      .filter((x) => num(x.size))
      .map((x, n) => ({
        slot: x.bank || `Slot ${n + 1}`,
        bank: '',
        bytes: num(x.size),
        type: x.type || '',
        form: x.formFactor || '',
        speed: num(x.clockSpeed),
        rated: 0,
        maker: x.manufacturer || '',
        part: (x.partNum || '').trim(),
      }));
    return {
      limited: true,
      board: {
        maker: b.manufacturer || '',
        model: b.model || '',
        version: b.version || '',
        product: [i.system && i.system.manufacturer, i.system && i.system.model].filter(Boolean).join(' '),
        bios: '',
        biosMaker: '',
        biosDate: '',
      },
      cpu: {
        model: s.sys.cpu,
        sockets: num(c.processors) || 1,
        cores: c.cores,
        threads: c.threads,
        stepping: c.stepping == null ? '' : String(c.stepping),
        microcode: '',
        virt: '',
        hvm: null,
        iommu: null,
        caches: [],
        governor: '',
        driver: '',
        maxMhz: c.speedmax ? Math.round(num(c.speedmax) * 1000) : null,
        eff: [],
        mhz: [],
        loads: s.cpu.cores,
        load: [],
      },
      mem: {
        total: m.total || 0,
        used: m.used || 0,
        available: (m.total || 0) - (m.used || 0),
        cache: m.cache || 0,
        swapUsed: m.swap || 0,
        modules: mods,
        slots: num(b.memSlots),
        max: num(b.memMax),
        ecc: '',
      },
      kernel: (i.os && i.os.kernel) || '',
      uefi: i.os ? i.os.uefi : null,
      pci: null,
      usb: null,
      plugins: null,
      fs: [],
      data: null,
      net: (i.networkInterfaces || [])
        .filter((n) => !n.virtual && !/^(lo|veth|docker|br-|virbr|vnet)/.test(n.name))
        .map((n) => ({
          name: n.name,
          mac: n.macAddress || '',
          mtu: num(n.mtu),
          speed: num(n.speed) || null,
          duplex: n.duplex || '',
          up: n.operstate === 'up',
          real: true,
          card: '',
          driver: '',
          errors: 0,
          dropped: 0,
          rx: null,
          tx: null,
          rxTotal: 0,
          txTotal: 0,
        })),
      at: Date.now(),
    };
  }
  procs() {
    throw new Error('Unraid’s API doesn’t list processes. A client there does');
  }
  speed() {
    throw new Error('A speed test needs Unraid Monitor on that server');
  }
  checkUpdates() {
    this.at.docker = 0;
    return Promise.resolve();
  }
  static async probe(url, key) {
    // the web page may send http on to https, or to its own myunraid.net name: use wherever it ends up
    const r0 = await request(url + '/graphql', { pin: 'ask', redirect: 3, timeout: 10000 });
    const base = new URL(r0.url).origin,
      pin = r0.cert;
    const j = await new UnraidApi({ url: base, key, pin }).gql('{ vars { name version } }');
    if (!j.data || !j.data.vars) {
      const m = ((j.errors || [])[0] || {}).message || '';
      throw new Error(
        /api key|unauth|forbidden|permission/i.test(m) ? REFUSED : m || 'Unraid’s API isn’t answering at that address',
      );
    }
    return { name: j.data.vars.name || 'Server', url: base, pin };
  }
}

function apiDisk(d) {
  const kind = { PARITY: 'parity', DATA: 'data', CACHE: 'pool', FLASH: 'boot', BOOT: 'boot' }[d.type] || 'data',
    st = d.status || 'DISK_OK',
    ssd = d.rotational === false,
    total = num(d.fsSize) * 1024,
    used = num(d.fsUsed) * 1024;
  return {
    name: d.name || d.device,
    label: diskLabel(d.name || d.device || '?'),
    kind,
    pool: kind === 'pool' ? String(d.name).replace(/\d+$/, '') : '',
    dev: d.device || '',
    model: '',
    serial: '',
    ssd,
    nvme: d.transport === 'nvme' || /^nvme/.test(d.device || ''),
    size: num(d.size) * 1024,
    temp: numOrNull(d.temp),
    hot: ssd ? 60 : 45,
    max: ssd ? 70 : 55,
    asleep: d.isSpinning === false,
    status: st,
    state:
      {
        DISK_OK: 'OK',
        DISK_NP_MISSING: 'Missing',
        DISK_DSBL: 'Disabled',
        DISK_NP_DSBL: 'Disabled and Missing',
        DISK_INVALID: 'Being Rebuilt',
        DISK_WRONG: 'Wrong Disk',
        DISK_NEW: 'New',
      }[st] || st.replace(/^DISK_/, ''),
    ok: !/DSBL|MISSING|WRONG|INVALID/.test(st),
    errors: num(d.numErrors),
    reads: num(d.numReads),
    writes: num(d.numWrites),
    fs: d.fsType || '',
    locked: false,
    mounted: true,
    fsState: '',
    total,
    used,
    free: num(d.fsFree) * 1024,
    pct: total ? round((used / total) * 100) : null,
    warnAt: num(d.warning, 0) || 70,
    critAt: num(d.critical, 0) || 90,
    comment: d.comment || '',
    rps: null,
    wps: null,
    smart: null,
    ack: false,
  };
}
function apiContainer(c) {
  const l = c.labels || {},
    state = String(c.state || '').toLowerCase(),
    h = (/\((healthy|unhealthy|health: starting)\)/.exec(c.status || '') || [])[1] || '',
    ex = /Exited \((\d+)\)/.exec(c.status || ''),
    icon = c.iconUrl || l['net.unraid.docker.icon'] || '';
  return {
    id: c.id,
    name: String((c.names || [])[0] || c.id).replace(/^\//, ''),
    image: c.image || '',
    state,
    status: c.status || '',
    health: h.replace('health: ', ''),
    since: 0,
    exit: ex ? Number(ex[1]) : null,
    oom: false,
    error: '',
    cpu: null,
    mem: null,
    memMax: null,
    rx: null,
    tx: null,
    restarts: null,
    policy: '',
    created: num(c.created) * 1000,
    ports: (c.ports || []).map((p) => ({
      host: p.publicPort || null,
      port: p.privatePort,
      type: String(p.type || 'tcp').toLowerCase(),
    })),
    ip: '',
    net: '',
    web: /^https?:\/\/[^[\]/]/.test(c.webUiUrl || '') ? c.webUiUrl : '',
    icon: iconKey(icon),
    iconUrl: icon,
    project: l['com.docker.compose.project'] || '',
    update: c.isUpdateAvailable ?? null,
    auto: c.autoStart,
    self: false,
  };
}
