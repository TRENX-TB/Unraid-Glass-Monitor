// The long answer about a server: board, processor, memory modules, devices, file systems, processes. Read only while somebody looks at it.
// Everything comes from what the kernel already knows (/proc, /sys, the firmware's table). No device and no disk is asked anything.
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import readline from 'node:readline';
import { num, numOrNull, readDir, readText, round } from './util.js';

const line = async (p) => ((await readText(p)) || '').trim(),
  junk =
    /^(to be filled|default string|system (product( name)?|manufacturer|version|serial( number)?)|not (specified|applicable|available)|unknown|none|o\.e\.m\.|oem|0+|x+|empty|undefined|\s*)$/i,
  tidy = (s) => {
    const t = String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
    return junk.test(t) || /to be filled by/i.test(t) ? '' : t;
  };
const link = async (p) => {
  try {
    return (await fs.readlink(p)).split('/').pop();
  } catch (e) {
    return '';
  }
};

/* ---------- the firmware's own table (SMBIOS), as dmidecode reads it ---------- */
const MEM = {
    0x18: 'DDR3',
    0x1a: 'DDR4',
    0x1b: 'LPDDR',
    0x1c: 'LPDDR2',
    0x1d: 'LPDDR3',
    0x1e: 'LPDDR4',
    0x13: 'DDR2',
    0x12: 'DDR',
    0x22: 'DDR5',
    0x23: 'LPDDR5',
  },
  FORM = { 9: 'DIMM', 13: 'SODIMM', 11: 'Soldered' },
  ECC = { 4: 'Parity', 5: 'ECC', 6: 'Multi-bit ECC', 7: 'CRC' };
export function parseDmi(b) {
  const out = { modules: [], slots: 0, max: 0, ecc: '', board: {}, bios: {}, system: {}, chassis: '', caches: [], sockets: [] };
  for (let i = 0; i + 4 <= b.length;) {
    const type = b[i],
      len = b[i + 1];
    if (len < 4 || i + len > b.length) break;
    let e = i + len;
    const str = [];
    if (b[e] === 0 && b[e + 1] === 0) e += 2;
    else {
      while (e < b.length && b[e]) {
        const z = b.indexOf(0, e);
        if (z < 0) {
          e = b.length;
          break;
        }
        str.push(b.toString('latin1', e, z));
        e = z + 1;
      }
      e++;
    }
    const at = i,
      has = (o, n = 1) => len >= o + n,
      s = (o) => (has(o) && b[at + o] ? tidy(str[b[at + o] - 1]) : ''),
      w = (o) => (has(o, 2) ? b.readUInt16LE(at + o) : 0),
      d = (o) => (has(o, 4) ? b.readUInt32LE(at + o) : 0);
    if (type === 0) out.bios = { maker: s(4), version: s(5), date: s(8) };
    else if (type === 1) out.system = { maker: s(4), model: s(5), version: s(6) };
    else if (type === 2 && !out.board.model) out.board = { maker: s(4), model: s(5), version: s(6) };
    else if (type === 4 && has(0x19) && b[at + 0x18] & 0x40) out.sockets.push({ socket: s(4), max: w(0x14), now: w(0x16) });
    else if (type === 7) {
      const z = w(9),
        kb = z === 0xffff ? (d(0x17) & 0x7fffffff) * (d(0x17) >>> 31 ? 64 : 1) : (z & 0x7fff) * (z >> 15 ? 64 : 1);
      if (kb) out.caches.push({ level: (w(5) & 7) + 1, bytes: kb * 1024 });
    } else if (type === 16 && has(8) && b[at + 5] === 3) {
      const kb = d(7);
      out.max += kb === 0x80000000 && has(0xf, 8) ? Number(b.readBigUInt64LE(at + 0xf)) : kb * 1024;
      out.ecc = out.ecc || ECC[b[at + 6]] || '';
    } else if (type === 17) {
      out.slots++;
      const z = w(0xc),
        bytes =
          z === 0 || z === 0xffff
            ? 0
            : z === 0x7fff
              ? (d(0x1c) & 0x7fffffff) * 1048576
              : z & 0x8000
                ? (z & 0x7fff) * 1024
                : z * 1048576,
        mt = (n) => (n === 0xffff ? 0 : n);
      if (bytes)
        out.modules.push({
          slot: s(0x10) || `Slot ${out.slots}`,
          bank: s(0x11),
          bytes,
          type: MEM[b[at + 0x12]] || '',
          form: FORM[b[at + 0xe]] || '',
          speed: mt(w(0x20)) || mt(w(0x15)),
          rated: mt(w(0x15)),
          maker: s(0x17),
          part: s(0x1a),
        });
    }
    if (type === 127) break;
    i = e;
  }
  return out;
}

/* ---------- names of PCI devices ---------- */
const CLASS = [
  [/^0106/, 'Storage', 'SATA controller'],
  [/^0107/, 'Storage', 'SAS controller'],
  [/^0108/, 'Storage', 'NVMe'],
  [/^0104/, 'Storage', 'RAID controller'],
  [/^01/, 'Storage', 'Storage controller'],
  [/^0200/, 'Network', 'Ethernet'],
  [/^02/, 'Network', 'Network'],
  [/^03/, 'Graphics', 'Graphics'],
  [/^0403/, 'Sound', 'Sound'],
  [/^04/, 'Sound', 'Multimedia'],
  [/^0c03/, 'USB', 'USB controller'],
  [/^(12|0b40)/, 'Other', 'Accelerator'],
  [/^(06|05|08|ff|0c05|0c80|1101|1180|0780|0880)/, '', 'Bridge'],
];
async function pciNames(want, file = process.env.PCI_IDS || '/usr/share/misc/pci.ids') {
  const out = new Map();
  try {
    await fs.access(file);
  } catch (e) {
    return out;
  }
  const vendors = new Set([...want].map((x) => x.slice(0, 4)));
  let v = '';
  for await (const l of readline.createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) {
    if (l[0] === '#' || !l) continue;
    if (l[0] === 'C' && l[1] === ' ') break;
    if (l[0] !== '\t') {
      v = l.slice(0, 4);
      const name = l.slice(4).trim();
      if (vendors.has(v)) out.set(v, name);
      else v = '';
    } else if (v && l[1] !== '\t') {
      const k = `${v}:${l.slice(1, 5)}`;
      if (want.has(k)) out.set(k, l.slice(5).trim());
    }
  }
  return out;
}
const short = (s) => {
    const m = s.match(/\[([A-Z]{2,})[^\]]*\]/);
    return m
      ? m[1]
      : s
          .replace(/ and subsidiaries/i, '')
          .replace(/,? (Inc|Corp|Corporation|Co|Ltd|LLC|Technology Group|Semiconductor|Electronics|International)\b\.?,?/gi, '')
          .replace(/ Co\b.*$/, '')
          .replace(/\[.*?\]/g, '')
          .replace(/ \/ .*$/, '')
          .replace(/\s+/g, ' ')
          .trim();
  },
  model = (s, group) => {
    const m = s.match(/\[([^\]]+)\]\s*$/);
    return m && group === 'Graphics' ? m[1] : s.replace(/\s*\[[^\]]*\]/g, '').trim() || s;
  };

export class SysInfo {
  constructor(local, at) {
    this.l = local;
    this.at = at;
  }
  // what never changes while the server runs is read once an hour
  async fixed() {
    if (this.f && Date.now() - this.fAt < 3600000) return this.f;
    const { sys, config } = this.at,
      P = this.l.proc,
      id = `${sys}/class/dmi/id`;
    let dmi = null;
    try {
      dmi = parseDmi(await fs.readFile(`${sys}/firmware/dmi/tables/DMI`));
    } catch (e) {}
    const g = async (n) => tidy(await line(`${id}/${n}`)),
      board = {
        maker: (await g('board_vendor')) || dmi?.board.maker || '',
        model: (await g('board_name')) || dmi?.board.model || '',
        version: await g('board_version'),
        product: (await g('product_name')) ? [await g('sys_vendor'), await g('product_name')].filter(Boolean).join(' ') : '',
        bios: (await g('bios_version')) || dmi?.bios.version || '',
        biosMaker: await g('bios_vendor'),
        biosDate: await line(`${id}/bios_date`),
      };
    const ci = (await readText(`${P}/cpuinfo`)) || '',
      one = (k) => (ci.match(new RegExp(`^${k}\\s*:\\s*(.*)$`, 'm')) || ['', ''])[1],
      flags = ` ${one('flags')} `,
      mods = (await readText(`${P}/modules`)) || '',
      C = `${sys}/devices/system/cpu`;
    const caches = [];
    for (const x of (await readDir(`${C}/cpu0/cache`)).filter((d) => /^index/.test(d))) {
      const s = await line(`${C}/cpu0/cache/${x}/size`),
        t = await line(`${C}/cpu0/cache/${x}/type`);
      if (s)
        caches.push({
          level: num(await line(`${C}/cpu0/cache/${x}/level`)),
          type: t,
          bytes: num(s) * (/M/.test(s) ? 1048576 : 1024),
        });
    }
    const span = (t) => {
      const o = [];
      for (const p of t.split(',').filter(Boolean)) {
        const [a, b = a] = p.split('-').map(Number);
        for (let i = a; i <= b; i++) o.push(i);
      }
      return o;
    };
    const cpu = {
      model: this.l.cpuName,
      sockets: new Set([...ci.matchAll(/^physical id\s*:\s*(\d+)/gm)].map((m) => m[1])).size || 1,
      cores: this.l.s.sys.cores,
      threads: this.l.threads,
      microcode: one('microcode'),
      stepping: one('stepping'),
      virt: / vmx /.test(flags) ? 'Intel VT-x' : / svm /.test(flags) ? 'AMD-V' : '',
      hvm: /^kvm_(intel|amd) /m.test(mods),
      iommu: (await readDir(`${sys}/kernel/iommu_groups`)).length,
      caches,
      l3: dmi ? dmi.caches.filter((c) => c.level === 3).reduce((a, c) => a + c.bytes, 0) : 0,
      governor: await line(`${C}/cpu0/cpufreq/scaling_governor`),
      driver: await line(`${C}/cpu0/cpufreq/scaling_driver`),
      maxMhz: Math.round(num(await line(`${C}/cpu0/cpufreq/cpuinfo_max_freq`)) / 1000) || null,
      eff: span(await line(`${sys}/devices/cpu_atom/cpus`)),
    };
    const list = [];
    for (const slot of await readDir(`${sys}/bus/pci/devices`)) {
      const d = `${sys}/bus/pci/devices/${slot}`,
        h = async (n) => (await line(`${d}/${n}`)).replace(/^0x/, ''),
        cls = await h('class');
      if (!cls) continue;
      const c = CLASS.find(([re]) => re.test(cls)) || [null, 'Other', 'Device'];
      list.push({
        slot: slot.replace(/^0000:/, ''),
        group: c[1],
        kind: c[2],
        v: await h('vendor'),
        d: await h('device'),
        driver: await link(`${d}/driver`),
        iommu: numOrNull(await link(`${d}/iommu_group`)),
        wide: num(await line(`${d}/current_link_width`)) || null,
        gts: await line(`${d}/current_link_speed`),
        wideMax: num(await line(`${d}/max_link_width`)) || null,
        gtsMax: await line(`${d}/max_link_speed`),
      });
    }
    const names = await pciNames(new Set(list.map((x) => `${x.v}:${x.d}`))),
      gen = (s) => ({ 2.5: 1, '5.0': 2, 5: 2, '8.0': 3, '16.0': 4, '32.0': 5, '64.0': 6 })[s.split(' ')[0]] || null;
    const pci = list
      .filter((x) => x.group)
      .map((x) => ({
        slot: x.slot,
        group: x.group,
        kind: x.kind,
        name: model(names.get(`${x.v}:${x.d}`) || `${x.kind} ${x.v}:${x.d}`, x.group),
        maker: short(names.get(x.v) || ''),
        driver: x.driver,
        iommu: x.iommu,
        link: x.wide && gen(x.gts) ? `PCIe ${gen(x.gts)} x${x.wide}` : '',
        less:
          x.wide && x.wideMax && gen(x.gtsMax) && (x.wide < x.wideMax || gen(x.gts) < gen(x.gtsMax))
            ? `PCIe ${gen(x.gtsMax)} x${x.wideMax}`
            : '',
      }));
    const usb = [];
    for (const x of (await readDir(`${sys}/bus/usb/devices`)).filter((n) => /^\d+-[\d.]+$/.test(n))) {
      const d = `${sys}/bus/usb/devices/${x}`;
      if ((await line(`${d}/bDeviceClass`)) === '09') continue;
      usb.push({
        id: x,
        name: tidy(await line(`${d}/product`)) || 'USB device',
        maker: tidy(await line(`${d}/manufacturer`)),
        code: `${await line(`${d}/idVendor`)}:${await line(`${d}/idProduct`)}`,
        mbps: num(await line(`${d}/speed`)) || null,
      });
    }
    const plugins = [];
    for (const f of (await readDir(`${config}/plugins`)).filter((n) => n.endsWith('.plg'))) {
      const t = ((await readText(`${config}/plugins/${f}`)) || '').slice(0, 20000),
        m = t.match(/<!ENTITY\s+version\s+["']([^"']+)["']/) || t.match(/<PLUGIN[^>]*\bversion=["']([^"'&]+)["']/);
      plugins.push({ name: f.slice(0, -4), version: m ? m[1] : '' });
    }
    const cmd = await line(`${P}/cmdline`);
    this.f = {
      board,
      cpu,
      modules: dmi ? dmi.modules : null,
      slots: dmi ? dmi.slots : 0,
      memMax: dmi ? dmi.max : 0,
      ecc: dmi ? dmi.ecc : '',
      pci,
      usb,
      plugins: plugins.sort((a, b) => a.name.localeCompare(b.name)),
      kernel: ((await line(`${P}/version`)).match(/Linux version (\S+)/) || ['', ''])[1],
      uefi: (await readDir(`${sys}/firmware`)).includes('efi'),
      cmdline: cmd.replace(/\b(\S*(?:pass|key|token)\S*=)\S+/gi, '$1…'),
      full: this.at.full,
    };
    this.fAt = Date.now();
    return this.f;
  }

  async info() {
    const f = await this.fixed(),
      P = this.l.proc,
      { sys, config, tmp } = this.at,
      mi = (await readText(`${P}/meminfo`)) || '',
      k = (n) => num((mi.match(new RegExp(`^${n}:\\s+(\\d+)`, 'm')) || [])[1]) * 1024,
      s = this.l.s;
    const arc = num(((await readText(`${P}/spl/kstat/zfs/arcstats`)) || '').match(/^size\s+\d+\s+(\d+)/m)?.[1]),
      docker = s.docker.items.reduce((a, c) => a + (c.mem || 0), 0),
      vms = s.vms.items.reduce((a, v) => a + (v.state === 'running' ? v.rss || v.mem || 0 : 0), 0),
      total = k('MemTotal'),
      used = total - k('MemAvailable');
    const mem = {
      total,
      used,
      available: k('MemAvailable'),
      free: k('MemFree'),
      cache: k('Cached') + k('Buffers') + k('SReclaimable') - k('Shmem'),
      shared: k('Shmem'),
      swapTotal: k('SwapTotal'),
      swapUsed: k('SwapTotal') - k('SwapFree'),
      dirty: k('Dirty'),
      docker,
      vms,
      arc,
      system: Math.max(0, used - docker - vms - arc),
      max: f.memMax,
      ecc: f.ecc,
      slots: f.slots,
      modules: f.modules,
    };
    const ci = (await readText(`${P}/cpuinfo`)) || '',
      cur = [...ci.matchAll(/^cpu MHz\s*:\s*([\d.]+)/gm)].map((m) => Math.round(num(m[1])));
    const df = async (name, p, note = '') => {
      try {
        const x = await fs.statfs(p),
          t = x.blocks * x.bsize;
        return t ? { name, total: t, used: (x.blocks - x.bfree) * x.bsize, note } : null;
      } catch (e) {
        return null;
      }
    };
    const base = `${sys}/class/net`,
      nets = [];
    for (const n of await readDir(base)) {
      if (/^(lo|veth|docker|br-|virbr|vnet|tunl|sit|ip6|gre|erspan|dummy|ifb|shim|macvtap|vhost)/.test(n)) continue;
      const d = `${base}/${n}`,
        sp = num(await line(`${d}/speed`)),
        i = (s.net.ifaces || []).find((x) => x.name === n) || {},
        dev = await link(`${d}/device`);
      if (!dev && !/^(br|bond)\d/.test(n)) continue;
      const c = f.pci.find((x) => dev.endsWith(x.slot));
      nets.push({
        name: n,
        mac: await line(`${d}/address`),
        mtu: num(await line(`${d}/mtu`)),
        speed: sp > 0 ? sp : null,
        duplex: await line(`${d}/duplex`).catch(() => ''),
        up: (await line(`${d}/operstate`)) === 'up',
        real: !!dev,
        card: c ? [c.maker, c.name].filter(Boolean).join(' ') : '',
        driver: await link(`${d}/device/driver`),
        rx: i.rx ?? null,
        tx: i.tx ?? null,
        rxTotal: num(await line(`${d}/statistics/rx_bytes`)),
        txTotal: num(await line(`${d}/statistics/tx_bytes`)),
        errors: num(await line(`${d}/statistics/rx_errors`)) + num(await line(`${d}/statistics/tx_errors`)),
        dropped: num(await line(`${d}/statistics/rx_dropped`)),
      });
    }
    return {
      ...f,
      cpu: { ...f.cpu, mhz: cur, loads: s.cpu.cores || [], load: s.cpu.load || [] },
      mem,
      net: nets.sort((a, b) => b.real - a.real || b.up - a.up || a.name.localeCompare(b.name)),
      fs: (
        await Promise.all([
          df('Docker Storage', '/', 'Images and containers'),
          df('System in Memory', tmp, 'Unraid runs from memory'),
          df('Flash Drive', config, 'Settings and licence'),
        ])
      ).filter(Boolean),
      data: await this.l.dataHome(),
      tasks: num(((await line(`${P}/loadavg`)).split(' ')[3] || '').split('/')[1]),
      at: Date.now(),
    };
  }

  // the busiest processes. Kernel helpers count too; a process in a container carries its container's name
  async procs() {
    const P = this.l.proc,
      take = async () => {
        const m = new Map(),
          t = Date.now();
        await Promise.all(
          (await readDir(P))
            .filter((x) => /^\d+$/.test(x))
            .map(async (pid) => {
              const st = await readText(`${P}/${pid}/stat`);
              if (!st) return;
              const e = st.lastIndexOf(')'),
                v = st.slice(e + 2).split(' ');
              m.set(pid, {
                name: st.slice(st.indexOf('(') + 1, e),
                ticks: num(v[11]) + num(v[12]),
                rss: num(v[21]) * 4096,
                threads: num(v[17]),
              });
            }),
        );
        return { t, m };
      };
    if (!this.pp || Date.now() - this.pp.t > 15000 || Date.now() - this.pp.t < 700) {
      this.pp = await take();
      await new Promise((r) => setTimeout(r, 1000));
    }
    const a = this.pp,
      b = (this.pp = await take()),
      dt = (b.t - a.t) / 1000,
      n = Math.max(1, this.l.threads || 1),
      all = [...b.m].map(([pid, x]) => ({
        pid: +pid,
        name: x.name,
        mem: x.rss,
        threads: x.threads,
        cpu: a.m.has(pid) ? round((Math.max(0, x.ticks - a.m.get(pid).ticks) / 100 / dt / n) * 100, 2) : 0,
      }));
    const top = [
        ...new Set(
          [...all]
            .sort((x, y) => y.cpu - x.cpu)
            .slice(0, 25)
            .concat([...all].sort((x, y) => y.mem - x.mem).slice(0, 25)),
        ),
      ],
      names = new Map(this.l.s.docker.items.map((c) => [c.id, c.name]));
    for (const p of top) {
      const id = ((await readText(`${P}/${p.pid}/cgroup`)) || '').match(/[0-9a-f]{64}/);
      p.box = id ? names.get(id[0]) || '' : '';
      p.vm = /^qemu/.test(p.name);
    }
    return { list: top, count: all.length, at: b.t };
  }
}
