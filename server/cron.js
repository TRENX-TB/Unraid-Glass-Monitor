// Reads Unraid's schedule (/etc/cron.d/root), gives each line a readable name and works out when it runs next.
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const MACROS = {
  '@hourly': '0 * * * *',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@weekly': '0 0 * * 0',
  '@monthly': '0 0 1 * *',
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
};

function field(s, lo, hi, names, base = 0) {
  const set = new Set();
  for (let part of s.toLowerCase().split(',')) {
    let step = 1;
    const sl = part.split('/');
    if (sl.length === 2) {
      step = Number(sl[1]);
      part = sl[0];
    } else if (sl.length > 2) return null;
    if (!(step >= 1)) return null;
    const val = (x) => {
      const i = names ? names.indexOf(x.slice(0, 3)) : -1;
      return i >= 0 ? i + base : /^\d+$/.test(x) ? Number(x) : NaN;
    };
    let a, b;
    if (part === '*') {
      a = lo;
      b = hi;
    } else if (part.includes('-')) {
      const r = part.split('-');
      a = val(r[0]);
      b = val(r[1]);
    } else {
      a = val(part);
      b = sl.length === 2 ? hi : a;
    }
    if (Number.isNaN(a) || Number.isNaN(b) || a < lo || b > hi + (names === DAYS ? 1 : 0)) return null;
    if (b < a) return null;
    for (let i = a; i <= b; i += step) set.add(names === DAYS ? i % 7 : i);
  }
  return set;
}

export function parseCron(expr) {
  const f = (MACROS[String(expr).trim()] || String(expr)).trim().split(/\s+/);
  if (f.length !== 5) return null;
  const c = {
    expr: f.join(' '),
    min: field(f[0], 0, 59),
    hour: field(f[1], 0, 23),
    dom: field(f[2], 1, 31),
    mon: field(f[3], 1, 12, MONTHS, 1),
    dow: field(f[4], 0, 6, DAYS),
  };
  if (!c.min || !c.hour || !c.dom || !c.mon || !c.dow) return null;
  c.domAny = f[2] === '*';
  c.dowAny = f[4] === '*';
  c.f = f;
  return c;
}

// Unraid's "first Sunday" style schedules run weekly and test the date in the command: [[ $(date +%e -d -7days) -le 7 ]]
export function guards(cmd) {
  const out = [],
    re = /\[\[?\s*\$\(date \+%e(?:\s+-d\s*['"]?([+-]\d+)\s*days?['"]?)?\)\s+-(le|eq)\s+(\d+)\s*\]?\]/g;
  for (let m; (m = re.exec(cmd));) {
    const off = Number(m[1] || 0),
      le = m[2] === 'le',
      n = Number(m[3]);
    out.push((d) => {
      const x = new Date(d);
      x.setDate(x.getDate() + off);
      return le ? x.getDate() <= n : x.getDate() === n;
    });
  }
  return out;
}

export function nextRun(c, from = Date.now(), tests = []) {
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const mins = [...c.min].sort((a, b) => a - b),
    hours = [...c.hour].sort((a, b) => a - b);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  for (let i = 0; i < 366 * 5; i++, day.setDate(day.getDate() + 1)) {
    if (!c.mon.has(day.getMonth() + 1)) continue;
    const okDom = c.dom.has(day.getDate()),
      okDow = c.dow.has(day.getDay());
    if (!(c.domAny && c.dowAny ? true : c.domAny ? okDow : c.dowAny ? okDom : okDom || okDow)) continue;
    if (!tests.every((t) => t(day))) continue;
    for (const h of hours)
      for (const m of mins) {
        const t = new Date(day);
        t.setHours(h, m, 0, 0);
        if (t.getHours() === h && t.getTime() >= d.getTime()) return t.getTime();
      }
  }
  return null;
}

const two = (n) => String(n).padStart(2, '0');
const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export function describe(c, cmd = '') {
  const [mi, h, dom, mon, dow] = c.f,
    at = c.min.size === 1 && c.hour.size === 1 ? ` at ${two([...c.hour][0])}:${two([...c.min][0])}` : '';
  let m;
  if (mon === '*' && dom === '*' && dow === '*') {
    if (h === '*' && (m = mi.match(/^\*\/(\d+)$/))) return m[1] === '1' ? 'Every Minute' : `Every ${m[1]} Minutes`;
    if (mi === '*' && h === '*') return 'Every Minute';
    if (c.min.size === 1 && (h === '*' || h === '*/1')) return `Every Hour at :${two([...c.min][0])}`;
    if (c.min.size === 1 && (m = h.match(/^\*\/(\d+)$/))) return `Every ${m[1]} Hours`;
    if (at) return `Daily${at}`;
    if (c.min.size === 1 && c.hour.size < 5)
      return (
        'Daily at ' +
        [...c.hour]
          .sort((a, b) => a - b)
          .map((x) => `${two(x)}:${two([...c.min][0])}`)
          .join(', ')
      );
  }
  if (at && mon === '*' && dom === '*' && c.dow.size) {
    const g = cmd.match(/date \+%e(?:\s+-d\s*([+-]\d+)days?)?\)\s+-le\s+7/),
      days = [...c.dow].sort(),
      which = g ? { 0: 'First', '-7': 'Second', '-14': 'Third', '-21': 'Fourth', 7: 'Last' }[Number(g[1] || 0)] : null;
    if (which && days.length === 1) return `${which} ${DAY_NAMES[days[0]].slice(0, -1)} of the Month${at}`;
    if (days.join() === '1,2,3,4,5') return `Weekdays${at}`;
    if (days.join() === '0,6') return `Weekends${at}`;
    return days.map((x) => (days.length > 2 ? DAY_NAMES[x].slice(0, 3) : DAY_NAMES[x])).join(', ') + at;
  }
  if (at && dow === '*') {
    if (/\+1day\)\s+-eq\s+1/.test(cmd)) return `Last Day of the Month${at}`;
    const days = [...c.dom].sort((a, b) => a - b),
      months =
        mon === '*' ? 'of the Month' : [...c.mon].map((x) => MONTHS[x - 1].replace(/^./, (q) => q.toUpperCase())).join(', ');
    if (days.length < 4) return `${days.map(ord).join(', ')} ${months}${at}`;
    if (days.length === 31) return `Daily in ${months}${at}`;
  }
  return c.expr;
}

// What a line does, by the scripts Unraid and the common plugins put there. hide: runs all day and isn't worth a row
const KNOWN = [
  [/mdcmd check/, 'Parity Check', 'parity'],
  [/parity_control pause/, 'Pause Parity Check', 'parity'],
  [/parity_control resume/, 'Resume Parity Check', 'parity'],
  [/sbin\/mover|\bmover\b(?!\.)/, 'Mover', 'mover'],
  [/ssd_trim|fstrim/, 'SSD Trim', 'trim'],
  [/btrfs_scrub/, 'Btrfs Scrub', 'scrub'],
  [/btrfs_balance/, 'Btrfs Balance', 'scrub'],
  [/zfs_scrub|zpool scrub/, 'ZFS Scrub', 'scrub'],
  [/dynamix\/scripts\/monitor/, null],
  [/statuscheck/, 'Array Health Report', 'report'],
  [/unraidcheck/, 'Check for Unraid Updates', 'update'],
  [/plugincheck/, 'Check for Plugin Updates', 'update'],
  [/languagecheck/, 'Check for Language Updates', 'update'],
  [/dockerupdate/, 'Check for Docker Updates', 'update'],
  [/updateApplications\.php/, 'Update Plugins', 'update'],
  [/updateDocker\.php/, 'Update Docker Containers', 'update'],
  [/appdata\.backup|ca\.backup2?/, 'Appdata Backup', 'backup'],
  [/flash_backup|flashbackup/i, 'Flash Backup', 'backup'],
];
const title = (s) =>
  s
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());

export function parseCrontab(text) {
  const jobs = [];
  let note = '';
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) {
      continue;
    }
    if (line[0] === '#') {
      note = line.replace(/^#+\s*/, '');
      continue;
    }
    if (/^[A-Z_]+=/.test(line)) continue;
    const m = line.match(/^(@\w+|(?:\S+\s+){4}\S+)\s+(.+)$/);
    if (!m) continue;
    const c = parseCron(m[1]);
    if (!c) continue;
    const cmd = m[2],
      known = KNOWN.find(([re]) => re.test(cmd));
    if (known && !known[1]) {
      note = '';
      continue;
    }
    let name = known && known[1],
      kind = known ? known[2] : 'job';
    const us = cmd.match(/user\.scripts\/startCustom\.php\s+\S*?\/scripts\/(.+?)\/script\b/);
    if (us) {
      name = us[1];
      kind = 'script';
    }
    if (!name) {
      const n = note.match(/^Generated (.+?) (?:schedule|settings)/i),
        base = cmd
          .replace(/\s*(&?>|\d>|\|).*$/, '')
          .trim()
          .split(/\s+/)
          .find((w) => /\//.test(w) && !/\/(ba|z)?sh$|\/php$|\/python\d?$/.test(w));
      name = n
        ? title(n[1])
        : base
          ? title(
              base
                .split('/')
                .pop()
                .replace(/\.(sh|php|py|pl)$/, ''),
            )
          : title(cmd.slice(0, 32));
    }
    note = ''; // a comment names the line right under it, not whatever another plugin added after that
    jobs.push({ name, kind, cron: c.expr, text: describe(c, cmd), cmd, c, tests: guards(cmd) });
  }
  return jobs;
}
