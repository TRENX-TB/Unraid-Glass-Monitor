/* ============================== UNRAID MONITOR ============================== */
Object.assign(ICONS, {
  cpu: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM10 10h4v4h-4zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3',
  ram: 'M3 8h18v8H3zM7.5 8v4M12 8v4M16.5 8v4M6 16v3M18 16v3',
  thermo: 'M10 13.6V5.500a2 2 0 1 1 4 0v8.100a4.300 4.300 0 1 1-4 0zM12 10v7',
  disk: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 15h16M16 18h.01',
  box: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
  vm: 'M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8.500 20h7M12 16v4',
  shield: 'M12 3l7 3v5.500c0 4.400-3 7.700-7 9.500-4-1.800-7-5.100-7-9.500V6zM9 12l2.200 2.200L15.200 10',
  battery: 'M4 8h13a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM21 11v2M6.500 11v2M10 11v2',
  cal: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  net: 'M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500',
  alert: 'M12 4l9 16H3zM12 10v4.500M12 17.300v.01',
  globe:
    'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM3 12h18M12 3c2.500 2.600 3.700 5.600 3.700 9s-1.200 6.400-3.700 9c-2.500-2.600-3.700-5.600-3.700-9s1.200-6.400 3.700-9z',
  power: 'M12 3v9M6.500 6.500a8 8 0 1 0 11 0',
  pausei: { d: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', fill: true },
  terminal: 'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.500l2.500 2.500L8 14.500M13 14.500h3',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  down: 'M12 4v12M7 11.500l5 5 5-5M5 20h14',
  chat: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  fan: 'M12 13.500a1.500 1.500 0 1 0 0-3a1.500 1.500 0 0 0 0 3zM12 10.500C10.500 7.500 11.500 4 14 4s3.500 4.500-.700 7.200M13.300 12.800c3.300-.200 5.900 2.300 4.700 4.500s-5.400 1-5.600-3.900M10.700 12.800c-1.800 2.800-5.400 3.700-6.600 1.600s1.700-5.300 6.500-3.200',
  bellon: {
    d: 'M12 2.500a6.500 6.500 0 0 0-6.500 6.500v5.200L3.700 17a1 1 0 0 0 .8 1.600h15a1 1 0 0 0 .8-1.600l-1.800-2.800V9A6.500 6.500 0 0 0 12 2.500zM9.500 20a2.500 2.500 0 0 0 5 0z',
    fill: true,
  },
  phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2',
  tablet: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM10.500 18h3',
  laptop: 'M6 5h12a1 1 0 0 1 1 1v9H5V6a1 1 0 0 1 1-1zM2.500 18.500h19M5 15l-2.500 3.500M19 15l2.500 3.500',
  moon2: 'M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z',
  script: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14',
  move: 'M4 8h13M13.500 4.500L17 8l-3.500 3.500M20 16H7M10.500 12.500L7 16l3.500 3.500',
  broom: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
});

/* ------------------------------ state ------------------------------ */
const S = {
  ok: false,
  setup: {},
  update: {},
  waiting: [],
  servers: [],
  checks: [],
  alerts: [],
  log: [],
  watch: {},
  rules: {},
  send: {},
  unit: 'C',
};
let scope = load('scope', 'all'),
  open_ = {},
  apSeg = load('ap', 'docker'),
  acSeg = load('ac', 'schedules'),
  apFilter = 'all',
  apSort = load('apsort', 'name');
let noteOpen = false,
  metric = load('metric', 'cpu'),
  range = load('range', '1h'),
  dkRange = load('dkrange', '24h'),
  ctMetric = 'cpu',
  offline = 0,
  needLogin = false;
const srv = (id) => S.servers.find((s) => s.id === id),
  inScope = () => (scope === 'all' ? S.servers : S.servers.filter((s) => s.id === scope)),
  many = () => inScope().length > 1;
const findC = (sid, id) =>
    srv(sid)?.docker.items.find((c) => c.id === id) || srv(sid)?.docker.items.find((c) => c.name === open_.name),
  findV = (sid, id) => srv(sid)?.vms.items.find((v) => v.id === id),
  findD = (sid, n) => srv(sid)?.disks.find((d) => d.name === n);

/* ------------------------------ words and numbers ------------------------------ */
const plural = (n, w, ws) => `${n.toLocaleString('en-GB')} ${n === 1 ? w : ws || w + 's'}`,
  hm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const deg = (c) => (c === null || c === undefined ? '–' : `${Math.round(S.unit === 'F' ? c * 1.8 + 32 : c)}°`),
  degU = (c) => (c === null || c === undefined ? '–' : `${Math.round(S.unit === 'F' ? c * 1.8 + 32 : c)} °${S.unit}`);
const pct = (v) => (v === null || v === undefined ? '–' : `${v < 10 && v > 0 && v % 1 ? v.toFixed(1) : Math.round(v)} %`);
function size(b, k = 1000) {
  if (b === null || b === undefined) return '–';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (b >= k && i < 5) {
    b /= k;
    i++;
  }
  return `${i < 2 || b >= 100 ? Math.round(b) : b >= 10 ? b.toFixed(b % 1 < 0.05 || i < 3 ? 0 : 1) : b.toFixed(i < 3 ? 1 : 2).replace(/\.?0+$/, '')} ${u[i]}`;
}
const mem = (b) => size(b, 1024),
  ofBoth = (a, b, k = 1000) => {
    const [x, u] = size(a, k).split(' '),
      [y, v] = size(b, k).split(' ');
    return u === v ? `${x}/${y} ${v}` : `${x} ${u}/${y} ${v}`;
  },
  rate = (b) => (b === null || b === undefined ? '–' : b < 1000 ? '0 KB/s' : size(b) + '/s');
function span(ms, long) {
  const m = Math.max(0, Math.round(ms / 60000)),
    d = Math.floor(m / 1440),
    h = Math.floor((m % 1440) / 60);
  if (d > 1) return long && h && d < 10 ? `${plural(d, 'day')} ${h} h` : plural(d, 'day');
  if (m >= 1440) return `1 day${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${m % 60 && (long || h < 10) ? ` ${m % 60} min` : ''}`;
  return m ? `${m} min` : 'less than a minute';
}
const inTime = (t) => {
    const d = t - Date.now(),
      h = Math.round(d / 3600000);
    return d < 60000
      ? 'Now'
      : d < 3600000
        ? 'in ' + span(d)
        : h < 24
          ? `in ${h} h`
          : `in ${plural(Math.max(1, Math.round(d / 86400000)), 'day')}`;
  },
  ago = (t) => {
    if (!t) return '';
    const d = Date.now() - t;
    return d < 60000 ? 'Just now' : d < 86400000 ? span(d) + ' ago' : day(t);
  };
function day(t, time) {
  const d = new Date(t),
    n = new Date(),
    k = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(),
    q = Math.round((k(d) - k(n)) / 86400000);
  const s =
    q === 0
      ? 'Today'
      : q === 1
        ? 'Tomorrow'
        : q === -1
          ? 'Yesterday'
          : Math.abs(q) < 7 && q > 0
            ? d.toLocaleDateString('en-GB', { weekday: 'long' })
            : d.toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}),
              });
  return time ? `${s}, ${hm(t)}` : s;
}
const tone = (s) => `var(--s${(s.tone || 0) % 8})`,
  COLORS = ['#0a84ff', '#5e5ce6', '#ff9f0a', '#ff375f', '#30b0c7', '#30d158', '#bf5af2', '#ff6961'],
  hue = (n) => {
    let h = 7;
    for (const c of n) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return COLORS[h % COLORS.length];
  };
const lv = (v, a, b) => (v === null || v === undefined ? '' : v >= b ? 'bad' : v >= a ? 'warn' : ''),
  heat = (c, hot, max) => (c === null || c === undefined ? '#8e8e93' : c >= max ? '#ff453a' : c >= hot ? '#ff9f0a' : '#30d158');

/* ------------------------------ talking to the server ------------------------------ */
async function call(method, path, body) {
  const r = await fetch(path, {
    method,
    headers: { 'X-UM': '1', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-cache',
  });
  let d = null;
  try {
    d = await r.json();
  } catch (e) {}
  if (r.status === 401) {
    showLogin(true);
  }
  if (!r.ok) throw Object.assign(new Error((d && d.error) || `Error ${r.status}`), { status: r.status, at: d && d.at });
  return d;
}
const post = (path, body) => call('POST', path, body || {});
async function say(p, ok) {
  try {
    const r = await p;
    if (ok) LG.toast(ok, 'ok');
    refresh();
    return r || true;
  } catch (e) {
    if (e.status !== 401) LG.toast(e.message || 'That did not work', 'warn');
    refresh();
    return false;
  }
}

// What the app writes by itself waits until the page is still. LG.whenIdle knows about fingers; a trackpad or wheel isn't one, and a flick
// goes on after the finger has left. A write in the middle of either makes the glass take new pictures, and that is a stutter
let movedAt = -1e4,
  calmT = 0;
const calmQ = new Set(),
  STILL = 700,
  moving = () => STILL - (performance.now() - movedAt);
for (const n of ['scroll', 'wheel', 'touchmove'])
  addEventListener(
    n,
    () => {
      movedAt = performance.now();
    },
    { passive: true, capture: true },
  );
const calm = (fn) => {
    calmQ.add(fn);
    calmWait();
  },
  calmWait = () => {
    clearTimeout(calmT);
    if (!calmQ.size) return;
    const left = moving();
    if (left > 0) calmT = setTimeout(calmWait, left + 20);
    else LG.whenIdle(calmRun);
  };
const calmRun = () => {
  if (moving() > 0) {
    calmWait();
    return;
  }
  const l = [...calmQ];
  calmQ.clear();
  l.forEach((f) => f());
};

let pollT = 0,
  asking = false;
async function refresh() {
  clearTimeout(pollT);
  if (!asking && document.visibilityState !== 'hidden' && !needLogin && !spLive) {
    asking = true;
    try {
      const d = await call('GET', '/api/state');
      Object.assign(S, d);
      S.ok = true;
      offline = 0;
      if (d.setup.needed) {
        if (location.pathname === '/setup') startSetup();
        else location.replace('/setup'); // started again on another device
        return;
      }
      if ((scope !== 'all' && !srv(scope)) || S.servers.length === 1)
        setScope(S.servers.length === 1 ? S.servers[0].id : 'all', true);
      if (S.role === 'client' && !html.classList.contains('is-client')) {
        html.classList.add('is-client');
        if (LG.tab !== 'home') LG.switchTab('home');
      }
      calm(show);
    } catch (e) {
      if (e.status !== 401 && ++offline === 2) calm(header);
    }
    asking = false;
  }
  pollT = setTimeout(refresh, 3000);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refresh();
    loadCharts(true);
  }
});

/* ------------------------------ putting it on the page: only what changed is touched ------------------------------ */
const tplEl = document.createElement('template');
function paint(el, h) {
  if (!el || el._h === h) return;
  el._h = h;
  tplEl.innerHTML = h;
  morphKids(el, tplEl.content);
  fetchIcons(el);
}
const isEl = (n) => n && n.nodeType === 1,
  keyOf = (n) => (isEl(n) ? n.dataset.k || '' : ''),
  alike = (a, b) => a && b && a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);
function morphKids(a, b) {
  const keyed = new Map();
  for (const c of a.children) if (c.dataset.k) keyed.set(c.dataset.k, c);
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = keyOf(n),
      m = k ? keyed.get(k) : alike(cur, n) ? cur : null;
    if (m && alike(m, n)) {
      if (m === cur) cur = cur.nextSibling;
      else a.insertBefore(m, cur);
      morph(m, n);
    } else a.insertBefore(n, cur);
  }
  while (cur) {
    const x = cur.nextSibling;
    cur.remove();
    cur = x;
  }
}
function morph(a, b) {
  if (a.nodeType !== 1) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  for (const { name, value } of b.attributes)
    if (a.getAttribute(name) !== value && !(name === 'class' && a.classList.contains('flash'))) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  morphKids(a, b);
}

/* container pictures: fetched through our own server, made small once and kept on this device */
const pics = {};
let picQ = [],
  picBusy = 0;
function picOf(key) {
  if (!key) return '';
  if (pics[key] === undefined) {
    const v = load('pic.' + key, null);
    pics[key] = v === null ? undefined : v;
  }
  return pics[key] || '';
}
function fetchIcons() {
  for (const s of S.servers)
    for (const c of s.docker.items)
      if (c.icon && picOf(c.icon) === '' && pics[c.icon] === undefined && !picQ.includes(c.icon)) picQ.push(c.icon);
  while (picBusy < 3 && picQ.length) nextPic();
}
async function nextPic() {
  const k = picQ.shift();
  picBusy++;
  pics[k] = '';
  try {
    const r = await fetch('/api/icon/' + k, { headers: { 'X-UM': '1' } });
    if (!r.ok) throw 0;
    const u = URL.createObjectURL(await r.blob()),
      i = new Image();
    await new Promise((ok, no) => {
      i.onload = ok;
      i.onerror = no;
      i.src = u;
    });
    const c = document.createElement('canvas');
    c.width = c.height = 80;
    const w = i.naturalWidth || 80,
      h = i.naturalHeight || 80,
      q = Math.min(80 / w, 80 / h),
      g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(i, (80 - w * q) / 2, (80 - h * q) / 2, w * q, h * q);
    URL.revokeObjectURL(u);
    pics[k] = c.toDataURL('image/png');
    store('pic.' + k, pics[k]);
    clearTimeout(nextPic.t);
    nextPic.t = setTimeout(() => calm(show), 250);
  } catch (e) {}
  picBusy--;
  if (picQ.length) nextPic();
}

/* ------------------------------ pieces ------------------------------ */
const chev = icon('chev', 'chev'),
  tile = (ic, color, cls = '') => `<span class="tile ${cls}" style="--t:${color}">${icon(ic)}</span>`;
const cTile = (c, cls = '') => {
  const p = picOf(c.icon);
  return p
    ? `<span class="tile pic ${cls}"><i data-icon="box" data-h="box"><img src="${p}" alt=""></i></span>`
    : `<span class="tile ${cls}" style="--t:${hue(c.name)}"><i class="ltr" data-icon="box" data-h="box">${esc((c.name.match(/[a-z0-9]/i) || ['?'])[0].toUpperCase())}</i></span>`;
};
const full = () => S.rules.spaceAt || 95,
  bar = (p, a = full() - 5, b = full()) =>
    `<div class="bar ${lv(p, a, b)}"><div style="width:${clamp(p || 0, 0, 100)}%"></div></div>`;
const row = ({
  k = '',
  lead,
  title,
  sub = '',
  value = '',
  small = '',
  open = '',
  to = '',
  data = '',
  more = '',
  wrap = '',
  extra = '',
  kw = '',
  chevron,
}) =>
  `<${open || to ? 'button' : 'div'} class="row${open || to ? '' : ' static'}" ${k ? `data-k="${esc(k)}"` : ''} ${open ? `data-open="${open}"` : ''}${to ? `data-goto="${to}"` : ''} ${data} ${kw ? `data-kw="${esc(kw)}"` : ''}><span class="row-lead grow">${lead}<span class="row-text"><span class="row-label ${wrap ? 'wrap' : 'truncate'}">${title}</span>${sub ? `<span class="row-sub ${wrap ? 'wrap' : 'truncate'}">${sub}</span>` : ''}${extra}</span></span>${value !== '' || more || open || to ? `<span class="row-trail">${value !== '' ? `<span class="row-value tnum ${small}">${value}</span>` : ''}${more}${(open || to) && chevron !== false ? chev : ''}</span>` : ''}</${open || to ? 'button' : 'div'}>`;
const list = (rows) => `<div class="card overflow-hidden iconed">${rows.join('')}</div>`,
  plain_ = (rows) => `<div class="card overflow-hidden">${rows.join('')}</div>`,
  kv = (a, b) =>
    b === '' || b === null || b === undefined
      ? ''
      : `<div class="row static" data-k="${esc(a)}"><span class="row-label">${a}</span><span class="row-value tnum truncate">${b}</span></div>`;
const sec = (title, body, btn = '', foot = '', k = title) =>
  `<div data-k="${esc(k)}">${title ? `<div class="section-label"><span>${title}</span>${btn}</div>` : ''}${body}${foot ? `<div class="section-foot">${foot}</div>` : ''}</div>`;
const empty = (ic, t) => `<div class="card empty">${icon(ic)}<div>${t}</div></div>`;
const cols = (blocks, solo) =>
  blocks.length > 1 && !solo
    ? `<div class="split-cols stack-lg">${blocks.join('')}</div>`
    : `<div class="narrow stack-lg">${blocks.join('')}</div>`;
function ring(label, v, text, level, more = '') {
  const r = 29,
    a = clamp(v || 0, 0, 1) * 2 * Math.PI,
    x = 32 + r * Math.sin(a),
    y = 32 - r * Math.cos(a),
    d = v >= 0.999 ? `M32 3A29 29 0 1 1 31.990 3` : `M32 3A29 29 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
  return `<div class="ring ${level}"><div class="ring-box"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="tr" cx="32" cy="32" r="29"/>${v > 0.004 ? `<path class="vl" d="${d}"/>` : ''}</svg><span class="ring-v">${text}</span></div><span class="ring-l">${label}</span>${more ? `<span class="ring-m tnum">${more}</span>` : ''}</div>`;
}

const alertsFor = (id) => S.alerts.filter((a) => !a.muted && (id === 'all' || !a.server || a.server === id)),
  worst = (id) => {
    const l = alertsFor(id),
      s = id === 'all' ? S.servers : [srv(id)].filter(Boolean);
    if (s.length && s.every((x) => !x.online)) return s.some((x) => x.reach === 'connecting') ? 'wait' : 'off';
    return l.some((a) => a.level === 'crit') ? 'crit' : l.length ? 'warn' : 'ok';
  };
// how a server is doing, as the colour of its dot. Orange blinks: connecting, or something that needs a look
const DOT = { ok: '', warn: 'off', crit: 'red', wait: 'off', off: 'red' },
  WORD = { online: 'Online', connecting: 'Connecting…', offline: 'Offline' };
const cpuLimit = () => Math.min(S.rules.cpuTemp || 85, 105);
const cDot = (c) =>
  c.health === 'unhealthy' || c.state === 'restarting'
    ? 'off'
    : c.state === 'running'
      ? ''
      : c.state === 'paused'
        ? 'blue'
        : c.exit && ![0, 137, 143].includes(c.exit)
          ? 'red'
          : 'idle';
const cWord = (c) =>
  c.health === 'unhealthy'
    ? 'Unhealthy'
    : c.state === 'restarting'
      ? 'Restarting'
      : c.state === 'running'
        ? c.since
          ? `Up ${span(Date.now() - c.since)}`
          : c.status.replace(/ \(.*\)/, '')
        : c.state === 'paused'
          ? 'Paused'
          : c.state === 'created'
            ? 'Never started'
            : c.exit && ![0, 137, 143].includes(c.exit)
              ? `Crashed, code ${c.exit}`
              : 'Stopped';
const vWord = {
    running: 'Running',
    paused: 'Paused',
    stopping: 'Shutting Down',
    stopped: 'Off',
    crashed: 'Crashed',
    suspended: 'Asleep',
    unknown: 'Unknown',
  },
  vDot = { running: '', paused: 'blue', stopping: 'busy', crashed: 'red' };
const dotted = (d, t) =>
    `<span class="flex items-center gap-1_5"><span class="dot ${d}"></span><span class="truncate">${t}</span></span>`,
  sid = (s, x) => `data-s="${s.id}" data-id="${esc(x)}"`;
const cRow = (s, c, name) =>
  row({
    k: `${s.id}/${c.name}`,
    lead: cTile(c),
    title: esc(c.name),
    sub: dotted(
      cDot(c),
      [name ? esc(s.name) : '', cWord(c), c.cpu !== null && c.cpu !== undefined ? pct(c.cpu) : '', c.mem ? mem(c.mem) : '']
        .filter(Boolean)
        .join(' · '),
    ),
    open: 'container',
    data: sid(s, c.id),
    more: c.update ? icon('down', 'up') : '',
    kw: `${s.name} ${c.image} docker container ${c.project}`,
  });
const vRow = (s, v, name) =>
  row({
    k: `${s.id}/${v.name}`,
    lead: tile('vm', v.state === 'running' ? '#5e5ce6' : '#8e8e93'),
    title: esc(v.name),
    sub: dotted(
      vDot[v.state] ?? 'idle',
      [
        name ? esc(s.name) : '',
        vWord[v.state],
        v.state === 'running' && v.cpu !== null ? pct(v.cpu) : '',
        v.mem ? mem(v.mem) : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ),
    open: 'vm',
    data: sid(s, v.id),
    kw: `${s.name} virtual machine ${v.os}`,
  });
const jIcon = {
  parity: ['shield', '#30d158'],
  mover: ['move', '#0a84ff'],
  trim: ['disk', '#30b0c7'],
  scrub: ['broom', '#bf5af2'],
  report: ['info', '#8e8e93'],
  update: ['down', '#ff9f0a'],
  backup: ['layers', '#5e5ce6'],
  script: ['script', '#ff375f'],
  job: ['clock', '#8e8e93'],
};
const jRow = (s, j, name) =>
  row({
    k: `${s.id}/${j.id}`,
    lead: tile(...(jIcon[j.kind] || jIcon.job)),
    title: esc(j.name),
    sub: [name ? esc(s.name) : '', esc(j.text)].filter(Boolean).join(' · '),
    value: j.running ? '<span class="accent">Running</span>' : j.next ? inTime(j.next) : '',
    small: 'small',
    open: 'job',
    data: sid(s, j.id),
    kw: `${s.name} schedule cron job`,
  });
const aIcon = {
  temps: 'thermo',
  disk: 'disk',
  storage: 'shield',
  container: 'box',
  vm: 'vm',
  check: 'globe',
  services: 'gear',
  notes: 'bell',
};
const aRow = (a, act) =>
  `<div class="row" role="button" tabindex="0" data-k="${esc(a.key)}" data-alert="${esc(a.key)}"><span class="row-lead grow">${tile(aIcon[(a.screen || '').split(':')[0]] || (/offline/.test(a.key) ? 'server' : /ups/.test(a.key) ? 'battery' : /cpu|mem/.test(a.key) ? 'cpu' : 'alert'), a.muted ? '#8e8e93' : a.level === 'crit' ? '#ff453a' : '#ff9f0a')}<span class="row-text"><span class="row-label wrap">${esc(a.title)}</span><span class="row-sub wrap">${[many() && a.name && !a.title.startsWith(a.name) ? esc(a.name) : '', esc(a.text)].filter(Boolean).join(' · ')}${act ? ` · ${ago(a.since)}` : ''}</span></span></span><span class="row-trail">${a.muted ? `<button class="fill-btn chip" data-mute="${esc(a.key)}" data-on="">Show</button>` : `<button class="x-btn" data-mute="${esc(a.key)}" data-on="1" aria-label="Dismiss">${icon('close')}</button>`}</span></div>`;

/* ------------------------------ header, mood ------------------------------ */
function header() {
  const s = scope === 'all' ? null : srv(scope),
    w = offline >= 2 ? 'off' : worst(scope),
    n = S.servers.length;
  setText(
    $i('status-text'),
    offline >= 2 ? 'Not Connected' : !S.ok ? 'Connecting…' : !n ? 'No Servers' : s ? s.name : 'All Servers',
  );
  setClass($i('status-dot'), 'dot ' + (!S.ok || !n ? 'idle' : offline >= 2 ? 'off' : DOT[w]));
  $i('nav-status-pill').classList.toggle('solo', n < 2);
  setHTML(
    $i('srv-sel'),
    `<option value="all">All Servers</option>` +
      S.servers
        .map((x) => `<option value="${x.id}">${esc(x.name)}${x.online ? '' : ` (${WORD[x.reach].toLowerCase()})`}</option>`)
        .join(''),
  );
  if ($i('srv-sel').value !== scope) $i('srv-sel').value = scope;
  const l = alertsFor('all'),
    hb = $i('hdr-alerts');
  setClass(hb, 'hbtn ' + (l.some((a) => a.level === 'crit') ? 'crit' : l.length ? 'warn' : ''));
  setIcon(hb.firstElementChild, l.length ? 'bellon' : 'bell');
  setAttr(hb, 'aria-label', l.length ? plural(l.length, 'alert') : 'No alerts');
  $i('badge-activity').classList.toggle('hidden', !l.length);
}
function setScope(id, quiet) {
  if (id !== 'all' && !srv(id)) id = 'all';
  if (id === scope && !quiet) return;
  scope = id;
  store('scope', id);
  hist = {};
  if (quiet) return;
  LG.haptic();
  show();
  loadCharts(true);
  if (LG.tab === LG.screen) {
    window.scrollTo(0, 0);
    const e = screenEl(LG.screen);
    if (canAnimate())
      e.animate(
        [
          { opacity: 0, transform: 'scale(0.985)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 220, easing: EASE },
      );
  }
}

/* ------------------------------ Overview ------------------------------ */
function srvCard(s, solo) {
  const c = s.cpu || {},
    m = s.mem || {},
    a = s.array,
    up = s.sys.boot ? `Up ${span(Date.now() - s.sys.boot)}` : '',
    w = worst(s.id),
    tag = solo ? 'div' : 'button';
  const head = `<span class="srv-head"><span class="row-lead">${tile('server', solo ? 'rgb(var(--accent))' : tone(s))}<span class="row-text"><span class="row-label truncate">${esc(s.name)}</span><span class="row-sub truncate">${s.online ? [s.sys.os ? `Unraid ${esc(s.sys.os)}` : '', up].filter(Boolean).join(' · ') : WORD[s.reach]}</span></span></span><span class="row-trail"><span class="dot ${DOT[w]}"></span>${solo ? '' : chev}</span></span>`;
  if (!s.online)
    return `<${tag} class="card srv-card" data-k="${s.id}" ${solo ? '' : `data-scope="${s.id}"`}>${head}<span class="srv-foot"><span class="wrap">${esc(s.error || (s.reach === 'connecting' ? 'Waiting for its first answer' : 'It isn’t answering'))}</span></span></${tag}>`;
  const lim = cpuLimit(),
    t = c.temp,
    hot = s.disks.reduce((x, d) => (d.temp !== null && d.temp > x ? d.temp : x), 0),
    par = a && a.parity;
  return `<${tag} class="card srv-card" data-k="${s.id}" ${solo ? '' : `data-scope="${s.id}"`} data-search="${esc(s.name)}" data-kw="server cpu memory">${head}
    <span class="rings">${ring('CPU', (c.pct || 0) / 100, c.pct === null || c.pct === undefined ? '–' : Math.round(c.pct) + '%', lv(c.pct, 90, 97), s.sys.threads ? `${s.sys.threads} threads` : '')}${ring('Memory', (m.pct || 0) / 100, m.pct === undefined ? '–' : Math.round(m.pct) + '%', lv(m.pct, 88, 95), m.total ? ofBoth(m.used, m.total, 1024) : '')}${t !== null && t !== undefined ? ring('CPU Temp', (t - 20) / 80, deg(t), lv(t, lim - 8, lim), `limit ${deg(lim)}`) : ring('Disks', hot ? (hot - 15) / 50 : 0, hot ? deg(hot) : '–', lv(hot, 46, 55), 'hottest')}${ring('Storage', a && a.pct ? a.pct / 100 : 0, a && a.pct !== null ? Math.round(a.pct) + '%' : '–', lv(a && a.pct, full() - 5, full()), a && a.total && a.pct !== null ? ofBoth(a.used, a.total) : '')}</span>
    <span class="srv-foot"><span>↓ ${rate(s.net.rx)}  ↑ ${rate(s.net.tx)}</span><span>${par && par.running ? `${esc(par.what)} ${pct(par.pct)}` : s.docker.on ? `${s.docker.items.filter((x) => x.state === 'running').length} of ${plural(s.docker.items.length, 'container')}` : ''}</span></span></${tag}>`;
}
const gone = (k, x) => $(`[data-card="${k}"]`).classList.toggle('is-empty', !!x);
function overview() {
  if (S.role === 'client') return clientPage();
  const L = inScope(),
    on = L.filter((s) => s.online),
    M = many(),
    one = scope !== 'all' && L[0],
    has = S.servers.length > 0;
  $i('ov-demo').classList.toggle('hidden', !S.demo);
  $i('ov-first').classList.toggle('hidden', !S.ok || has);
  $i('home-grid').classList.toggle('hidden', S.ok && !has);
  $i('home-edit').classList.toggle('hidden', S.ok && !has);
  const t = one ? one.name : 'Overview';
  setText($i('ov-title'), t);
  if (screenEl('home').dataset.title !== t) {
    screenEl('home').dataset.title = t;
    if (LG.screen === 'home') setTextId('header-title', t);
  }
  if (!S.ok || !has) return;
  setText($i('ov-servers-t'), one ? 'Right Now' : 'Servers');
  $i('ov-all').classList.toggle('hidden', !one || S.servers.length < 2);
  paint($i('ov-servers'), L.map((s) => srvCard(s, !!one)).join(''));
  const al = alertsFor(scope);
  paint(
    $i('ov-attention'),
    al.length
      ? al
          .slice(0, 5)
          .map((a) => aRow(a))
          .join('')
      : row({ lead: tile('check', '#30d158'), title: 'All Good', sub: 'Nothing needs you at the moment' }),
  );
  // the warmest things first: every processor, then whatever is closest to its limit
  const T = [];
  for (const s of on) {
    if (s.cpu.temp !== null && s.cpu.temp !== undefined)
      T.push([s, 'Processor', s.cpu.temp, cpuLimit() - 8, cpuLimit(), 'cpu', 'temps', '']);
    for (const g of s.gpu) if (g.temp !== null) T.push([s, 'Graphics Card', g.temp, 80, 88, 'vm', 'temps', '']);
    for (const d of s.disks) if (d.temp !== null) T.push([s, d.label, d.temp, d.hot, d.max, 'disk', 'disk', d.name]);
  }
  T.sort((a, b) => b[2] - b[4] - (a[2] - a[4]));
  gone('temps', !T.length);
  paint(
    $i('ov-temps'),
    T.slice(0, 5)
      .map(([s, n, c, hot, max, ic, op, id]) =>
        row({
          k: `${s.id}/${n}`,
          lead: tile(ic, heat(c, hot, max)),
          title: esc(n),
          sub: M ? esc(s.name) : c >= hot ? 'Above its limit' : `Limit ${degU(op === 'temps' ? max : hot)}`,
          value: degU(c),
          open: op,
          data: sid(s, id),
        }),
      )
      .join(''),
  );
  const fr = (s, f, k) =>
    row({
      k: `${s.id}/${k}`,
      lead: tile('fan', '#30b0c7'),
      title: esc(f.name),
      sub: [M ? esc(s.name) : '', f.pct !== null && f.pct !== undefined && f.rpm !== null ? `Set to ${f.pct} %` : '']
        .filter(Boolean)
        .join(' · '),
      value: f.rpm === null ? `${Math.round(f.pct)} %` : f.rpm ? `${f.rpm.toLocaleString('en-GB')} rpm` : 'Stopped',
      open: 'temps',
      data: sid(s, ''),
      chevron: false,
      kw: 'fan speed rpm',
    });
  const fans = on.map((s) => [
      s,
      [
        ...s.fans.map((f) => fr(s, f, f.id)),
        ...s.gpu
          .filter((g) => g.fan !== null && g.fan !== undefined)
          .map((g) => fr(s, { name: g.name, rpm: null, pct: g.fan }, g.id)),
      ],
    ]),
    noFan = fans.filter(([s, l]) => !l.length && s.type !== 'api');
  gone('fans', !fans.some(([, l]) => l.length) && !noFan.length);
  paint(
    $i('ov-fans'),
    fans.flatMap(([, l]) => l.slice(0, M ? 3 : 6)).join('') +
      (noFan.length && !(M && fans.some(([, l]) => l.length))
        ? noFan
            .slice(0, 1)
            .map(([s]) =>
              row({
                k: `${s.id}/none`,
                lead: tile('fan', '#8e8e93'),
                title: 'No Fan Readings',
                sub: `${M ? `${esc(s.name)}: ` : ''}Unraid hasn’t loaded the driver for the board’s sensors. The plugin Dynamix System Temperature finds it: Settings, System Temp, Detect, Load Drivers.`,
                wrap: true,
              }),
            )
            .join('')
        : ''),
  );
  const sp = S.speed;
  gone('speed', !spServers().length);
  paint(
    $i('ov-speed'),
    row({
      k: 'sp',
      lead: tile('gauge', '#5e5ce6'),
      title: sp ? esc(sp.who || sp.kind) : 'Test This Device',
      sub: sp ? `${esc(sp.name)} · ${ago(sp.at)}` : 'How fast it reaches the server',
      wrap: !sp,
      value: sp ? `↓ ${speedText(sp.down)}<br>↑ ${speedText(sp.up)}` : '',
      small: 'small',
      open: 'speed',
      kw: 'speed test bufferbloat ping network benchmark download upload',
    }),
  );
  const dk = on.filter((s) => s.docker.on),
    all = dk.flatMap((s) => s.docker.items.map((c) => [s, c])),
    run = all.filter(([, c]) => c.state === 'running'),
    ups_ = all.filter(([, c]) => c.update),
    busy = run
      .filter(([, c]) => c.cpu !== null && c.cpu !== undefined)
      .sort((a, b) => b[1].cpu - a[1].cpu)
      .slice(0, 3);
  gone('docker', !dk.length);
  paint(
    $i('ov-docker'),
    [
      `<button class="row" data-k="run" data-go="docker" data-filter="running"><span class="row-lead">${tile('play', '#30d158')}<span class="row-label">Running</span></span><span class="row-trail"><span class="row-value tnum">${run.length} of ${all.length}</span>${chev}</span></button>`,
      ups_.length
        ? `<button class="row" data-k="upd" data-go="docker" data-filter="updates"><span class="row-lead">${tile('down', '#ff9f0a')}<span class="row-label">Updates Available</span></span><span class="row-trail"><span class="row-value tnum">${ups_.length}</span>${chev}</span></button>`
        : '',
      ...busy.map(([s, c]) => cRow(s, c, M)),
    ].join(''),
  );
  const vm = on.flatMap((s) => (s.vms.on ? s.vms.items.map((v) => [s, v]) : []));
  gone('vms', !vm.length);
  paint(
    $i('ov-vms'),
    vm
      .sort((a, b) => (b[1].state === 'running') - (a[1].state === 'running'))
      .slice(0, 5)
      .map(([s, v]) => vRow(s, v, M))
      .join(''),
  );
  const st = [];
  for (const s of on)
    if (s.array) {
      const a = s.array,
        p = a.parity;
      st.push(
        useRow(
          `${s.id}/array`,
          tile('server', '#0a84ff'),
          M ? `${esc(s.name)} Array` : 'Array',
          a.state === 'started' ? a.used : null,
          a.total,
          a.pct,
          a.state === 'started' ? '' : esc(a.label),
          'data-goto="storage"',
        ),
      );
      for (const d of s.disks.filter((x) => x.kind === 'pool' && x.total))
        st.push(
          useRow(
            `${s.id}/${d.name}`,
            tile('disk', '#5e5ce6'),
            M ? `${esc(s.name)} ${esc(d.label)}` : esc(d.label),
            d.used,
            d.total,
            d.pct,
            '',
            `data-open="disk" ${sid(s, d.name)}`,
          ),
        );
      if (p.has) st.push(parRow(s, M, true));
    }
  gone('storage', !st.length);
  paint($i('ov-storage'), st.join(''));
  const jb = on
    .flatMap((s) => s.jobs.filter((j) => j.next || j.running).map((j) => [s, j]))
    .sort((a, b) => b[1].running - a[1].running || a[1].next - b[1].next);
  gone('next', !jb.length);
  paint(
    $i('ov-next'),
    jb
      .slice(0, 4)
      .map(([s, j]) => jRow(s, j, M))
      .join(''),
  );
  const up = on.flatMap((s) => s.ups.map((u) => [s, u]));
  gone('ups', !up.length);
  paint(
    $i('ov-ups'),
    up
      .map(
        ([s, u]) =>
          `<div class="row block" data-k="${esc(`${s.id}/${u.id}`)}" data-kw="power battery"><span class="usage-head"><span class="row-lead">${tile('battery', u.state === 'ok' ? '#30d158' : '#ff453a')}<span class="row-text"><span class="row-label truncate">${esc(M ? s.name : u.name)}</span><span class="row-sub truncate">${[esc(u.status), u.runtime ? span(u.runtime * 1000) + ' left' : '', u.watts !== null ? `${u.watts} W` : '', u.load !== null ? `${Math.round(u.load)} % load` : ''].filter(Boolean).join(' · ')}</span></span></span><span class="row-value tnum">${u.charge === null ? '–' : Math.round(u.charge) + ' %'}</span></span></div>`,
      )
      .join(''),
  );
  gone('system', !on.length);
  $i('ov-system-all').classList.toggle('hidden', !one || !on.length);
  if (one) $i('ov-system-all').dataset.s = one.id;
  paint(
    $i('ov-system'),
    one
      ? sysRows(on[0])
      : on
          .map((s) =>
            row({
              k: s.id,
              open: 'system',
              data: sid(s, ''),
              kw: 'system information hardware profile devices drivers processes',
              lead: tile('server', tone(s)),
              title: esc(s.name),
              sub: [s.sys.os ? `Unraid ${esc(s.sys.os)}` : '', esc(s.sys.cpu || s.sys.model)].filter(Boolean).join(' · '),
              value: s.sys.boot ? span(Date.now() - s.sys.boot) : '',
              small: 'small',
            }),
          )
          .join(''),
  );
  lineUp();
}
function sysRows(s) {
  if (!s) return '';
  const y = s.sys,
    r = (k, ic, c, v, kw) => (v ? row({ k, lead: tile(ic, c), title: k, value: v, small: 'small', kw }) : '');
  return [
    r('Unraid', 'info', '#ff9f0a', y.os ? `${esc(y.os)}${y.reg ? ` ${esc(y.reg)}` : ''}` : ''),
    r('Processor', 'cpu', '#0a84ff', esc(y.cpu)),
    r('Cores', 'grid', '#5e5ce6', y.cores ? `${y.cores} cores, ${y.threads} threads` : ''),
    r('Load', 'activity', '#bf5af2', s.cpu.load && s.cpu.load.length ? s.cpu.load.map((x) => x.toFixed(2)).join('  ') : ''),
    r('Memory', 'ram', '#30b0c7', s.mem.total ? `${mem(s.mem.used)} of ${mem(s.mem.total)}` : ''),
    ...s.gpu.map((g) =>
      row({
        k: g.id,
        lead: tile('vm', '#30d158'),
        title: esc(g.name),
        sub: [g.memTotal ? `${mem(g.memUsed)} of ${mem(g.memTotal)}` : '', g.watts ? `${Math.round(g.watts)} W` : '']
          .filter(Boolean)
          .join(' · '),
        value: g.pct !== null ? pct(g.pct) : '',
        small: 'small',
        kw: 'graphics gpu',
      }),
    ),
    r('Address', 'wifi', '#8e8e93', esc(y.ip)),
    r('Running For', 'clock', '#8e8e93', y.boot ? span(Date.now() - y.boot, true) : ''),
    row({
      k: 'sysinfo',
      lead: tile('info', '#0a84ff'),
      title: 'System Information',
      open: 'system',
      data: sid(s, ''),
      kw: 'hardware profile system devices drivers processes bios motherboard memory sticks plugins',
    }),
  ].join('');
}
const useRow = (k, lead, name, used, total, p, note, data = '') =>
  `<${data ? 'button' : 'div'} class="row${data ? '' : ' static'}" data-k="${esc(k)}" ${data}><span class="row-lead grow">${lead}<span class="row-text"><span class="usage-head"><span class="row-label truncate">${name}</span><span class="row-value small tnum">${note || `${size(used)} of ${size(total)}`}</span></span>${p !== null && !note ? bar(p) : ''}</span></span>${data ? chev : ''}</${data ? 'button' : 'div'}>`;
function parRow(s, name, to) {
  const x = to ? 'button' : 'div',
    cls = to ? 'row' : 'row static',
    at = to ? ' data-goto="storage"' : '';
  const p = s.array.parity,
    l = p.history[0],
    n = name ? `${esc(s.name)} Parity` : 'Parity';
  if (p.running)
    return `<${x} class="${cls}" data-k="${s.id}/parity"${at}><span class="row-lead grow">${tile('shield', '#0a84ff')}<span class="row-text"><span class="usage-head"><span class="row-label truncate">${name ? `${esc(s.name)} ` : ''}${esc(p.what)}</span><span class="row-value small tnum">${pct(p.pct)}</span></span>${bar(p.pct, 101, 102)}<span class="row-sub truncate mt-1">${p.paused ? 'Paused' : [p.eta ? `${span(p.eta * 1000)} left` : '', p.speed ? rate(p.speed) : ''].filter(Boolean).join(' · ')}${p.errors ? ` · ${plural(p.errors, 'error')}` : ''}</span></span></span>${to ? chev : ''}</${x}>`;
  return row({
    k: `${s.id}/parity`,
    lead: tile('shield', p.valid ? '#30d158' : '#ff453a'),
    title: n,
    sub: l
      ? `Checked ${day(l.at)}${l.code ? ', stopped early' : l.errors ? `, ${plural(l.errors, 'error')}` : ', no errors'}`
      : 'Never checked',
    value: p.valid ? 'Valid' : 'Not Valid',
    small: 'small',
    to: to ? 'storage' : '',
  });
}

/* ------------------------------ Apps ------------------------------ */
function apps() {
  const L = inScope(),
    M = many(),
    dk = L.filter((s) => s.docker.on || s.docker.items.length),
    all = dk.flatMap((s) => s.docker.items),
    n = {
      all: all.length,
      running: all.filter((c) => c.state === 'running').length,
      stopped: all.filter((c) => c.state !== 'running').length,
      updates: all.filter((c) => c.update).length,
    };
  $$('.panel', screenEl('apps')).forEach((p) => p.classList.toggle('off', p.id !== 'ap-' + apSeg));
  paint(
    $i('ap-filter'),
    [
      ['all', 'All'],
      ['running', 'Running'],
      ['stopped', 'Stopped'],
      ['updates', 'Updates'],
    ]
      .map(
        ([k, t]) =>
          `<button class="chip fill-btn ${apFilter === k ? 'is-active' : ''}" data-k="${k}" data-ap-filter="${k}">${t} ${n[k]}</button>`,
      )
      .join(''),
  );
  const sortBtn = `<label class="sort-t">${{ name: 'By Name', cpu: 'By CPU', mem: 'By Memory' }[apSort]}${icon('updown')}<select class="native-select" aria-label="Sort by" data-ap-sort>${[
    ['name', 'Name'],
    ['cpu', 'CPU'],
    ['mem', 'Memory'],
  ]
    .map(([k, t]) => `<option value="${k}"${apSort === k ? ' selected' : ''}>Sort by ${t}</option>`)
    .join('')}</select></label>`;
  const f = (c) =>
      apFilter === 'all' ||
      (apFilter === 'running' ? c.state === 'running' : apFilter === 'stopped' ? c.state !== 'running' : c.update),
    by = apSort === 'name' ? () => 0 : (a, b) => (b[apSort] || 0) - (a[apSort] || 0);
  paint(
    $i('ap-docker-list'),
    !L.length
      ? ''
      : !dk.length
        ? `<div class="narrow">${empty('box', L.map((s) => s.docker.error).find(Boolean) ? esc(L.map((s) => s.docker.error).find(Boolean)) : 'Docker isn’t running')}</div>`
        : cols(
            dk.map((s) => {
              const it = s.docker.items.filter(f).sort(by),
                r = s.docker.items.filter((c) => c.state === 'running').length;
              return sec(
                M ? esc(s.name) : 'Containers',
                it.length
                  ? list(it.map((c) => cRow(s, c)))
                  : `<div class="card empty">${{ updates: 'Everything is up to date', stopped: 'Nothing is stopped' }[apFilter] || 'No containers'}</div>`,
                apFilter === 'updates' ? `<button data-updates="${s.id}">Check Now</button>` : sortBtn,
                `${r} of ${s.docker.items.length} running${s.docker.checkedAt ? `. Updates checked ${ago(s.docker.checkedAt).toLowerCase()}` : ''}.`,
                s.id,
              );
            }),
          ),
  );
  const vm = L.filter((s) => s.vms.on);
  paint(
    $i('ap-vms-list'),
    !vm.length
      ? `<div class="narrow">${empty('vm', 'The VM Manager isn’t running')}</div>`
      : cols(
          vm.map((s) =>
            sec(
              M ? esc(s.name) : 'Virtual Machines',
              s.vms.items.length ? list(s.vms.items.map((v) => vRow(s, v))) : '<div class="card empty">No virtual machines</div>',
              '',
              '',
              s.id,
            ),
          ),
        ),
  );
  paint(
    $i('ap-checks'),
    S.checks.length
      ? S.checks
          .map((c) =>
            row({
              k: c.id,
              lead: tile('globe', c.ok === false ? '#ff453a' : c.ok ? '#30d158' : '#8e8e93'),
              title: esc(c.name),
              sub: c.ok === false ? esc(c.why || 'No answer') : esc(c.target.replace(/^https?:\/\//, '').replace(/\/$/, '')),
              value: c.ok === false ? '<span class="bad-t">Down</span>' : c.ms ? `${c.ms} ms` : '–',
              small: 'small',
              open: 'check',
              data: `data-id="${c.id}"`,
              kw: 'uptime ping website',
            }),
          )
          .join('')
      : '<div class="empty">No checks yet</div>',
  );
  paint(
    $i('ap-services-list'),
    L.filter((s) => s.online)
      .map((s) =>
        sec(
          M ? esc(s.name) : 'Unraid Services',
          s.services.length
            ? plain_(
                [...s.services]
                  .sort((a, b) => (b.want && !b.on) - (a.want && !a.on) || b.on - a.on)
                  .map((x) => {
                    const st = x.on ? ['', 'Running'] : x.want ? ['red', 'Stopped'] : ['idle', 'Off'];
                    return `<div class="row static" data-k="${esc(x.id)}" data-kw="service"><span class="row-text grow"><span class="row-label truncate">${esc(x.name)}</span><span class="row-sub truncate">${esc(x.desc)}</span></span><span class="row-value small flex items-center gap-2">${st[1]}<span class="dot ${st[0]}"></span></span></div>`;
                  }),
              )
            : `<div class="card empty">${s.type === 'api' ? 'Unraid’s API doesn’t say which services run' : 'The host’s /proc isn’t mounted in the container'}</div>`,
          '',
          '',
          s.id,
        ),
      )
      .join(''),
  );
}

/* ------------------------------ Storage ------------------------------ */
const dSub = (d) =>
  d.asleep
    ? 'Asleep'
    : !d.ok
      ? esc(d.state)
      : d.total
        ? `${size(d.free)} free of ${size(d.total)}`
        : [size(d.size), esc(d.model)].filter(Boolean).join(' · ');
const dRow = (s, d) =>
  row({
    k: `${s.id}/${d.name}`,
    lead: tile(
      d.kind === 'boot' ? 'key' : d.kind === 'parity' ? 'shield' : 'disk',
      !d.ok || d.errors ? '#ff453a' : d.asleep || d.temp === null ? '#8e8e93' : heat(d.temp, d.hot, d.max),
    ),
    title: esc(d.label),
    sub: dSub(d),
    extra: d.total ? bar(d.pct) : '',
    value: d.asleep
      ? icon('moon2', 'chev')
      : d.temp === null
        ? ''
        : `<span class="${d.temp >= d.max ? 'bad-t' : d.temp >= d.hot ? 'warn-t' : ''}">${degU(d.temp)}</span>`,
    open: 'disk',
    data: sid(s, d.name),
    kw: `${s.name} ${d.model} ${d.serial} ${d.dev} drive temperature`,
  });
function storage() {
  const L = inScope().filter((s) => s.online && (s.array || s.disks.length)),
    M = many();
  if (!L.length) {
    paint(
      $i('st-list'),
      `<div class="narrow">${empty('disk', S.servers.length ? 'Nothing to show while the server is offline' : 'Add a server first')}</div>`,
    );
    return;
  }
  const blocks = L.flatMap((s) => {
    const pre = M ? esc(s.name) + ' ' : '',
      a = s.array,
      by = (k) => s.disks.filter((d) => d.kind === k),
      arr = by('data'),
      par = by('parity'),
      pools = [...new Set(by('pool').map((d) => d.pool))],
      H = a ? a.parity.history : [];
    const A = a
      ? sec(
          M ? esc(s.name) : 'Array',
          `<div class="card pad"><div class="usage-head"><span class="card-cap">${a.state === 'started' ? 'Used' : 'Array'}</span><span class="row-value small tnum">${a.state === 'started' ? pct(a.pct) : esc(a.label)}</span></div><span class="big-name tnum">${a.state === 'started' ? `${size(a.used)} of ${size(a.total)}` : esc(a.note || 'Stopped')}</span><div class="mt-2">${bar(a.pct)}</div></div><div class="card overflow-hidden iconed mt-3">${a.parity.has ? parRow(s) : row({ lead: tile('shield', '#8e8e93'), title: 'Parity', value: 'None', small: 'small' })}${a.mover ? row({ lead: tile('move', '#0a84ff'), title: 'Mover', value: 'Running', small: 'small' }) : ''}${s.io && s.io.r !== undefined ? row({ lead: tile('net', '#30b0c7'), title: 'Reading and Writing', sub: `${rate(s.io.r)} read · ${rate(s.io.w)} written` }) : ''}</div>`,
          '',
          '',
          s.id + 'a',
        )
      : '';
    const D =
        arr.length || par.length
          ? sec(`${pre || 'Array '}Disks`, list([...par, ...arr].map((d) => dRow(s, d))), '', '', s.id + 'd')
          : '',
      P = pools
        .map((p) =>
          sec(
            `${pre}${esc(p.replace(/^./, (c) => c.toUpperCase()))} Pool`,
            list(
              by('pool')
                .filter((d) => d.pool === p)
                .map((d) => dRow(s, d)),
            ),
            '',
            '',
            s.id + 'p' + p,
          ),
        )
        .join(''),
      U =
        by('unassigned').length || by('boot').length
          ? sec(`${pre}Other Devices`, list([...by('unassigned'), ...by('boot')].map((d) => dRow(s, d))), '', '', s.id + 'u')
          : '';
    const C = H.length
      ? sec(
          `${pre}Parity Checks`,
          plain_(
            H.slice(0, 5).map(
              (h) =>
                `<div class="row static" data-k="${h.at}"><span class="row-text grow"><span class="row-label truncate">${day(h.at)}</span><span class="row-sub truncate">${[h.what === 'Parity Check' ? '' : esc(h.what), h.secs ? span(h.secs * 1000) : '', h.speed ? rate(h.speed) : ''].filter(Boolean).join(' · ')}</span></span><span class="row-value small">${h.code ? 'Stopped' : h.errors ? `<span class="bad-t">${plural(h.errors, 'error')}</span>` : '<span class="ok-t">No errors</span>'}</span></div>`,
            ),
          ),
          '',
          '',
          s.id + 'c',
        )
      : '';
    const SH = s.shares.length
      ? sec(
          `${pre}Shares`,
          plain_(
            s.shares.map(
              (x) =>
                `<div class="row static" data-k="${esc(x.name)}" data-kw="share folder ${esc(x.comment)}"><span class="row-text grow"><span class="row-label truncate">${esc(x.name)}</span><span class="row-sub truncate">${[esc(x.where), esc(x.comment)].filter(Boolean).join(' · ')}</span></span><span class="row-value small tnum">${x.used ? `${size(x.used)} used` : `${size(x.free)} free`}</span></div>`,
            ),
          ),
          '',
          '',
          s.id + 's',
        )
      : '';
    return M
      ? [`<div class="stack-lg" data-k="${s.id}">${A}${D}${P}${U}${C}${SH}</div>`]
      : [
          `<div class="stack-lg" data-k="${s.id}1">${A}${P}${C}${SH}</div>`,
          `<div class="stack-lg" data-k="${s.id}2">${D}${U}</div>`,
        ];
  });
  paint($i('st-list'), `<div class="split-cols stack-lg">${blocks.join('')}</div>`);
}

/* ------------------------------ Activity ------------------------------ */
function activity() {
  const L = inScope(),
    M = many();
  $$('.panel', screenEl('activity')).forEach((p) => p.classList.toggle('off', p.id !== 'ac-' + acSeg));
  const J = L.filter((s) => s.online).flatMap((s) => s.jobs.map((j) => [s, j])),
    g = new Map(),
    put = (k, x) => g.set(k, [...(g.get(k) || []), x]);
  J.filter(([, j]) => j.running).forEach((x) => put('Running Now', x));
  J.filter(([, j]) => j.next && !j.running)
    .sort((a, b) => a[1].next - b[1].next)
    .forEach((x) => {
      const d = day(x[1].next),
        q = x[1].next - Date.now();
      put(q > 7 * 86400000 ? 'Later' : d, x);
    });
  J.filter(([, j]) => !j.next && !j.running).forEach((x) => put('With the Array', x));
  paint(
    $i('ac-schedules'),
    g.size
      ? [...g]
          .map(([k, v]) =>
            sec(
              k,
              list(
                v.map(([s, j]) => {
                  const r = jRow(s, j, M);
                  return r;
                }),
              ),
            ),
          )
          .join('')
      : empty('cal', L.length ? 'No schedules found' : 'Add a server first'),
  );
  const A = S.alerts.filter((a) => scope === 'all' || !a.server || a.server === scope),
    E = S.log.filter((a) => scope === 'all' || !a.server || a.server === scope).slice(0, 40);
  paint(
    $i('ac-alerts'),
    (A.some((a) => !a.muted)
      ? sec(
          'Now',
          list(A.filter((a) => !a.muted).map((a) => aRow(a, true))),
          '<button data-dismiss-all="alerts">Dismiss All</button>',
        )
      : empty('check', A.length ? 'Nothing else to see' : 'All good')) +
      (A.some((a) => a.muted)
        ? sec(
            'Dismissed',
            list(A.filter((a) => a.muted).map((a) => aRow(a, true))),
            '',
            'Still going on, but out of sight and quiet until it’s over.',
          )
        : '') +
      (E.length
        ? sec(
            'Earlier',
            list(
              E.map(
                (a) =>
                  `<div class="row static " data-k="${esc(a.key)}${a.since}"><span class="row-lead grow">${tile('check', '#8e8e93')}<span class="row-text"><span class="row-label wrap">${esc(a.title)}</span><span class="row-sub wrap">${[M && a.name && !a.title.startsWith(a.name) ? esc(a.name) : '', day(a.since, true), `lasted ${span(a.until - a.since)}`].filter(Boolean).join(' · ')}</span></span></span></div>`,
              ),
            ),
            '<button id="log-clear">Clear</button>',
          )
        : ''),
  );
  const N = L.flatMap((s) => s.notes.map((n) => [s, n])).sort((a, b) => b[1].at - a[1].at),
    V = N.filter(([, n]) => !n.hidden).slice(0, 60),
    X = N.filter(([, n]) => n.hidden).slice(0, 60);
  const nRow = ([s, n]) =>
    `<div class="row static " data-k="${s.id}/${esc(n.id)}"><span class="row-lead grow">${tile(n.level === 'info' ? 'info' : 'alert', n.hidden ? '#8e8e93' : { crit: '#ff453a', warn: '#ff9f0a', info: '#0a84ff' }[n.level])}<span class="row-text"><span class="row-label wrap">${esc(n.subject || n.title)}</span><span class="row-sub wrap">${esc(n.text.split('\n')[0])}</span><span class="row-sub">${[M ? esc(s.name) : '', n.at ? day(n.at, true) : ''].filter(Boolean).join(' · ')}</span></span></span><span class="row-trail"><button class="${n.hidden ? 'fill-btn chip' : 'x-btn'}" data-note="${esc(`${s.id}/${n.id}`)}" data-on="${n.hidden ? '' : '1'}" aria-label="${n.hidden ? 'Show' : 'Dismiss'}">${n.hidden ? 'Show' : icon('close')}</button></span></div>`;
  paint(
    $i('ac-notes'),
    (V.length
      ? sec(
          'Unread in Unraid',
          list(V.map(nRow)),
          '<button data-dismiss-all="notes">Dismiss All</button>',
          'Dismissing only hides them in this app. In Unraid they stay as they are.',
        )
      : empty('bell', X.length ? 'You dismissed them all' : 'No unread notifications in Unraid')) +
      (X.length
        ? sec(
            'Dismissed',
            noteOpen ? list(X.map(nRow)) : '',
            `<button data-notes-open>${noteOpen ? 'Hide' : `Show ${X.length}`}</button>`,
            'Still unread in Unraid.',
          )
        : ''),
  );
}

/* ------------------------------ Settings ------------------------------ */
const kind = (s) =>
    s.type === 'local' ? 'This server' : s.type === 'api' ? 'API key' : s.dataOnly ? 'Client' : 'Unraid Monitor',
  old = (s) => s.type === 'peer' && s.version && s.version !== S.version;
function settings() {
  paint(
    $i('se-servers'),
    S.servers.length
      ? S.servers
          .map((s) =>
            row({
              k: s.id,
              lead: tile('server', tone(s)),
              title: esc(s.name),
              sub: dotted(s.online ? '' : DOT[worst(s.id)], [esc(s.address), kind(s)].filter(Boolean).join(' · ')),
              open: 'server',
              data: `data-id="${s.id}"`,
            }),
          )
          .join('') +
          S.waiting
            .map((n, i) =>
              row({
                k: `w${i}`,
                lead: tile('server', '#8e8e93'),
                title: esc(n),
                sub: 'From your backup. It needs its code once more',
                open: 'addserver',
              }),
            )
            .join('')
      : '<div class="empty">No servers yet</div>',
  );
  $i('se-code-box').classList.toggle('hidden', !S.servers.some((s) => s.type === 'local'));
  setText($i('se-version'), S.version || '–');
  setText($i('se-control'), S.control ? 'Allowed' : 'Off');
  $i('se-logout').classList.toggle('hidden', !S.password);
  const c = ['ntfy', 'telegram', 'discord', 'webhook'].filter((k) => S.send[k]);
  setText(
    $i('se-send'),
    !c.length
      ? 'Nowhere'
      : c.length > 1
        ? `${c.length} places`
        : { ntfy: 'ntfy', telegram: 'Telegram', discord: 'Discord', webhook: 'Webhook' }[c[0]],
  );
  if ($i('se-unit').querySelector('[aria-pressed="true"]')?.dataset.v !== S.unit) setSeg($i('se-unit'), S.unit);
  setSwitch($i('sw-demo'), !!S.demo);
  updateRow();
}

/* ------------------------------ pushed screens ------------------------------ */
const btn = (what, label, cls = 'fill-btn', danger) =>
  `<button class="${cls} big-btn ${danger ? 'danger' : ''}" data-do="${what}"><span class="row-label">${label}</span></button>`;
const watchRow = (k, name) => {
  const on = !!S.watch[`${open_.s}/${k}/${name}`];
  return `<div class="card overflow-hidden iconed"><button class="row" data-watch="${k}" data-name="${esc(name)}"><span class="row-lead">${tile('bell', '#ff9f0a')}<span class="row-text"><span class="row-label">Must Always Run</span><span class="row-sub">Tell me whenever it isn’t running</span></span></span><span class="switch" role="switch" aria-checked="${on}"><span class="knob"></span></span></button></div>`;
};
const hero = (t, title, sub, dot) =>
  `<div class="card hero">${t}<div class="hero-title mt-3">${title}</div><div class="hero-sub wrap">${dot !== undefined ? `<span class="dot ${dot}"></span>` : ''}${sub}</div></div>`;
function container() {
  const s = srv(open_.s),
    c = findC(open_.s, open_.id);
  if (!s || !c) {
    paint($i('ct-top'), empty('box', 'This container is gone'));
    paint($i('ct-acts'), '');
    paint($i('ct-info'), '');
    $i('ct-hist').classList.add('hidden');
    return;
  }
  open_.id = c.id;
  open_.name = c.name;
  setText($i('ct-title'), c.name);
  $i('ct-hist').classList.toggle('hidden', s.type === 'api');
  const run = c.state === 'running';
  paint(
    $i('ct-top'),
    hero(
      cTile(c, 'tile-lg'),
      cWord(c),
      [many() || S.servers.length > 1 ? esc(s.name) : '', esc(c.image.replace(/^(docker\.io\/|lscr\.io\/|ghcr\.io\/)/, ''))]
        .filter(Boolean)
        .join(' · '),
      cDot(c),
    ),
  );
  paint(
    $i('ct-acts'),
    `<div class="stack">${c.web && run ? `<a class="tint-btn big-btn" href="${esc(c.web)}" target="_blank" rel="noopener">${icon('globe')}Open Web Page</a>` : ''}${s.control ? `<div class="flex gap-2">${run ? btn('restart', 'Restart') + (c.self ? '' : btn('stop', 'Stop', 'fill-btn', true)) : btn('start', 'Start', 'tint-btn')}</div>` : ''}</div>`,
  );
  $i('ct-acts').classList.toggle('hidden', !(c.web && run) && !s.control);
  const P = [...c.ports].sort((a, b) => !!b.host - !!a.host);
  paint(
    $i('ct-info'),
    sec(
      'Right Now',
      plain_([
        kv('CPU', c.cpu === null || c.cpu === undefined ? '' : pct(c.cpu)),
        kv(
          'Memory',
          c.mem ? `${mem(c.mem)}${c.memMax && s.mem.total && c.memMax < s.mem.total * 0.98 ? ` of ${mem(c.memMax)}` : ''}` : '',
        ),
        kv('Network', c.rx !== null && c.rx !== undefined && run ? `↓ ${rate(c.rx)}  ↑ ${rate(c.tx)}` : ''),
        kv(
          'Health',
          c.health
            ? {
                healthy: '<span class="ok-t">Healthy</span>',
                unhealthy: '<span class="warn-t">Unhealthy</span>',
                starting: 'Starting',
              }[c.health] || esc(c.health)
            : '',
        ),
        kv(run ? 'Started' : 'Stopped', c.since ? day(c.since, true) : ''),
        kv('Restarts', c.restarts === null ? '' : String(c.restarts)),
        kv('Update', c.update === null ? '' : c.update ? '<span class="accent">Available</span>' : 'Up to date'),
        kv('Network Name', esc(c.net)),
        kv('Address', esc(c.ip)),
        kv(
          'Ports',
          P.length
            ? esc(
                P.slice(0, 4)
                  .map((p) => (p.host ? (p.host === p.port ? p.port : `${p.host} → ${p.port}`) : p.port))
                  .join(', '),
              ) + (P.length > 4 ? ` +${P.length - 4}` : '')
            : '',
        ),
        kv('Project', esc(c.project)),
      ]),
    ) + watchRow('container', c.name),
  );
}
async function loadLog(user) {
  const k = open_.id,
    el = $i('ct-log');
  if (user) LG.haptic();
  if (!user) setHTML(el, '<div class="empty">Loading…</div>');
  try {
    const r = await call('GET', `/api/logs?s=${encodeURIComponent(open_.s)}&id=${encodeURIComponent(k)}`);
    if (open_.id !== k) return;
    setHTML(
      el,
      r.lines.length
        ? r.lines
            .map(
              (l) =>
                `<div class="l">${l.t ? `<span class="t tnum">${new Date(l.t).toLocaleTimeString('en-GB')}</span>` : ''}<span class="${{ e: 'ERROR', w: 'WARNING' }[l.l] || ''}">${esc(l.m)}</span></div>`,
            )
            .join('')
        : '<div class="empty">The log is empty</div>',
    );
    el.scrollTop = el.scrollHeight;
  } catch (e) {
    setHTML(el, `<div class="empty">${esc(e.message)}</div>`);
  }
}
function vmScreen() {
  const s = srv(open_.s),
    v = findV(open_.s, open_.id);
  if (!s || !v) {
    paint($i('vm-top'), empty('vm', 'This virtual machine is gone'));
    paint($i('vm-acts'), '');
    paint($i('vm-info'), '');
    return;
  }
  setText($i('vm-title'), v.name);
  $i('vm-hist').classList.toggle('hidden', s.type === 'api');
  const on = v.state === 'running';
  paint(
    $i('vm-top'),
    hero(
      tile('vm', on ? '#5e5ce6' : '#8e8e93', 'tile-lg'),
      vWord[v.state],
      [S.servers.length > 1 ? esc(s.name) : '', esc(v.os)].filter(Boolean).join(' · ') || 'Virtual machine',
      vDot[v.state] ?? 'idle',
    ),
  );
  paint(
    $i('vm-acts'),
    s.control
      ? `<div class="stack"><div class="flex gap-2">${on ? btn('pause', 'Pause') + btn('restart', 'Restart') : v.state === 'paused' || v.state === 'suspended' ? btn('resume', 'Resume', 'tint-btn') : v.state === 'stopping' ? '' : btn('start', 'Start', 'tint-btn')}</div>${on || v.state === 'stopping' || v.state === 'paused' ? `<div class="flex gap-2">${on ? btn('stop', 'Shut Down', 'fill-btn', true) : ''}${btn('force', 'Force Off', 'fill-btn', true)}</div>` : ''}</div>`
      : '',
  );
  $i('vm-acts').classList.toggle('hidden', !s.control);
  paint(
    $i('vm-info'),
    sec(
      'Details',
      plain_([
        kv('CPU', v.cpu === null ? '' : pct(v.cpu)),
        kv('Virtual Cores', v.cpus || ''),
        kv('Memory', v.mem ? (v.memUsed ? `${mem(v.memUsed)} of ${mem(v.mem)}` : mem(v.mem)) : ''),
        kv('Disk', (v.disks || []).map(esc).join('<br>')),
        kv('Network', on && v.rx !== null ? `↓ ${rate(v.rx)}  ↑ ${rate(v.tx)}` : ''),
        kv('Starts With the Array', v.auto === null ? '' : v.auto ? 'Yes' : 'No'),
        kv('Description', esc(v.desc)),
      ]) || '',
    ) + watchRow('vm', v.name),
  );
}
function diskScreen() {
  const s = srv(open_.s),
    d = findD(open_.s, open_.id);
  if (!s || !d) {
    paint($i('dk-top'), empty('disk', 'This disk is gone'));
    paint($i('dk-info'), '');
    return;
  }
  setText($i('dk-title'), d.label);
  $i('dk-hist').classList.toggle('hidden', d.kind === 'boot');
  const m = d.smart,
    bad = !d.ok || d.errors > 0;
  paint(
    $i('dk-top'),
    hero(
      tile(
        d.kind === 'parity' ? 'shield' : 'disk',
        bad ? '#ff453a' : d.temp === null ? '#8e8e93' : heat(d.temp, d.hot, d.max),
        'tile-lg',
      ),
      d.asleep ? 'Asleep' : d.temp === null ? esc(d.state) : degU(d.temp),
      [S.servers.length > 1 ? esc(s.name) : '', esc(d.model) || size(d.size)].filter(Boolean).join(' · '),
      bad ? 'red' : d.temp !== null && d.temp >= d.hot ? 'off' : d.asleep ? 'idle' : '',
    ),
  );
  const info = [];
  if (d.total)
    info.push(
      sec(
        'Space',
        `<div class="card pad"><span class="big-name tnum">${size(d.free)} free</span><div class="mt-2">${bar(d.pct)}</div><div class="row-sub mt-2 tnum">${size(d.used)} used of ${size(d.total)} · ${pct(d.pct)}</div></div>`,
      ),
    );
  info.push(
    sec(
      'Disk',
      plain_([
        kv('State', d.ok ? esc(d.state) : `<span class="bad-t">${esc(d.state)}</span>`),
        kv('Size', size(d.size)),
        kv('Type', d.nvme ? 'NVMe SSD' : d.ssd ? 'SSD' : d.kind === 'boot' ? 'USB' : 'Hard Disk'),
        kv('File System', esc(d.fs)),
        kv('Read Errors', d.errors ? `<span class="bad-t">${d.errors.toLocaleString('en-GB')}</span>` : '0'),
        kv('Warm Above', d.kind === 'boot' ? '' : degU(d.hot)),
        kv('Too Hot Above', d.kind === 'boot' ? '' : degU(d.max)),
        kv('Reading', d.rps === null ? '' : rate(d.rps)),
        kv('Writing', d.wps === null ? '' : rate(d.wps)),
        kv('Device', esc(d.dev)),
        kv('Serial Number', esc(d.serial)),
        kv('Note', esc(d.comment)),
      ]),
    ),
  );
  if (m)
    info.push(
      sec(
        'Health (SMART)',
        plain_([
          kv('Result', m.ok ? '<span class="ok-t">Passed</span>' : '<span class="bad-t">Failing</span>'),
          kv(
            'Powered On',
            m.hours !== null
              ? m.hours > 8760
                ? `${(m.hours / 8760).toFixed(1)} years`
                : `${plural(Math.round(m.hours / 24), 'day')}`
              : '',
          ),
          kv('Wear', m.wear !== null ? pct(m.wear) : ''),
          ...m.items.map((i) =>
            kv(
              esc(i.name),
              i.v && !i.info ? `<span class="warn-t">${i.v.toLocaleString('en-GB')}</span>` : i.v.toLocaleString('en-GB'),
            ),
          ),
        ]),
        '',
        d.ack
          ? 'You acknowledged these values in Unraid, so they don’t raise an alert.'
          : 'As Unraid last read it. Looking here never wakes the disk.',
      ),
    );
  const w = open_.w;
  if (w && w.minutes > 30 && !d.ssd && d.kind !== 'boot')
    info.splice(
      1,
      0,
      sec(
        'Sleep',
        plain_([
          kv(d.asleep ? 'Asleep Since' : 'Awake Since', w.since ? day(w.since, true) : 'More than a day'),
          kv('Woken in 24 Hours', w.woke ? plural(w.woke, 'time') : 'Never'),
          kv('Awake', w.minutes < 1380 ? `${w.awake} % of ${span(w.minutes * 60000)}` : `${w.awake} % of the day`),
        ]),
        '',
        'This app reads what Unraid already knows and never asks a disk itself. A disk that keeps waking is being used by something else.',
      ),
    );
  paint($i('dk-info'), info.join(''));
}
function temps() {
  const L = (open_.s && scope === 'all' && open_.id !== undefined ? [srv(open_.s)] : inScope()).filter((s) => s && s.online),
    M = L.length > 1 || S.servers.length > 1;
  paint(
    $i('tp-list'),
    L.map((s) => {
      const r = (k, ic, n, c, hot, max, sub, o) =>
          row({ k, lead: tile(ic, heat(c, hot, max)), title: esc(n), sub, value: degU(c), ...(o || {}) }),
        g = s.temps.filter((t) => t.group !== 'CPU'),
        cpu = s.temps.filter((t) => t.group === 'CPU'),
        D = s.disks.filter((d) => d.kind !== 'boot').sort((a, b) => (b.temp ?? -1) - (a.temp ?? -1)),
        p = M ? esc(s.name) + ' ' : '';
      return (
        `<div class="stack-lg" data-k="${s.id}">` +
        (cpu.length
          ? sec(
              p + 'Processor',
              list(
                cpu.map((t) =>
                  r(t.id, 'cpu', t.name, t.c, cpuLimit() - 8, cpuLimit(), t.crit ? `Maker’s limit ${degU(t.crit)}` : ''),
                ),
              ),
            )
          : '') +
        (s.gpu.some((x) => x.temp !== null)
          ? sec(
              p + 'Graphics',
              list(
                s.gpu
                  .filter((x) => x.temp !== null)
                  .map((x) =>
                    r(
                      x.id,
                      'vm',
                      x.name,
                      x.temp,
                      80,
                      88,
                      [x.pct !== null ? `${pct(x.pct)} busy` : '', x.fan !== null ? `fan ${pct(x.fan)}` : '']
                        .filter(Boolean)
                        .join(' · '),
                    ),
                  ),
              ),
            )
          : '') +
        (D.length
          ? sec(
              p + 'Disks',
              list(
                D.map((d) =>
                  d.temp === null
                    ? row({
                        k: d.name,
                        lead: tile('disk', '#8e8e93'),
                        title: esc(d.label),
                        sub: d.asleep ? 'Asleep' : 'No reading',
                        open: 'disk',
                        data: sid(s, d.name),
                      })
                    : r(d.name, 'disk', d.label, d.temp, d.hot, d.max, `Limit ${degU(d.hot)}`, {
                        open: 'disk',
                        data: sid(s, d.name),
                      }),
                ),
              ),
            )
          : '') +
        (g.length
          ? sec(
              p + 'Board and Cards',
              list(
                g.map((t) =>
                  r(
                    t.id,
                    t.group === 'Memory' ? 'ram' : t.group === 'Network' ? 'wifi' : t.group === 'Graphics' ? 'vm' : 'thermo',
                    t.name,
                    t.c,
                    t.warn || (t.crit ? t.crit - 10 : 80),
                    t.crit || 90,
                    t.crit ? `Limit ${degU(t.crit)}` : '',
                  ),
                ),
              ),
            )
          : '') +
        (s.fans.length
          ? sec(
              p + 'Fans',
              list(
                s.fans.map((f) =>
                  row({
                    k: f.id,
                    lead: tile('fan', '#30b0c7'),
                    title: esc(f.name),
                    value: `${f.rpm.toLocaleString('en-GB')} rpm`,
                  }),
                ),
              ),
            )
          : '') +
        (!cpu.length && !D.length && !g.length ? empty('thermo', 'This server doesn’t report temperatures') : '') +
        '</div>'
      );
    }).join('') || empty('thermo', 'Nothing to show while the server is offline'),
  );
}
function job() {
  const s = srv(open_.s),
    j = s && s.jobs.find((x) => x.id === open_.id);
  if (!j) {
    paint($i('jb-body'), empty('cal', 'This schedule is gone'));
    return;
  }
  setText($i('jb-title'), j.name);
  const [ic, c] = jIcon[j.kind] || jIcon.job;
  paint(
    $i('jb-body'),
    hero(
      tile(ic, c, 'tile-lg'),
      j.running ? 'Running Now' : j.next ? `Runs ${inTime(j.next)}` : esc(j.text),
      [S.servers.length > 1 ? esc(s.name) : '', esc(j.text)].filter(Boolean).join(' · '),
      j.running ? 'busy' : undefined,
    ) +
      (j.after.length ? sec('Next Times', plain_(j.after.map((t) => kv(day(t), hm(t)))), '', 'In your own time zone.') : '') +
      sec(
        'Details',
        plain_([
          kv(j.kind === 'parity' ? 'Last Finished' : 'Last Run', j.last ? day(j.last, true) : ''),
          kv('Schedule', j.cron ? `<span class="mono">${esc(j.cron)}</span>` : esc(j.text)),
          kv('Server', esc(s.name)),
        ]) + (j.cmd ? `<div class="card prose mt-3"><span class="mono">${esc(j.cmd)}</span></div>` : ''),
        '',
        'Change it in Unraid, under Settings, Scheduler or the plugin it belongs to.',
      ),
  );
}
function check() {
  const c = S.checks.find((x) => x.id === open_.id);
  if (!c) return;
  setText($i('ck-title'), c.name);
  paint(
    $i('ck-top'),
    hero(
      tile('globe', c.ok === false ? '#ff453a' : '#30d158', 'tile-lg'),
      c.ok === false ? 'Not Answering' : c.ok ? `${c.ms} ms` : 'Checking…',
      esc(c.ok === false ? c.why : c.target),
      c.ok === false ? 'red' : c.ok ? '' : 'idle',
    ),
  );
  paint(
    $i('ck-info'),
    plain_([
      kv('Answered, Last 24 Hours', c.up === null ? '–' : `${c.up} %`),
      kv(c.ok === false ? 'Down Since' : 'Up Since', c.since ? day(c.since, true) : ''),
      kv('Address', esc(c.target)),
    ]),
  );
}
function serverScreen() {
  const s = srv(open_.id);
  if (!s) return;
  setText($i('sv-title'), s.name);
  const i = S.servers.indexOf(s);
  paint(
    $i('sv-tone'),
    TONES.map(
      (c, i) =>
        `<button class="swatch" style="--c:${c}" role="radio" data-k="${i}" data-tone="${i}" aria-checked="${(s.tone || 0) % 8 === i}" aria-label="${TONE_NAMES[i]}"></button>`,
    ).join(''),
  );
  $i('sv-sys-box').classList.toggle('hidden', !s.online);
  paint(
    $i('sv-info'),
    sec(
      'Connection',
      plain_([
        kv('State', `<span class="${s.online ? 'ok-t' : s.reach === 'offline' ? 'bad-t' : ''}">${WORD[s.reach]}</span>`),
        kv(
          'How',
          { local: 'This app runs on it', peer: s.dataOnly ? 'Client' : 'Its own Unraid Monitor', api: 'Unraid’s API' }[s.type],
        ),
        kv('Version There', s.type === 'peer' ? esc(s.version || '') : ''),
        kv('Address', esc(s.address)),
        kv('Unraid', esc(s.sys.os || '')),
        kv('Start and Stop', s.control ? 'Allowed' : 'Off'),
      ]) +
        (s.sys.url
          ? `<a class="fill-btn big-btn mt-3" href="${esc(s.type === 'api' ? 'http://' + s.address : s.sys.url)}" target="_blank" rel="noopener">${icon('globe')}Open Unraid</a>`
          : ''),
      '',
      !s.online
        ? esc(s.error)
        : old(s)
          ? `This app is ${esc(S.version)}. Give both the same version.`
          : s.denied && s.denied.length
            ? `This API key may not read: ${esc(s.denied.join(', '))}. Give it the Viewer role.`
            : '',
    ),
  );
  $i('sv-order').classList.toggle('hidden', S.servers.length < 2);
  $i('sv-up').classList.toggle('is-disabled', i === 0);
  $i('sv-down').classList.toggle('is-disabled', i === S.servers.length - 1);
  $i('sv-remove').classList.toggle('hidden', s.type === 'local');
}
function rules() {
  $$('[data-rule]').forEach((b) => setSwitch(b.querySelector('.switch'), !!S.rules[b.dataset.rule]));
  $$('[data-rule-n]').forEach((r) => {
    if (r.classList.contains('dragging') || r._wait > Date.now()) return;
    const v = String(S.rules[r.dataset.ruleN]);
    if (r.value !== v) {
      r.value = v;
      paintRange(r);
    }
    ruleText(r);
  });
  $i('rl-cpu').closest('.row').classList.toggle('is-disabled', !S.rules.temps);
  $i('rl-space').closest('.row').classList.toggle('is-disabled', !S.rules.space);
}
const ruleText = (r) => setText($i(r.id + '-v'), r.dataset.ruleN === 'cpuTemp' ? degU(+r.value) : `${r.value} %`);
function sending() {
  const d = S.send,
    w = {
      ntfy: d.ntfy && `On: ${d.ntfy.topic}`,
      telegram: d.telegram && `On: chat ${d.telegram.chat}`,
      discord: d.discord && 'On',
      webhook: d.webhook && `On: ${d.webhook.url}`,
    },
    off = {
      ntfy: 'Push messages on your phone, no account needed',
      telegram: 'A message from your own bot',
      discord: 'A post in a channel of yours',
      webhook: 'JSON to any address, such as Home Assistant',
    };
  $$('[data-chan]').forEach((f) => {
    const k = f.dataset.chan;
    setText(f.querySelector('[data-chan-state]'), w[k] || off[k]);
    $$('[data-chan-test], [data-chan-off]', f).forEach((b) => b.classList.toggle('hidden', !w[k]));
  });
  if ($i('sn-level').querySelector('[aria-pressed="true"]')?.dataset.v !== d.level) setSeg($i('sn-level'), d.level || 'all');
  setSwitch($i('sn-ended').querySelector('.switch'), d.ended !== false);
}
const FILL = {
  home: overview,
  apps,
  storage,
  activity,
  settings,
  container,
  vm: vmScreen,
  disk: diskScreen,
  temps,
  job,
  check,
  server: serverScreen,
  rules,
  sending,
  speed: speedScreen,
  system: systemScreen,
  update: updateScreen,
};
function show() {
  header();
  tint(true);
  const f = FILL[LG.screen];
  if (f && S.ok) f();
  else if (LG.screen === 'home') overview();
}

/* ------------------------------ history ------------------------------ */
let hist = {};
async function loadCharts(force) {
  const now = Date.now(),
    scr = LG.screen,
    q = {
      home: () => {
        const L = inScope().filter((s) => s.online);
        return [L.flatMap((s) => (metric === 'net' ? ['rx', 'tx'] : [metric]).map((m) => `${s.id}/${m}`)), range];
      },
      container: () => [[`${open_.s}/c/${open_.name}/${ctMetric}`], '24h'],
      vm: () => [[`${open_.s}/v/${open_.id}/cpu`], '24h'],
      disk: () => [[`${open_.s}/d/${open_.id}`], dkRange],
      check: () => [[`k/${open_.id}`], '24h'],
    }[scr];
  if (!q || !S.ok) return;
  const [keys, r] = q(),
    id = scr + keys.join() + r;
  if (!keys.length) return;
  if (
    (!force && hist.id === id && now - hist.at < { '1h': 10000, '24h': 60000 }[r]) ||
    (hist.id === id && !force && r.endsWith('d') && now - hist.at < 300000)
  )
    return;
  if (force && hist.id === id && hist.d) drawCharts();
  hist = { id, at: now, d: hist.id === id ? hist.d : null };
  const mine = hist;
  try {
    mine.d = await call('GET', `/api/history?k=${encodeURIComponent(keys.join('|'))}&r=${r}`);
  } catch (e) {
    return;
  }
  if (hist === mine) {
    if (force) LG.whenIdle(drawCharts);
    else calm(drawCharts);
  }
}
// On a wide screen the chart grows until its card ends where a card in the other column does, so that whatever follows starts on one line
let chartH = 180;
function lineUp() {
  const card = $('[data-card="history"]'),
    col = card.parentElement,
    other =
      col.classList.contains('cards-col') &&
      [...col.parentElement.children].find((x) => x !== col && x.classList.contains('cards-col'));
  let h = 180;
  if ($i('screen-home').classList.contains('editing')) return;
  if (other && !card.classList.contains('is-hidden-card')) {
    const end = card.getBoundingClientRect().bottom - chartH + 180;
    for (const d of other.children) {
      if (!d.offsetHeight) continue;
      const more = d.getBoundingClientRect().bottom - end;
      if (more >= 0) {
        if (more < 240) h = Math.round((180 + more) * 2) / 2;
        break;
      }
    }
  }
  if (Math.abs(h - chartH) < 0.5) return;
  chartH = h;
  $i('ov-chart').style.setProperty('--chart-h', `${h}px`);
  if (hist.d) drawCharts();
}
function drawCharts() {
  const d = hist.d,
    scr = LG.screen;
  if (!d) return;
  const get = (k, name, color) => (d[k] ? { name, color, ...d[k] } : null),
    acc = 'rgb(var(--accent))',
    pc = (v) => `${Math.round(v)} %`;
  if (scr === 'home') {
    const L = inScope().filter((s) => s.online),
      M = many(),
      net = metric === 'net';
    let ser;
    if (net && !M) {
      const s = L[0];
      ser = s ? [get(`${s.id}/rx`, 'Down', 'var(--s0)'), get(`${s.id}/tx`, 'Up', 'var(--s1)')] : [];
    } else if (net)
      ser = L.map((s) => {
        const a = d[`${s.id}/rx`],
          b = d[`${s.id}/tx`];
        return a && b
          ? {
              name: s.name,
              color: tone(s),
              ...a,
              v: a.v.map((x, i) => (x === null && b.v[i] === null ? null : (x || 0) + (b.v[i] || 0))),
            }
          : null;
      });
    else ser = L.map((s) => get(`${s.id}/${metric}`, s.name, M ? tone(s) : acc));
    ser = ser.filter(Boolean);
    const tot = (n) => L.find((s) => s.name === n)?.mem.total,
      fmt = net
        ? rate
        : metric === 'temp'
          ? degU
          : metric === 'mem'
            ? (v, n) => `${pc(v)}${tot(n) ? ` · ${mem((tot(n) * v) / 100)}` : ''}`
            : pc,
      el = $i('ov-chart');
    drawChart(el, {
      h: chartH,
      series: ser,
      fmt,
      ax: net ? (v) => size(v).replace(' ', '') : metric === 'temp' ? deg : (v) => `${v}%`,
      ...(net ? { floor: 1e5 } : metric === 'temp' ? { fit: true } : { max: 100 }),
    });
    let g = el.nextElementSibling;
    if (!g) {
      g = document.createElement('div');
      el.after(g);
    }
    paint(
      g,
      legend(
        ser.filter((s) => s.v.some((x) => x !== null)),
        fmt,
      ),
    );
    setText($i('ov-hist-t'), net && M ? 'Down and Up Together' : 'History');
    lineUp();
  } else if (scr === 'container')
    drawChart($i('ct-chart'), {
      series: [get(`${open_.s}/c/${open_.name}/${ctMetric}`, 'CPU', acc)].filter(Boolean),
      fmt: ctMetric === 'cpu' ? pct : mem,
      ax: ctMetric === 'cpu' ? (v) => `${+v.toFixed(1)}%` : (v) => mem(v).replace(' ', ''),
      floor: ctMetric === 'cpu' ? 1 : 1048576,
      base: ctMetric === 'cpu' ? 1 : 1048576,
    });
  else if (scr === 'vm')
    drawChart($i('vm-chart'), {
      series: [get(`${open_.s}/v/${open_.id}/cpu`, 'CPU', acc)].filter(Boolean),
      fmt: pct,
      ax: (v) => `${+v.toFixed(1)}%`,
      floor: 5,
    });
  else if (scr === 'disk') {
    const k = findD(open_.s, open_.id);
    drawChart($i('dk-chart'), {
      series: [get(`${open_.s}/d/${open_.id}`, 'Temperature', acc)].filter(Boolean),
      fmt: degU,
      ax: deg,
      fit: true,
      limit: k && k.hot,
      none: 'No readings yet. A sleeping disk has none.',
    });
  } else if (scr === 'check')
    drawChart($i('ck-chart'), {
      series: [get(`k/${open_.id}`, 'Answer time', acc)].filter(Boolean),
      fmt: (v) => `${Math.round(v)} ms`,
      ax: (v) => `${Math.round(v)}`,
      floor: 20,
    });
}
setInterval(() => {
  if (document.visibilityState !== 'hidden') loadCharts();
}, 2500);

/* ------------------------------ theme: Light, Dark or Colourful ------------------------------ */
const THEMES = ['light', 'dark', 'colourful'],
  currentTheme = () => (html.classList.contains('colourful') ? 'colourful' : html.classList.contains('dark') ? 'dark' : 'light');
function setAppTheme(t) {
  if (!THEMES.includes(t)) t = 'dark';
  html.classList.toggle('colourful', t === 'colourful');
  const base = t === 'colourful' ? load('ctone', 'dark') : t;
  sset(LG_KEY + 'theme', base);
  applyTheme(base);
  store('apptheme', t);
  syncThemeUi();
}
function setColourTone(v) {
  store('ctone', v === 'light' ? 'light' : 'dark');
  if (currentTheme() === 'colourful') setAppTheme('colourful');
}
function cycleTheme() {
  haptic();
  setAppTheme(THEMES[(THEMES.indexOf(currentTheme()) + 1) % 3]);
}
function syncThemeUi() {
  const t = currentTheme();
  setSeg($i('seg-theme'), t);
  setSeg($i('seg-ctone'), html.classList.contains('dark') ? 'dark' : 'light');
  $i('colour-tone').classList.toggle('hidden', t !== 'colourful');
  setIcon($i('hdr-theme-ic'), t === 'light' ? 'sun' : t === 'dark' ? 'moon' : 'palette');
  tint();
  const f = load('colourfrom', 'server');
  setSeg($i('seg-cfrom'), f);
  setText($i('cfrom-note'), FROM[f]);
  barColour();
}
const FROM = {
  server: 'Each server has its own, which you choose on its page in Settings. All Servers takes the accent colour.',
  health: 'Blue when all is well, amber for a warning, red for real trouble, grey when a server can’t be reached.',
  heat: 'From cool blue to red, by the warmest processor, graphics card or disk compared with its limit.',
  accent: 'The accent colour you choose below.',
};
function setColourFrom(v) {
  store('colourfrom', FROM[v] ? v : 'server');
  warm = null;
  setSeg($i('seg-cfrom'), load('colourfrom', 'server'));
  tint(true);
  syncThemeUi();
}

/* ------------------------------ taps ------------------------------ */
function go(where, filter) {
  if (where === 'alerts') {
    acSeg = 'alerts';
    store('ac', acSeg);
    setSeg($i('ac-seg'), acSeg);
    LG.switchTab('activity');
    if (LG.screen === 'activity') activity();
  } else {
    apSeg = where;
    store('ap', apSeg);
    setSeg($i('ap-seg'), apSeg);
    if (filter) apFilter = filter;
    else if (where === 'docker') apFilter = 'all';
    LG.switchTab('apps');
  }
}
const TITLES = {
  speed: 'Speed Test',
  system: 'System Information',
  temps: 'Temperatures',
  addserver: 'Add a Server',
  rules: 'What to Watch For',
  sending: 'Where to Send Them',
  update: 'Software Update',
  reset: 'Reset',
};
function openScreen(name, d, el) {
  open_ = { s: d.s, id: d.id };
  let t = TITLES[name];
  hist = {};
  if (name === 'container') {
    const c = findC(d.s, d.id);
    t = open_.name = c ? c.name : 'Container';
    ctMetric = 'cpu';
    setSeg($i('ct-metric'), 'cpu');
    $i('ct-log')._h = null;
  } else if (name === 'vm') t = findV(d.s, d.id)?.name || 'VM';
  else if (name === 'disk') t = findD(d.s, d.id)?.label || 'Disk';
  else if (name === 'job') t = srv(d.s)?.jobs.find((x) => x.id === d.id)?.name || 'Schedule';
  else if (name === 'check') t = S.checks.find((c) => c.id === d.id)?.name || 'Check';
  else if (name === 'server') {
    const s = srv(d.id);
    t = s.name;
    $i('sv-name').value = s.name === s.sys.host ? '' : s.name;
    $i('sv-name').placeholder = s.sys.host || 'Name';
  } else if (name === 'addserver') {
    // one that came with a backup: its name is known already
    if (el.dataset.k) $i('as-name').value = S.waiting[el.dataset.k.slice(1)] || '';
  } else if (name === 'update') openUpdate();
  else if (name === 'reset') {
    $i('rs-word').value = '';
    $i('rs-erase').disabled = true;
  } else if (name === 'sending') {
    const n = S.send.ntfy;
    $i('nt-topic').value = n ? n.topic : '';
    $i('nt-url').value = n && n.url !== 'https://ntfy.sh' ? n.url : '';
    $i('nt-token').value = '';
    $i('nt-token').placeholder = n && n.token ? 'Access token (saved)' : 'Access token (optional)';
    $i('tg-chat').value = S.send.telegram ? S.send.telegram.chat : '';
    $i('tg-token').value = '';
    $i('tg-token').placeholder = S.send.telegram ? 'Bot token (saved)' : 'Bot token';
    $i('dc-url').value = '';
    $i('dc-url').placeholder = S.send.discord ? 'Saved' : 'https://discord.com/api/webhooks/…';
    $i('wh-url').value = '';
    $i('wh-url').placeholder = S.send.webhook ? S.send.webhook.url : 'http://tower.local:8123/api/webhook/…';
  }
  if (name === 'disk')
    call('GET', `/api/sleep?s=${encodeURIComponent(d.s)}&d=${encodeURIComponent(d.id)}`).then(
      (w) => {
        if (open_.id === d.id) {
          open_.w = w;
          if (LG.screen === 'disk') diskScreen();
        }
      },
      () => {},
    );
  if (name === 'speed') {
    spLast = spLive ? spLast : null;
    spLoad();
  }
  if (name === 'system') {
    sys = { id: d.s || (scope !== 'all' ? scope : S.servers[0]?.id), d: null, p: null, err: '' };
    open_.s = sys.id;
  }
  LG.push(name, t, el);
  if (name === 'container') loadLog();
  if (name === 'system') sysLoad();
  if (name === 'speed') {
    dialAt = 0;
    requestAnimationFrame(drawDial);
  }
  loadCharts(true);
}
document.addEventListener('click', (e) => {
  const t = e.target,
    q = (s) => t.closest(s);
  let x;
  if (LG.edit && LG.edit.on && t.closest('#home-grid')) return;
  if ((x = q('[data-mute]'))) {
    e.stopPropagation();
    LG.haptic();
    const key = x.dataset.mute,
      on = !!x.dataset.on,
      a = S.alerts.find((y) => y.key === key);
    if (a) a.muted = on;
    show();
    say(post('/api/mute', { key, on }));
    return;
  }
  if ((x = q('[data-note]'))) {
    LG.haptic();
    const k = x.dataset.note,
      on = !!x.dataset.on;
    hideNotes([k], on);
    return;
  }
  if ((x = q('[data-dismiss-all]'))) {
    LG.haptic();
    const L = inScope();
    if (x.dataset.dismissAll === 'notes')
      hideNotes(
        L.flatMap((s) => s.notes.filter((n) => !n.hidden).map((n) => `${s.id}/${n.id}`)),
        true,
      );
    else {
      const A = S.alerts.filter((a) => !a.muted && (scope === 'all' || !a.server || a.server === scope));
      A.forEach((a) => {
        a.muted = true;
      });
      show();
      say(Promise.all(A.map((a) => post('/api/mute', { key: a.key, on: true }))));
    }
    return;
  }
  if (q('[data-notes-open]')) {
    LG.haptic();
    noteOpen = !noteOpen;
    activity();
    return;
  }
  if ((x = q('[data-sp-del]'))) {
    const id = x.dataset.spDel;
    confirmTap(x, 'Tap Again', async () => {
      if (await say(post('/api/speed/remove', { id }), 'Removed')) {
        spOpen = '';
        spLoad();
      }
    });
    return;
  }
  if ((x = q('[data-sp]'))) {
    LG.haptic();
    spOpen = spOpen === x.dataset.sp ? '' : x.dataset.sp;
    speedScreen();
    return;
  }
  if ((x = q('[data-tone]'))) {
    LG.haptic();
    const s = srv(open_.id),
      t = +x.dataset.tone;
    s.tone = t;
    serverScreen();
    tint(true);
    say(post('/api/servers/tone', { id: s.id, tone: t }));
    return;
  }
  if ((x = q('[data-alert]'))) {
    const a = S.alerts.find((y) => y.key === x.dataset.alert);
    if (!a) return;
    const [k, ...r] = (a.screen || '').split(':'),
      id = r.join(':');
    if (['container', 'vm', 'disk', 'check'].includes(k)) openScreen(k, { s: a.server, id }, x);
    else if (k === 'temps') openScreen('temps', { s: a.server, id: '' }, x);
    else if (k === 'storage') LG.switchTab('storage');
    else if (k === 'services') go('services');
    else if (k === 'notes') {
      acSeg = 'notes';
      setSeg($i('ac-seg'), 'notes');
      LG.switchTab('activity');
      activity();
    } else if (a.server && a.server !== scope && scope === 'all') {
      setScope(a.server);
      LG.switchTab('home');
    }
    return;
  }
  if ((x = q('[data-scope]'))) {
    setScope(x.dataset.scope);
    return;
  }
  if ((x = q('[data-go]'))) {
    LG.haptic();
    go(x.dataset.go, x.dataset.filter);
    return;
  }
  if ((x = q('[data-goto]'))) {
    LG.haptic();
    LG.switchTab(x.dataset.goto);
    return;
  }
  if ((x = q('[data-open]'))) {
    openScreen(x.dataset.open, x.dataset, x);
    return;
  }
  if ((x = q('[data-ap-filter]'))) {
    LG.haptic();
    apFilter = x.dataset.apFilter;
    apps();
    return;
  }
  if ((x = q('[data-updates]'))) {
    LG.haptic();
    LG.toast('Asking the registries…', 'info');
    say(post('/api/updates', { server: x.dataset.updates }), 'Checked for updates');
    return;
  }
  if ((x = q('[data-watch]'))) {
    LG.haptic();
    const sw = x.querySelector('.switch'),
      on = !isOn(sw),
      k = `${open_.s}/${x.dataset.watch}/${x.dataset.name}`;
    setSwitch(sw, on);
    if (on) S.watch[k] = true;
    else delete S.watch[k];
    say(post('/api/watch', { server: open_.s, kind: x.dataset.watch, name: x.dataset.name, on }));
    return;
  }
  if ((x = q('[data-do]'))) {
    act(x);
    return;
  }
  if ((x = q('[data-rule]'))) {
    LG.haptic();
    const on = !isOn(x.querySelector('.switch'));
    S.rules[x.dataset.rule] = on;
    rules();
    say(post('/api/rules', { [x.dataset.rule]: on }));
    return;
  }
  if ((x = q('[data-chan-test]'))) {
    LG.haptic();
    say(post('/api/send/test', { to: x.closest('[data-chan]').dataset.chan }), 'Test sent');
    return;
  }
  if ((x = q('[data-chan-off]'))) {
    const k = x.closest('[data-chan]').dataset.chan;
    confirmTap(x, 'Tap Again', () => {
      S.send[k] = null;
      sending();
      say(post('/api/send', { [k]: null }), 'Turned off');
    });
    return;
  }
  if (q('#log-clear')) {
    LG.haptic();
    S.log = [];
    activity();
    say(post('/api/log/clear'));
  }
});
const hideNotes = (keys, on) => {
  for (const s of S.servers) for (const n of s.notes) if (keys.includes(`${s.id}/${n.id}`)) n.hidden = on;
  show();
  if (keys.length) say(post('/api/notes/hide', { keys, on }));
};
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('div[role=button]')) {
    e.preventDefault();
    e.target.click();
  }
});
function act(b) {
  const what = b.dataset.do,
    k = LG.screen,
    s = srv(open_.s),
    o = k === 'vm' ? findV(open_.s, open_.id) : findC(open_.s, open_.id);
  if (!s || !o) return;
  const run = async () => {
    LG.haptic();
    $$('[data-do]').forEach((y) => y.classList.add('is-disabled'));
    LG.toast(
      {
        start: 'Starting…',
        stop: k === 'vm' ? 'Shutting down…' : 'Stopping…',
        restart: 'Restarting…',
        pause: 'Pausing…',
        resume: 'Resuming…',
        force: 'Turning off…',
      }[what],
      'info',
    );
    await say(
      post('/api/action', { server: s.id, kind: k, id: o.id, name: o.name, what }),
      {
        start: 'Started',
        stop: k === 'vm' ? 'Asked it to shut down' : 'Stopped',
        restart: k === 'vm' ? 'Asked it to restart' : 'Restarted',
        pause: 'Paused',
        resume: 'Resumed',
        force: 'Turned off',
      }[what],
    );
    $$('[data-do]').forEach((y) => y.classList.remove('is-disabled'));
    [1200, 3500].forEach((ms) => setTimeout(refresh, ms));
    if (k === 'container') setTimeout(loadLog, 1500, false);
  };
  if (['stop', 'restart', 'force'].includes(what)) confirmTap(b, 'Tap Again', run);
  else run();
}

/* ------------------------------ forms and controls ------------------------------ */
$i('srv-sel').addEventListener('change', (e) => setScope(e.target.value));
$i('hdr-alerts').addEventListener('click', () => {
  LG.haptic();
  go('alerts');
});
initSeg($i('ov-metric'), metric, (v) => {
  metric = v;
  store('metric', v);
  loadCharts(true);
});
initSeg($i('ap-seg'), apSeg, (v) => {
  apSeg = v;
  store('ap', v);
  apps();
});
initSeg($i('ac-seg'), acSeg, (v) => {
  acSeg = v;
  store('ac', v);
  activity();
});
initSeg($i('ct-metric'), 'cpu', (v) => {
  ctMetric = v;
  loadCharts(true);
});
initSeg($i('se-unit'), 'C', (v) => {
  S.unit = v;
  settings();
  say(post('/api/unit', { unit: v }));
});
initSeg($i('sn-level'), 'all', (v) => {
  S.send.level = v;
  say(post('/api/send', { level: v }));
});
initSeg($i('seg-theme'), currentTheme(), (v) => setAppTheme(v));
initSeg($i('seg-ctone'), 'dark', (v) => setColourTone(v));
initSeg($i('seg-cfrom'), load('colourfrom', 'server'), setColourFrom);
// choosing an accent while Colourful takes its colour from somewhere else means: that one, please
$i('accent-picker').addEventListener('click', (e) => {
  if (e.target.closest('.swatch') && currentTheme() === 'colourful') {
    if (load('colourfrom', 'server') !== 'accent' && !(load('colourfrom', 'server') === 'server' && scope === 'all'))
      setColourFrom('accent');
    else tint(true);
  }
});
initSeg($i('sp-mode'), spMode, (v) => {
  spMode = v;
  store('spmode', v);
  spLast = null;
  dialAt = 0;
  speedScreen();
  drawDial();
});
initSeg($i('sy-seg'), sySeg, (v) => {
  sySeg = v;
  store('sysseg', v);
  systemScreen();
  sysLoad();
});
$i('sp-go').addEventListener('click', spStart);
$i('sp-srv-sel').addEventListener('change', (e) => {
  LG.haptic();
  spServer = e.target.value;
  store('spserver', spServer);
  spLast = null;
  dialAt = 0;
  speedScreen();
  drawDial();
});
$i('sp-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  LG.haptic();
  document.activeElement?.blur();
  if (await say(post('/api/speed/name', { dev: DEV, name: val('sp-name') }), 'Saved')) spLoad();
});
$i('sp-clear').addEventListener('click', (e) =>
  confirmTap(e.currentTarget, 'Tap Again', async () => {
    if (await say(post('/api/speed/remove', { id: 'all' }), 'Cleared')) spLoad();
  }),
);
$i('sv-sys').addEventListener('click', (e) => openScreen('system', { s: open_.id, id: '' }, e.currentTarget));
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-ps-sort]')) {
    LG.haptic();
    psSort = e.target.value;
    store('pssort', psSort);
    systemScreen();
  }
});
window.addEventListener('resize', () => {
  if (LG.screen === 'speed') drawDial();
});
let addType = 'peer';
initSeg($i('as-seg'), 'peer', (v) => {
  addType = v;
  $i('as-peer').classList.toggle('hidden', v !== 'peer');
  $i('as-api').classList.toggle('hidden', v !== 'api');
  $i('as-key').classList.toggle('hidden', v !== 'api');
  $i('as-code').classList.toggle('hidden', v !== 'peer');
});
const pickRange = (sel, label, on) => {
  const f = () => setText(label, sel.options[sel.selectedIndex].text);
  sel.addEventListener('change', () => {
    LG.haptic();
    f();
    on(sel.value);
  });
  f();
};
$i('ov-range').value = range;
pickRange($i('ov-range'), $i('ov-range-t'), (v) => {
  range = v;
  store('range', v);
  loadCharts(true);
});
$i('dk-range').value = dkRange;
pickRange($i('dk-range'), $i('dk-range-t'), (v) => {
  dkRange = v;
  store('dkrange', v);
  loadCharts(true);
});
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-ap-sort]')) {
    LG.haptic();
    apSort = e.target.value;
    store('apsort', apSort);
    apps();
  }
});
$i('sn-ended').addEventListener('click', () => {
  LG.haptic();
  const on = S.send.ended === false;
  S.send.ended = on;
  sending();
  say(post('/api/send', { ended: on }));
});
$$('[data-rule-n]').forEach((r) => {
  r.addEventListener('input', () => {
    r._wait = Date.now() + 1500;
    ruleText(r);
    clearTimeout(r._t);
    r._t = setTimeout(() => {
      S.rules[r.dataset.ruleN] = +r.value;
      say(post('/api/rules', { [r.dataset.ruleN]: +r.value }));
    }, 500);
  });
});
$i('ct-log-new').addEventListener('click', () => loadLog(true));
const val = (id) => $i(id).value.trim();
$i('ck-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  LG.haptic();
  if (await say(post('/api/checks/add', { name: val('ck-name'), target: val('ck-target') }), 'Added')) {
    $i('ck-name').value = $i('ck-target').value = '';
    document.activeElement?.blur();
  }
});
$i('ck-remove').addEventListener('click', (e) =>
  confirmTap(e.currentTarget, 'Tap Again to Remove', async () => {
    if (await say(post('/api/checks/remove', { id: open_.id }), 'Removed')) LG.back();
  }),
);
$i('sv-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  LG.haptic();
  document.activeElement?.blur();
  if (await say(post('/api/servers/rename', { id: open_.id, name: val('sv-name') }), 'Saved'))
    setTimeout(() => {
      const s = srv(open_.id);
      if (s && LG.screen === 'server') {
        subTitle = s.name;
        setTextId('header-title', s.name);
      }
    }, 600);
});
const move = (by) => {
  LG.haptic();
  const i = S.servers.findIndex((s) => s.id === open_.id),
    j = i + by;
  if (S.servers[j]) {
    [S.servers[i], S.servers[j]] = [S.servers[j], S.servers[i]];
    serverScreen();
    say(post('/api/servers/move', { id: open_.id, by }));
  }
};
$i('sv-up').addEventListener('click', () => move(-1));
$i('sv-down').addEventListener('click', () => move(1));
$i('sv-remove').addEventListener('click', (e) =>
  confirmTap(e.currentTarget, 'Tap Again to Remove', async () => {
    if (await say(post('/api/servers/remove', { id: open_.id }), 'Removed')) LG.back();
  }),
);
$i('as-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  LG.haptic();
  document.activeElement?.blur();
  const b = $i('as-go');
  b.classList.add('is-disabled');
  setText(b.querySelector('.row-label'), 'Connecting…');
  const r = await say(
    post('/api/servers/add', {
      type: addType,
      url: val('as-url'),
      key: val(addType === 'peer' ? 'as-code' : 'as-key'),
      name: val('as-name'),
    }),
  );
  b.classList.remove('is-disabled');
  setText(b.querySelector('.row-label'), 'Connect');
  if (r) {
    LG.toast(r.moved ? `${r.name} is connected this way now` : `${r.name} added`, 'ok');
    ['as-url', 'as-key', 'as-name', 'as-code'].forEach((i) => {
      $i(i).value = '';
    });
    LG.back();
  }
});
// Safari copies only inside the tap itself on a plain http page, so the code is fetched when Settings opens
let myCode = '';
LG.on('show', (scr) => {
  if (scr === 'settings' && !myCode && S.ok)
    call('GET', '/api/code').then(
      (r) => {
        myCode = r.code;
      },
      () => {},
    );
});
$i('se-code').addEventListener('click', async () => {
  LG.haptic();
  try {
    if (!myCode) myCode = (await call('GET', '/api/code')).code;
    if (await copyText(myCode)) LG.toast('Code copied', 'ok');
    else {
      setText($i('se-code-sub'), myCode);
      $i('se-code-sub').classList.add('mono', 'wrap', 'pick');
    }
  } catch (e) {
    LG.toast(e.message, 'warn');
  }
});
$$('[data-chan]').forEach((f) =>
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    LG.haptic();
    document.activeElement?.blur();
    const k = f.dataset.chan,
      b = {
        ntfy: () => ({
          topic: val('nt-topic'),
          url: val('nt-url'),
          ...(val('nt-token') || !S.send.ntfy ? { token: val('nt-token') } : {}),
        }),
        telegram: () => ({ token: val('tg-token'), chat: val('tg-chat') }),
        discord: () => ({ url: val('dc-url') }),
        webhook: () => ({ url: val('wh-url') }),
      }[k]();
    say(post('/api/send', { [k]: b }), 'Saved').then((r) => {
      if (r) setTimeout(sending, 500);
    });
  }),
);
$i('se-logout').addEventListener('click', async () => {
  LG.haptic();
  await say(post('/api/logout'));
  showLogin(true);
});
function showLogin(on) {
  needLogin = on;
  $i('login').classList.toggle('hidden', !on);
  if (on) setTimeout(() => $i('login-pw').focus({ preventScroll: true }), 50);
}
$i('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  LG.haptic();
  try {
    const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'X-UM': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: $i('login-pw').value }),
      }),
      d = await r.json();
    if (!r.ok) throw new Error(d.error);
    $i('login-pw').value = '';
    $i('login-pw').blur();
    showLogin(false);
    refresh();
  } catch (x) {
    LG.toast(x.message, 'warn');
  }
});

/* search looks at what is on the page: fill every tab before it opens, and turn to the right part when a result sits in another one */
const fillAll = () => {
  if (S.ok) ['home', 'apps', 'storage', 'activity', 'settings'].forEach((k) => FILL[k]());
};
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('[data-action="search"]')) fillAll();
  },
  true,
);
document.addEventListener(
  'keydown',
  (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') fillAll();
  },
  true,
);
new MutationObserver((m) => {
  for (const r of m) {
    const el = r.target,
      p = el.classList.contains('flash') && el.closest('.panel.off');
    if (p) {
      const k = p.id.slice(3);
      if (p.id.startsWith('ap-')) {
        apSeg = k;
        setSeg($i('ap-seg'), k);
        apps();
      } else {
        acSeg = k;
        setSeg($i('ac-seg'), k);
        activity();
      }
      el.scrollIntoView({ block: 'center' });
    }
  }
}).observe($i('app-main'), { subtree: true, attributes: true, attributeFilter: ['class'] });
$i('reset-label')
  .closest('button')
  .addEventListener('click', () => {
    if (sget(LG_KEY + 'theme', null) === null) {
      html.classList.remove('colourful');
      store('apptheme', '');
      store('ctone', 'dark');
      store('colourfrom', 'server');
      warm = null;
      syncThemeUi();
    }
  });

LG.on('show', (scr) => {
  if (scr !== 'speed' && spRun) {
    spRun.stop();
    LG.toast('Test stopped', 'info');
  }
  if (scr !== 'system') clearTimeout(sysT);
  show();
  loadCharts(true);
  if (scr === 'speed') requestAnimationFrame(drawDial);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => setTimeout(syncThemeUi, 0));
LG.start();
syncThemeUi();
header();
refresh();
