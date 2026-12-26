// Decides what needs attention, keeps a list of what happened, and passes it on (ntfy, Discord, Telegram or a webhook; all free).
import { request } from './web.js';
import { log } from './util.js';
import { GRACE } from './reach.js';

const MIN = 60000,
  tb = (b) => (b >= 1e12 ? `${(b / 1e12).toFixed(1)} TB` : `${Math.round(b / 1e9)} GB`);
export class Alerts {
  constructor(cfg, save) {
    this.cfg = cfg;
    this.save = save;
    this.on = new Map();
    this.wait = new Map();
    this.ran = new Set();
    this.q = [];
    this.log = cfg.log || (cfg.log = []);
    this.boot = Date.now();
    this.telegram = 'https://api.telegram.org';
  }
  deg(c) {
    return this.cfg.unit === 'F' ? `${Math.round(c * 1.8 + 32)} °F` : `${Math.round(c)} °C`;
  }

  // what's wrong right now: key → { level, title, text, hold (ms it has to last) }
  look(servers, checks) {
    const R = this.cfg.rules,
      out = new Map(),
      frozen = new Set();
    for (const s of servers) {
      const add = (rule, key, level, title, text, hold = 0, screen = '') => {
        if (R[rule]) out.set(`${s.id}/${key}`, { rule, level, title, text, hold, server: s.id, name: s.name, screen });
      };
      if (s.reach === 'connecting') {
        frozen.add(s.id); // nothing is known about it yet
        continue;
      }
      if (!s.online) {
        // it's offline GRACE after its first missed answer: two minutes without one, all together
        add('offline', 'offline', 'crit', `${s.name} Is Offline`, s.error || 'It stopped answering', 2 * MIN - GRACE);
        frozen.add(s.id);
        continue;
      }
      // temperatures: a disk's limits are Unraid's own, a processor's is the one chosen here
      if (s.cpu.temp !== null && s.cpu.temp !== undefined && s.cpu.temp >= R.cpuTemp)
        add(
          'temps',
          'cpu-temp',
          s.cpu.temp >= R.cpuTemp + 8 ? 'crit' : 'warn',
          'Processor Is Hot',
          `${this.deg(s.cpu.temp)}. Your limit is ${this.deg(R.cpuTemp)}`,
          MIN,
          'temps',
        );
      for (const t of s.temps)
        if (!t.main && t.group !== 'CPU' && t.crit && t.c >= t.crit)
          add(
            'temps',
            `temp-${t.id}`,
            'warn',
            `${t.name} Is Hot`,
            `${this.deg(t.c)}. Its limit is ${this.deg(t.crit)}`,
            MIN,
            'temps',
          );
      for (const g of s.gpu)
        if (g.temp >= 88)
          add('temps', `gpu-${g.id}`, 'warn', 'Graphics Card Is Hot', `${g.name}: ${this.deg(g.temp)}`, 2 * MIN, 'temps');
      for (const d of s.disks) {
        const scr = `disk:${d.name}`;
        if (d.temp !== null && d.temp >= d.hot && d.temp < 120)
          add(
            'temps',
            `disk-temp-${d.name}`,
            d.temp >= d.max ? 'crit' : 'warn',
            `${d.label} Is Hot`,
            `${this.deg(d.temp)}. Unraid’s limit is ${this.deg(d.temp >= d.max ? d.max : d.hot)}`,
            MIN,
            scr,
          );
        if (!d.ok)
          add(
            'disks',
            `disk-state-${d.name}`,
            d.status === 'DISK_INVALID' ? 'warn' : 'crit',
            `${d.label}: ${d.state}`,
            d.model || 'Unraid reports a problem with this disk',
            0,
            scr,
          );
        else if (d.fsState && s.array && s.array.state === 'started' && /unmountable|wrong|no file system/i.test(d.fsState))
          add('disks', `disk-fs-${d.name}`, 'crit', `${d.label} Can’t Be Mounted`, d.fsState, MIN, scr);
        if (d.errors > 0)
          add(
            'disks',
            `disk-errors-${d.name}`,
            'crit',
            `${d.label} Has Read Errors`,
            `${d.errors.toLocaleString('en')} since the array was started`,
            0,
            scr,
          );
        if (d.smart && !d.ack) {
          const bad = d.smart.items.filter((i) => !i.info && i.id !== 188 && i.id !== 199 && i.v > 0);
          if (!d.smart.ok)
            add(
              'disks',
              `smart-${d.name}`,
              'crit',
              `${d.label} Is Failing`,
              `SMART: ${d.smart.failing.join(', ') || 'failed'}`,
              0,
              scr,
            );
          else if (bad.length)
            add(
              'disks',
              `smart-${d.name}`,
              'warn',
              `${d.label} Shows Wear`,
              bad.map((b) => `${b.name}: ${b.v}`).join(', '),
              0,
              scr,
            );
        }
        if (d.pct !== null && d.pct >= R.spaceAt && d.kind !== 'parity')
          add(
            'space',
            `space-${d.name}`,
            d.pct >= 99 ? 'crit' : 'warn',
            `${d.label} Is Nearly Full`,
            `${Math.round(d.pct)} % used, ${tb(d.free)} left`,
            MIN,
            scr,
          );
      }
      if (s.box && s.box.total && (s.box.used / s.box.total) * 100 >= R.spaceAt)
        add(
          'space',
          'docker-box',
          'warn',
          'Docker’s Storage Is Nearly Full',
          `${Math.round((s.box.used / s.box.total) * 100)} % used, ${tb(s.box.total - s.box.used)} left`,
          MIN,
          'system',
        );
      const a = s.array;
      if (a) {
        if (a.state !== 'started')
          add(
            'disks',
            'array',
            'crit',
            'The Array Is Stopped',
            a.note || 'Shares, containers and VMs on it aren’t available',
            3 * MIN,
            'storage',
          );
        if (a.parity.has && !a.parity.valid && !a.parity.running)
          add('disks', 'parity', 'crit', 'Parity Isn’t Valid', 'A failed disk couldn’t be rebuilt at the moment', 0, 'storage');
        const l = a.parity.history[0];
        if (l && l.errors > 0 && l.code === 0)
          add(
            'disks',
            'parity-errors',
            'warn',
            'Parity Check Found Errors',
            `${l.errors.toLocaleString('en')} on ${new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
            0,
            'storage',
          );
      }
      if (s.cpu.pct >= 95)
        add('load', 'cpu', 'warn', 'Processor Is Flat Out', `${Math.round(s.cpu.pct)} % for more than 10 minutes`, 10 * MIN);
      if (s.mem.pct >= 95) add('load', 'mem', 'warn', 'Memory Is Nearly Full', `${Math.round(s.mem.pct)} % used`, 5 * MIN);
      for (const c of s.docker.items) {
        const k = `${s.id}/container/${c.name}`,
          scr = `container:${c.id}`;
        if (c.state === 'running') this.ran.add(k);
        const watched = this.cfg.watch[k];
        if (c.health === 'unhealthy')
          add(
            'apps',
            `sick-${c.name}`,
            'warn',
            `${c.name} Is Unhealthy`,
            'It’s running, but its own health check fails',
            2 * MIN,
            scr,
          );
        if (c.state === 'restarting')
          add('apps', `loop-${c.name}`, 'warn', `${c.name} Keeps Restarting`, c.error || c.status, MIN, scr);
        else if (c.state !== 'running' && c.state !== 'paused' && c.state !== 'created') {
          const crash = c.oom || (c.exit !== null && ![0, 137, 143, 130].includes(c.exit));
          if (watched || (crash && (this.ran.has(k) || c.since > this.cfg.created)))
            add(
              'apps',
              `down-${c.name}`,
              watched ? 'crit' : 'warn',
              `${c.name} ${c.oom ? 'Ran Out of Memory' : crash ? 'Has Crashed' : 'Isn’t Running'}`,
              crash && !c.oom ? `It stopped with code ${c.exit}` : c.status || 'Stopped',
              MIN,
              scr,
            );
        } else if (watched && c.state !== 'running')
          add('apps', `down-${c.name}`, 'crit', `${c.name} Isn’t Running`, c.status || c.state, MIN, scr);
      }
      for (const v of s.vms.items) {
        const w = this.cfg.watch[`${s.id}/vm/${v.name}`];
        if (v.state === 'crashed' || (w && v.state !== 'running'))
          add(
            'apps',
            `vm-${v.name}`,
            w ? 'crit' : 'warn',
            `${v.name} ${v.state === 'crashed' ? 'Has Crashed' : 'Isn’t Running'}`,
            'Virtual machine',
            MIN,
            `vm:${v.id}`,
          );
      }
      for (const x of s.services)
        if (x.want && !x.on)
          add(
            'services',
            `svc-${x.id}`,
            'warn',
            `${x.name} Isn’t Running`,
            'It’s turned on in Unraid’s settings',
            3 * MIN,
            'services',
          );
      for (const u of s.ups) {
        if (u.state === 'battery')
          add(
            'ups',
            `${u.id}`,
            'crit',
            'Running on Battery',
            `${u.name}: ${u.charge ?? '–'} %${u.runtime ? `, about ${Math.round(u.runtime / 60)} min left` : ''}`,
            5000,
          );
        else if (u.state === 'lost') add('ups', u.id, 'warn', 'UPS Isn’t Answering', u.name, 2 * MIN);
        if (u.replace) add('ups', `${u.id}-old`, 'warn', 'UPS Battery Needs Replacing', u.name);
      }
      if (R.unraid)
        for (const n of s.notes)
          if (n.level !== 'info' && !(this.cfg.hidden || {})[`${s.id}/${n.id}`])
            add('unraid', `note-${n.id}`, n.level, n.subject || n.title, n.text.slice(0, 300), 0, 'notes');
    }
    if (R.checks)
      for (const c of checks)
        if (c.ok === false && c.fails >= 2)
          out.set(`check/${c.id}`, {
            rule: 'checks',
            level: 'crit',
            title: `${c.name} Isn’t Answering`,
            text: c.why || c.target,
            hold: 0,
            server: '',
            name: '',
            screen: `check:${c.id}`,
          });
    return { out, frozen };
  }

  tick(servers, checks, now = Date.now()) {
    const { out, frozen } = this.look(servers, checks);
    let changed = false;
    const sent = [];
    for (const [k, a] of out) {
      const cur = this.on.get(k);
      if (cur) {
        Object.assign(cur, a);
        cur.gone = 0;
        continue;
      }
      const since = this.wait.get(k) || now;
      if (!this.wait.has(k)) this.wait.set(k, now);
      if (now - since < a.hold) continue;
      this.wait.delete(k);
      const n = { key: k, since: a.hold ? since : now, gone: 0, ...a };
      this.on.set(k, n);
      changed = true;
      const old = this.log.find((l) => l.key === k && !l.until);
      if (old) n.since = old.since;
      else {
        this.log.unshift({
          key: k,
          server: a.server,
          name: a.name,
          level: a.level,
          title: a.title,
          text: a.text,
          since: n.since,
          until: 0,
        });
        sent.push([n, false]);
        log(`${a.name ? a.name + ': ' : ''}${a.title} (${a.text})`);
      }
    }
    for (const k of this.wait.keys()) if (!out.has(k)) this.wait.delete(k);
    for (const [k, a] of this.on) {
      if (out.has(k) || (frozen.has(a.server) && k !== `${a.server}/offline`)) continue;
      a.gone = a.gone || now;
      if (now - a.gone < 30000 && servers.some((s) => s.id === a.server)) continue; // back to normal for half a minute
      this.on.delete(k);
      changed = true;
      const l = this.log.find((x) => x.key === k && !x.until);
      if (l) l.until = now;
      const muted = this.cfg.muted[k];
      delete this.cfg.muted[k];
      if (!muted && this.cfg.send.ended) sent.push([a, true]);
    }
    // left open by an earlier run and no longer true
    if (now - this.boot > 5 * MIN)
      for (const l of this.log)
        if (!l.until && !this.on.has(l.key) && !this.wait.has(l.key) && !frozen.has(l.server)) {
          l.until = now;
          changed = true;
        }
    if (this.log.length > 200) this.log.length = 200;
    if (sent.length)
      this.push(sent.filter(([a, end]) => this.cfg.send.level !== 'crit' || a.level === 'crit' || (end && a.level === 'crit')));
    if (changed) this.save();
    return changed;
  }
  list() {
    return [...this.on.values()]
      .map(({ hold, gone, rule, ...a }) => ({ ...a, muted: !!this.cfg.muted[a.key] }))
      .sort((a, b) => a.muted - b.muted || (a.level === b.level ? b.since - a.since : a.level === 'crit' ? -1 : 1));
  }
  drop(id) {
    for (const k of this.on.keys()) if (k.startsWith(id + '/')) this.on.delete(k);
    for (const l of this.log) if (l.server === id && !l.until) l.until = Date.now();
  }

  /** After Erase Everything: nothing is known and nothing waits to be sent. */
  clear() {
    for (const x of [this.on, this.wait, this.ran]) x.clear();
    this.q = [];
    this.log = this.cfg.log;
    this.boot = Date.now();
  }

  /* ---------- passing it on ---------- */
  push(list) {
    if (!list.length || !this.channels().length) return;
    const msgs =
      list.length > 4
        ? [
            {
              title: `${list.length} Things Changed`,
              text: list
                .slice(0, 20)
                .map(([a, end]) => `${end ? '✓' : '•'} ${a.name ? a.name + ': ' : ''}${a.title}`)
                .join('\n'),
              level: list.some(([a, e]) => !e && a.level === 'crit') ? 'crit' : 'warn',
              ended: list.every(([, e]) => e),
              server: '',
            },
          ]
        : list.map(([a, end]) => ({
            title: `${a.name && !a.title.startsWith(a.name) ? a.name + ': ' : ''}${end ? 'Over: ' : ''}${a.title}`,
            text: end ? 'Back to normal' : a.text,
            level: a.level,
            ended: end,
            server: a.name,
          }));
    for (const m of msgs) for (const c of this.channels()) this.q.push({ c, m, tries: 0, at: 0 });
    this.work();
  }
  channels() {
    return ['ntfy', 'discord', 'telegram', 'webhook'].filter((k) => this.cfg.send[k]);
  }
  async work() {
    if (this.working) return;
    this.working = true;
    try {
      for (const j of [...this.q]) {
        if (j.at > Date.now()) continue;
        try {
          await this.deliver(j.c, j.m);
          this.q.splice(this.q.indexOf(j), 1);
        } catch (e) {
          if (++j.tries >= 5) {
            this.q.splice(this.q.indexOf(j), 1);
            log(`${j.c}: gave up (${e.message})`);
          } else j.at = Date.now() + j.tries * MIN;
        }
      }
    } finally {
      this.working = false;
    }
    if (this.q.length) {
      clearTimeout(this.wt);
      this.wt = setTimeout(() => this.work(), 30000);
    }
  }
  async deliver(ch, m) {
    const s = this.cfg.send[ch];
    if (!s) return;
    const told = ch === 'telegram' || ch === 'discord'; // what a freely chosen address answers isn't shown to anybody
    const post = async (url, body, headers = {}) => {
      const r = await request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body,
        timeout: 12000,
      });
      if (r.status >= 300) throw new Error((told && r.json && (r.json.description || r.json.message)) || `Error ${r.status}`);
    };
    if (ch === 'ntfy')
      await post(
        s.url,
        {
          topic: s.topic,
          title: m.title,
          message: m.text,
          priority: m.ended ? 3 : m.level === 'crit' ? 5 : 4,
          tags: [m.ended ? 'white_check_mark' : m.level === 'crit' ? 'rotating_light' : 'warning'],
        },
        s.token ? { Authorization: `Bearer ${s.token}` } : {},
      );
    else if (ch === 'discord')
      await post(s.url, {
        username: 'Unraid Monitor',
        embeds: [
          {
            title: m.title.slice(0, 250),
            description: m.text.slice(0, 2000),
            color: m.ended ? 0x30d158 : m.level === 'crit' ? 0xff453a : 0xff9f0a,
          },
        ],
      });
    else if (ch === 'telegram')
      await post(`${this.telegram}/bot${s.token}/sendMessage`, {
        chat_id: s.chat,
        text: `${m.ended ? '✅' : m.level === 'crit' ? '🚨' : '⚠️'} ${m.title}\n${m.text}`,
      });
    else if (ch === 'webhook')
      await post(s.url, {
        app: 'unraid-monitor',
        server: m.server,
        title: m.title,
        text: m.text,
        level: m.level,
        state: m.ended ? 'ended' : 'started',
        at: new Date().toISOString(),
      });
  }
}
