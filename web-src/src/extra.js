/* ============================== colour: one hue, everything from it ==============================
   Colourful takes a single hue and works out the page, the cards and the accent from it in OKLCH, a colour space in which equal numbers
   look equally bright. So every colour is as readable as the next: the page is always dark enough for its white titles, whatever the hue. */
const lin = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  },
  gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function toRgb(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180),
    b = C * Math.sin((H * Math.PI) / 180),
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
function hueOf(hex) {
  const n = parseInt(hex.slice(1), 16),
    r = lin(n >> 16),
    g = lin((n >> 8) & 255),
    b = lin(n & 255),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b),
    A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360, c: Math.hypot(A, B) };
}
// the strongest colour of this lightness and hue that a screen can show, up to C
function fit(L, C, H) {
  let lo = 0,
    hi = C;
  const ok = (c) => toRgb(L, c, H).every((v) => v > -0.0005 && v < 1.0005);
  if (!ok(C)) {
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (ok(m)) lo = m;
      else hi = m;
    }
  } else lo = C;
  return toRgb(L, lo, H).map((v) => Math.round(clamp(gam(clamp(v, 0, 1)), 0, 1) * 255));
}
const lumOf = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]),
  contrast = (a, b) => {
    const x = lumOf(a),
      y = lumOf(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
// the lightness at which this hue has exactly this contrast with another colour
function withContrast(want, C, H, other, up) {
  let lo = up ? 0.3 : 0.15,
    hi = up ? 0.97 : 0.85;
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2,
      k = contrast(fit(m, C, H), other);
    if (up ? k > want : k < want) hi = m;
    else lo = m;
  }
  return fit(up ? hi : lo, C, H);
}
const TONES = ['#257de0', '#008a17', '#ee7fac', '#f2a600', '#00b894', '#f47230', '#6a4ce2', '#ec4647'],
  TONE_NAMES = ['Blue', 'Green', 'Pink', 'Amber', 'Mint', 'Orange', 'Violet', 'Red'];
const WHITE = [255, 255, 255],
  HEALTH = { ok: [257, 1], warn: [68, 1], crit: [27, 1], off: [270, 0.12] };
// how warm the servers in view are: 0 is cool, 1 is at the limit. Whatever is closest to its own limit counts
function warmth() {
  let w = 0;
  for (const s of inScope())
    if (s.online) {
      const put = (t, cool, max) => {
        if (t !== null && t !== undefined) w = Math.max(w, (t - cool) / (max - cool));
      };
      put(s.cpu.temp, 38, cpuLimit());
      for (const g of s.gpu) put(g.temp, 38, 88);
      for (const d of s.disks) put(d.temp, 26, d.hot || 45);
    }
  return clamp(w, 0, 1);
}
// twelve steps from blue to red. They leap from green to amber: the yellows between are only drab when dark enough for white titles
const HEAT = [257, 248, 238, 226, 212, 198, 182, 166, 150, 72, 56, 40, 27];
let warm = null;
function hueNow() {
  const from = load('colourfrom', 'server'),
    accent = () => {
      const c = ACCENTS.find(([k]) => k === (html.dataset.accent || ACCENTS[0][0]))?.[1] || '#0a84ff',
        o = hueOf(c);
      return [o.h, o.c < 0.04 ? 0.12 : 1, true];
    };
  if (from === 'accent') return accent();
  if (from === 'health') return HEALTH[worst(scope)] || HEALTH.ok;
  if (from === 'heat') {
    const w = warmth();
    if (warm === null || Math.abs(w - warm) > 0.06) warm = Math.round(w * 12) / 12;
    return [HEAT[Math.round(warm * 12)], 1];
  }
  const s = scope === 'all' ? null : srv(scope);
  if (!s) return accent();
  return [hueOf(TONES[(s.tone || 0) % 8]).h, 1];
}
const PARTS = ['--mbg', '--mcell', '--accent', '--accent-ink'];
function palette([h, k, chosen], dark) {
  const page = dark ? withContrast(9.6, 0.14 * k, h, WHITE) : withContrast(4.7, 0.19 * k, h, WHITE),
    cell = dark ? fit(0.225, 0.034 * k, h) : fit(0.988, 0.008 * k, h);
  // between red and amber the accent steps back to cream or brown, so that orange and red go on meaning trouble.
  // Not when somebody chose that very accent
  const near = !chosen && (h > 350 || h < 100),
    accent = dark
      ? withContrast(near ? 12.5 : 8.2, (near ? 0.045 : 0.15) * k, h, cell, true)
      : withContrast(near ? 9.5 : 5, (near ? 0.07 : 0.2) * k, h, cell),
    css = (c) => `rgb(${c.join(' ')})`;
  return {
    '--mbg': css(page),
    '--mcell': css(cell),
    '--accent': accent.join(' '),
    '--accent-ink': contrast(accent, WHITE) >= 3 ? '#fff' : '#101014',
  };
}
let tintT,
  tinted = '';
function tint(soft) {
  if (!html.classList.contains('colourful')) {
    if (tinted) {
      tinted = '';
      PARTS.forEach((p) => html.style.removeProperty(p));
      store('tint', null);
      GLens.recap();
    }
    return;
  }
  if (!S.ok && load('tint', null)) return;
  const v = palette(hueNow(), html.classList.contains('dark')),
    key = JSON.stringify(v);
  if (key === tinted) return;
  const fade = soft && tinted && canAnimate();
  tinted = key;
  store('tint', v);
  if (fade) {
    html.classList.add('mood-fade');
    clearTimeout(tintT);
    tintT = setTimeout(() => {
      html.classList.remove('mood-fade');
      GLens.recap();
      barColour();
    }, 364);
  }
  for (const p of PARTS) html.style.setProperty(p, v[p]);
  if (!fade) {
    GLens.recap();
    barColour();
  }
}
const barColour = () => {
  if (html.classList.contains('colourful'))
    $i('meta-theme-color')?.setAttribute('content', getComputedStyle(html).getPropertyValue('--mbg').trim() || '#000000');
};

/* ============================== Speed Test ============================== */
const speedWord = (m) =>
    m === null || m === undefined
      ? ['–', '']
      : m >= 1000
        ? [(m / 1000).toFixed(m >= 9995 ? 1 : 2), 'Gbps']
        : [m >= 100 ? String(Math.round(m)) : m.toFixed(1), 'Mbps'],
  speedText = (m) => speedWord(m).join(' ').trim(),
  msText = (v) =>
    v === null || v === undefined ? '–' : v < 10 ? `${v < 0.1 ? '< 0.1' : v.toFixed(1)} ms` : `${Math.round(v)} ms`;
const DEV = (() => {
  let d = load('speeddev', '');
  if (!/^[0-9a-f]{16}$/.test(d)) {
    d = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
    store('speeddev', d);
  }
  return d;
})();
const DEVKIND = (() => {
  const u = navigator.userAgent;
  return /iPhone/.test(u)
    ? 'iPhone'
    : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)
      ? 'iPad'
      : /Macintosh/.test(u)
        ? 'Mac'
        : /Windows/.test(u)
          ? 'Windows PC'
          : /Android/.test(u)
            ? 'Android'
            : /CrOS/.test(u)
              ? 'Chromebook'
              : /Linux/.test(u)
                ? 'Linux'
                : 'Device';
})();
const BROWSER = (() => {
  const u = navigator.userAgent;
  return /Edg\//.test(u)
    ? 'Edge'
    : /Firefox|FxiOS/.test(u)
      ? 'Firefox'
      : /OPR\//.test(u)
        ? 'Opera'
        : /Chrome|CriOS/.test(u)
          ? 'Chrome'
          : /Safari|AppleWebKit/.test(u)
            ? 'Safari'
            : '';
})();
const devTile = {
  iPhone: 'phone',
  Android: 'phone',
  iPad: 'tablet',
  Mac: 'laptop',
  'Windows PC': 'laptop',
  Linux: 'laptop',
  Chromebook: 'laptop',
  Device: 'laptop',
};
let spMode = load('spmode', 'speed'),
  spServer = load('spserver', ''),
  spRun = null,
  spLive = null,
  spLast = null,
  spBook = null,
  spOpen = '',
  dialAt = 0,
  dialRaf = 0;
const spServers = () => S.servers.filter((s) => s.type !== 'api'),
  spNow = () => spServers().find((s) => s.id === spServer) || spServers().find((s) => s.id === scope) || spServers()[0],
  devName = (e) => (spBook && spBook.names[e.dev]) || e.kind;
const STOPS = [0, 10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
  dialPos = (m) => {
    const top = STOPS.length - 1;
    if (m >= STOPS[top]) return Math.min(1.02, 1 + (m - STOPS[top]) / 2e6);
    let i = 1;
    while (m > STOPS[i]) i++;
    return (i - 1 + (m - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1])) / top;
  };
/* the dial: a canvas, so that its thirty pictures a second cost the test nothing */
function drawDial() {
  const cv = $i('sp-dial'),
    w = cv.clientWidth;
  if (!w) return;
  const h = Math.round(w * 0.82),
    dpr = Math.min(3, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d'),
    cs = getComputedStyle(cv),
    col = (n) => cs.getPropertyValue(n).trim(),
    F = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
    cx = w / 2,
    cy = w * 0.47,
    R = w * 0.43,
    lw = w * 0.052,
    A0 = Math.PI * 0.8,
    A1 = Math.PI * 2.2,
    up = spLive && spLive.phase === 'up',
    both = spLive && spLive.phase === 'both';
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  g.lineWidth = lw;
  g.strokeStyle = col('--track');
  g.beginPath();
  g.arc(cx, cy, R, A0, A1);
  g.stroke();
  if (dialAt > 0.002) {
    g.strokeStyle = `rgb(${col('--accent')})`;
    g.beginPath();
    g.arc(cx, cy, R, A0, A0 + (A1 - A0) * Math.min(1, dialAt));
    g.stroke();
  }
  g.fillStyle = col('--label2');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `500 ${w * 0.042}px ${F}`;
  STOPS.forEach((m, i) => {
    const a = A0 + ((A1 - A0) * i) / (STOPS.length - 1),
      r = R - lw * 1.75;
    g.fillText(m >= 1000 ? `${m / 1000}G` : String(m), cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  });
  const shown = spLive
      ? both
        ? (spLive.down || 0) + (spLive.up || 0)
        : up
          ? spLive.up
          : spLive.phase === 'down'
            ? spLive.down
            : null
      : spLast
        ? spLast.down
        : null,
    [n, u] =
      spLive && spLive.phase === 'ping'
        ? spLive.ping != null
          ? msText(spLive.ping).split(/ (?=ms)/)
          : ['…', '']
        : speedWord(shown);
  if (!spLive && !spLast) {
    g.fillStyle = col('--label2');
    g.font = `600 ${w * 0.07}px ${F}`;
    g.fillText('Ready', cx, cy);
    GLens.liveDirty();
    return;
  }
  g.fillStyle = col('--label');
  g.font = `700 ${w * 0.155}px ${F}`;
  g.fillText(n, cx, cy + w * 0.005);
  g.fillStyle = col('--label2');
  g.font = `500 ${w * 0.056}px ${F}`;
  g.fillText(u, cx, cy + w * 0.105);
  g.font = `600 ${w * 0.056}px ${F}`;
  g.fillText(
    spLive
      ? ({ ping: 'Ping', down: 'Download', up: 'Upload', both: 'Both Ways', pause: '', start: 'Connecting' }[spLive.phase] ?? '')
      : 'Download',
    cx,
    cy - w * 0.125,
  );
  GLens.liveDirty();
}
function turnDial() {
  cancelAnimationFrame(dialRaf);
  let t = 0;
  const step = (now) => {
    if (now - t > 32) {
      t = now;
      const m = spLive
          ? (spLive.phase === 'both'
              ? (spLive.down || 0) + (spLive.up || 0)
              : spLive.phase === 'up'
                ? spLive.up
                : spLive.phase === 'down'
                  ? spLive.down
                  : 0) || 0
          : spLast
            ? spLast.down
            : 0,
        to = dialPos(m);
      dialAt = canAnimate() ? dialAt + (to - dialAt) * 0.22 : to;
      drawDial();
      if (!spLive && Math.abs(to - dialAt) < 0.002) {
        dialAt = to;
        drawDial();
        return;
      }
    }
    if (LG.screen === 'speed') dialRaf = requestAnimationFrame(step);
  };
  dialRaf = requestAnimationFrame(step);
}
const LINKS = [
  [93, 95.6, '100 Mbps'],
  [900, 960, '1 GbE'],
  [2200, 2400, '2.5 GbE'],
  [4500, 4800, '5 GbE'],
  [8800, 9950, '10 GbE'],
  [22000, 24800, '25 GbE'],
];
function verdict(e) {
  const m = Math.max(e.down, e.up),
    l = LINKS.find(([a, b]) => m >= a && m <= b),
    out = [];
  if (l) out.push(`That’s about all a ${l[2]} link can carry: its own packaging takes the rest.`);
  if (e.via)
    out.push(
      'It went through this page’s own port, which is slower. Publish port 8422 in the container’s template and open the app at its http address for the full speed.',
    );
  else if (e.busy && m > 1500)
    out.push(
      e.app === 'Firefox'
        ? 'The browser was the limit, not your network. Chrome, Edge and Safari get further than Firefox.'
        : 'The browser on this device was the limit, not your network.',
    );
  if (e.again > 1)
    out.push(`${e.again.toFixed(1)} % of the packets had to be sent again. On a cable that points to a bad cable, port or plug.`);
  return out.join(' ');
}
const bloatOf = (e) => {
    const a = [e.pingDown, e.pingUp, e.pingBoth].filter((x) => x !== null && x !== undefined);
    return a.length && e.ping !== null ? Math.max(0, Math.max(...a) - e.ping) : null;
  },
  gradeCls = (g) => (/A/.test(g) ? 'ok-t' : /B|C/.test(g) ? 'warn-t' : g ? 'bad-t' : '');
const spMeaning = {
  'A+': 'No waiting at all',
  A: 'Hardly any waiting',
  B: 'Calls and games may notice',
  C: 'Calls and games will stutter',
  D: 'Everything feels slow while something loads',
  F: 'The line is unusable while something loads',
};
function speedScreen() {
  const L = spServers(),
    s = spNow(),
    run = !!spRun;
  $i('sp-none').classList.toggle('hidden', !!s);
  $i('sp-main').classList.toggle('hidden', !s);
  if (!s) return;
  if ($i('sp-mode').querySelector('[aria-pressed="true"]')?.dataset.v !== spMode) setSeg($i('sp-mode'), spMode);
  $i('sp-mode').classList.toggle('is-disabled', run);
  $i('sp-srv').classList.toggle('hidden', L.length < 2);
  setText($i('sp-srv-t'), s.name);
  setHTML($i('sp-srv-sel'), L.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join(''));
  $i('sp-srv-sel').value = s.id;
  $i('sp-srv').classList.toggle('is-disabled', run);
  // bufferbloat is shown only for a test of it, not for a plain speed test
  const r = spLive ? spLive.so || {} : spLast || {},
    g = spMode === 'bloat' ? bloatGrade(bloatOf({ ping: null, ...r })) : '',
    cell = (t, v, c = '') => `<div class="sp-cell"><span class="row-sub">${t}</span><b class="tnum ${c}">${v}</b></div>`;
  paint(
    $i('sp-cells'),
    cell('Download', speedText(r.down)) +
      cell('Upload', speedText(r.up)) +
      cell('Ping', msText(r.ping)) +
      (spMode === 'bloat' ? cell('Bufferbloat', g || '–', gradeCls(g)) : ''),
  );
  $i('sp-cells').classList.toggle('three', spMode !== 'bloat');
  const b = $i('sp-go');
  setClass(b, run ? 'fill-btn big-btn mt-3' : 'tint-btn big-btn mt-3');
  setText(b, run ? 'Stop' : spMode === 'bloat' ? 'Test Bufferbloat' : 'Start Test');
  setText(
    $i('sp-hint'),
    run
      ? 'Keep this page open while it runs.'
      : spMode === 'bloat'
        ? 'About 40 seconds. Fills the line each way and then both ways at once, and times how long everything else has to wait.'
        : 'About 20 seconds. Several gigabytes on a fast network, so not over a mobile plan.',
  );
  const e = !run && spLast,
    B = e && e.mode === 'bloat',
    V = e ? verdict(e) : '';
  $i('sp-result').classList.toggle('hidden', !B && !V);
  if (B || V) {
    const add = (x) =>
        x === null || x === undefined || e.ping === null ? '' : `+${msText(Math.max(0, x - e.ping)).replace('< 0.1', '0')}`,
      G = bloatGrade(bloatOf(e));
    paint(
      $i('sp-result'),
      (B
        ? sec(
            'Bufferbloat',
            plain_([
              `<div class="row static" data-k="g"><span class="row-text grow"><span class="row-label">${spMeaning[G] || 'Not measured'}</span><span class="row-sub">Extra waiting while the line is busy</span></span><span class="sp-grade ${gradeCls(G)}">${G || '–'}</span></div>`,
              kv('Quiet', msText(e.ping)),
              kv('While Downloading', add(e.pingDown)),
              kv('While Uploading', add(e.pingUp)),
              kv('Both Ways at Once', add(e.pingBoth)),
              e.bothDown
                ? `<div class="row static" data-k="bw"><span class="row-label">Speed Both Ways</span><span class="row-value small tnum sp-two"><span>↓ ${speedText(e.bothDown)}</span><span>↑ ${speedText(e.bothUp)}</span></span></div>`
                : '',
            ]),
            '',
            'This is the way between this device and the server: your Wi-Fi, switches and cables. The internet line isn’t part of it.',
          )
        : '') + (V ? `<div class="card prose${B ? ' mt-3' : ''}" data-k="v">${esc(V)}</div>` : ''),
    );
  }
  $i('sp-chart-box').classList.toggle('hidden', !(spMode === 'bloat' && (run || (spLast && spLast.trace))));
  const mine = spBook ? spBook.names[DEV] || '' : '';
  if (document.activeElement !== $i('sp-name') && $i('sp-name')._v !== mine) {
    $i('sp-name').value = $i('sp-name')._v = mine;
  }
  $i('sp-name').placeholder = DEVKIND;
  const log = spBook ? spBook.log : [];
  $i('sp-log-box').classList.toggle('hidden', !log.length);
  paint(
    $i('sp-log'),
    log
      .slice(0, 60)
      .map((x) => {
        const op = spOpen === x.id,
          bl = x.mode === 'bloat',
          gr = bl ? bloatGrade(bloatOf(x)) : '';
        return `<button class="row" data-k="${x.id}" data-sp="${x.id}" aria-expanded="${op}"><span class="row-lead grow">${tile(devTile[x.kind] || 'laptop', x.dev === DEV ? 'rgb(var(--accent))' : '#8e8e93')}<span class="row-text"><span class="row-label truncate">${esc(devName(x))}</span><span class="row-sub truncate">${[L.length > 1 || x.server !== s.id ? esc(x.name) : '', day(x.at, true)].filter(Boolean).join(' · ')}</span></span></span><span class="row-trail"><span class="row-value small tnum sp-two"><span>↓ ${speedText(x.down)}</span><span>↑ ${speedText(x.up)}</span></span></span></button>${op ? `<div class="sp-more" data-k="${x.id}m">${[kv('Bufferbloat', gr), kv('Ping', msText(x.ping)), kv('Jitter', msText(x.jitter)), ...(bl ? [kv('Ping, Downloading', msText(x.pingDown)), kv('Ping, Uploading', msText(x.pingUp)), kv('Ping, Both Ways', x.pingBoth == null ? '' : msText(x.pingBoth))] : []), kv('In the Browser', x.browser == null ? '' : msText(x.browser)), kv('Sent Again', x.again == null ? '' : `${x.again.toFixed(2)} %`), kv('Data Used', x.bytes ? size(x.bytes) : ''), kv('Device', [x.kind, x.app].filter(Boolean).map(esc).join(', ')), kv('Address', esc(x.ip || ''))].join('')}<button class="row" data-sp-del="${x.id}"><span class="row-label danger">Remove This Test</span></button></div>` : ''}`;
      })
      .join(''),
  );
}
async function spLoad() {
  try {
    spBook = await call('GET', '/api/speed');
    if (LG.screen === 'speed') speedScreen();
  } catch (e) {}
}
function spChart() {
  const r = spRun,
    v = r ? r.trace() : spLast && spLast.trace;
  if (!v || !v.length || spMode !== 'bloat') return;
  const m = r ? (r.pings.length ? r.marks() : []) : spLast.steps,
    name = { ping: 'Quiet', down: 'Download', up: 'Upload', both: 'Both' };
  drawChart($i('sp-chart'), {
    series: [{ name: 'Delay', color: 'rgb(var(--accent))', step: 0.1, end: v.length * 100, v }],
    fmt: msText,
    ax: (x) => `${+x.toFixed(1)}`,
    floor: 2,
    secs: true,
    bands: m.map((x) => ({ at: x.at, name: name[x.p] || '' })),
    gap: 12,
  });
}
async function spStart() {
  if (spRun || spLive) {
    spRun && spRun.stop();
    return;
  }
  const s = spNow();
  if (!s) return;
  LG.haptic();
  spLast = null;
  spLive = { phase: 'start', so: {} };
  const bloat = spMode === 'bloat';
  let run = null;
  dialAt = 0;
  turnDial();
  speedScreen();
  setText($i('sp-go'), 'Stop');
  try {
    const k = await post('/api/speed/start', { server: s.id }),
      http = location.protocol === 'http:',
      host = k.host || location.hostname,
      q = `?k=${k.key}`,
      at = (base, via) => ({ http: base, ws: base.replace(/^http/, 'ws'), q, via }),
      ways = [];
    if (k.sim) ways.push(k.sim);
    else {
      if (http && k.port) ways.push(at(`http://${host}:${k.port}`));
      if (!k.own) ways.push(at(`${location.origin}/speed`, true));
      else if (http || /^https/.test(k.own)) ways.push(at(k.own, true));
    }
    if (!ways.length)
      throw new Error(
        'This page is open over https, and browsers don’t let it reach that server’s port. Open the app at its http address',
      );
    const way = k.sim
      ? k.sim
      : await speedWay(ways).catch(() => {
          throw new Error(`Port ${k.port || 8422} on ${s.name} doesn’t answer. Is it published in the container’s template?`);
        });
    let lastC = 0;
    run = spRun = new (k.sim ? window.SpeedSim : SpeedRun)({
      way,
      bloat,
      on: (x) => {
        const so = spLive.so;
        if (x.progress === undefined) {
          spLive = { ...spLive, ...x, down: null, up: null };
          if (x.phase === 'down') so.ping = median(run.pings.map((p) => p.net));
          speedScreen();
        } else {
          spLive = { ...spLive, ...x };
          if (x.phase === 'down') spLive.lastDown = x.down;
        }
        if (performance.now() - lastC > 450) {
          lastC = performance.now();
          spChart();
          if (LG.screen === 'speed') {
            const d = spLive.phase === 'pause' ? null : spLive;
            if (d && d.down && d.phase === 'down') so.down = d.down;
            if (d && d.up && d.phase === 'up') so.up = d.up;
            speedScreen();
          }
        }
      },
    });
    speedScreen();
    const r = await run.go();
    spRun = null;
    const e = {
      server: s.id,
      dev: DEV,
      kind: DEVKIND,
      app: BROWSER,
      mode: spMode,
      down: r.down,
      up: r.up,
      ping: r.ping,
      jitter: r.jitter,
      pingDown: bloat ? r.pingDown : null,
      pingUp: bloat ? r.pingUp : null,
      pingBoth: r.pingBoth,
      bothDown: r.bothDown,
      bothUp: r.bothUp,
      browser: r.via ? null : r.pingApp,
      again: r.again,
      bytes: r.bytes,
      busy: r.busy,
      via: r.via,
    };
    spLast = { ...e, trace: r.trace, steps: r.steps };
    spLive = null;
    LG.haptic();
    speedScreen();
    spChart();
    turnDial();
    try {
      await post('/api/speed/save', e);
    } catch (x) {
      LG.toast(`Not saved: ${x.message}`, 'warn');
    }
    spLoad();
  } catch (e) {
    spRun = null;
    spLive = null;
    if (!e.stopped) LG.toast(e.message || 'The test did not work', 'warn');
    turnDial();
    if (LG.screen === 'speed') speedScreen();
  }
  refresh();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && spRun) {
    spRun.stop();
    LG.toast('The test stopped, because the app was in the background', 'info');
  }
});

/* ============================== System Information: what Unraid calls Info, Hardware Profile, System Devices and Processes ============================== */
let sys = { id: '', d: null, p: null, err: '' },
  sysT = 0,
  sySeg = load('sysseg', 'summary'),
  psSort = load('pssort', 'cpu');
const gb = (b, k = 1024) => (b === null || b === undefined ? '–' : size(b, k)),
  use = (name, used, total, note = '') => useRow(name, '', esc(name), used, total, total ? (used / total) * 100 : null, note);
async function sysLoad() {
  const id = open_.s || (scope !== 'all' ? scope : S.servers[0]?.id);
  if (!id || LG.screen !== 'system') return;
  if (sys.id !== id) sys = { id, d: null, p: null, err: '' };
  clearTimeout(sysT);
  try {
    if (sySeg === 'processes') sys.p = await call('GET', `/api/procs?s=${encodeURIComponent(id)}`);
    else sys.d = await call('GET', `/api/system?s=${encodeURIComponent(id)}`);
    sys.err = '';
  } catch (e) {
    sys.err = e.message;
  }
  if (LG.screen !== 'system' || sys.id !== id) return;
  calm(systemScreen);
  if (!document.hidden) sysT = setTimeout(sysLoad, sySeg === 'processes' ? 4000 : 5000);
}
const loadBars = (c, eff) =>
  c && c.length
    ? `<div class="threads" style="--n:${Math.min(c.length, c.length > 32 ? 16 : c.length > 16 ? 12 : c.length > 8 ? 8 : c.length)}">${c.map((v, i) => `<div class="th ${lv(v, 90, 97)}" data-k="t${i}"><div class="th-b"><i style="height:${clamp(Math.round(v || 0), 2, 100)}%"></i></div><span>${i}${eff.includes(i) ? 'e' : ''}</span></div>`).join('')}</div>`
    : '';
const usDay = (t) => {
  const m = (t || '').match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
  return m
    ? new Date(+m[3], m[1] - 1, +m[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : t;
};
function systemScreen() {
  const s = srv(sys.id || open_.s),
    d = sys.d,
    el = $i('sy-body');
  if (!s) return;
  setText($i('sy-sub'), S.servers.length > 1 ? s.name : '');
  if ($i('sy-seg').querySelector('[aria-pressed="true"]')?.dataset.v !== sySeg) setSeg($i('sy-seg'), sySeg);
  if (sys.err) {
    paint(el, empty('info', esc(sys.err)));
    return;
  }
  if (sySeg === 'processes') {
    procScreen(el);
    return;
  }
  if (!d) {
    paint(el, '<div class="card empty">Reading…</div>');
    return;
  }
  const b = d.board,
    c = d.cpu,
    m = d.mem,
    lim = d.limited
      ? 'Unraid’s API tells only this much. A client there shows the rest.'
      : !d.full
        ? 'Some of this needs the path /host/sys in the container’s template. The update script adds it.'
        : '';
  const ch = (l) =>
      l.length ? l.map((x) => `L${x.level}${{ Data: 'd', Instruction: 'i' }[x.type] || ''} ${gb(x.bytes)}`).join(', ') : '',
    mhz = c.mhz && c.mhz.length ? `${(Math.max(...c.mhz) / 1000).toFixed(1)} GHz` : '';
  if (sySeg === 'summary')
    paint(
      el,
      [
        sec(
          'System',
          plain_([
            kv('Server', esc(b.product)),
            kv('Motherboard', esc([b.maker, b.model].filter(Boolean).join(' ')) || '–'),
            kv('Board Version', esc(b.version)),
            kv('BIOS', esc([b.bios, usDay(b.biosDate)].filter(Boolean).join(', '))),
            kv('Starts Through', d.uefi === null || d.uefi === undefined ? '' : d.uefi ? 'UEFI' : 'Legacy BIOS'),
            kv('Unraid', esc([s.sys.os, s.sys.reg].filter(Boolean).join(' '))),
            kv('Kernel', esc(d.kernel)),
            kv('Running For', s.sys.boot ? span(Date.now() - s.sys.boot, true) : ''),
            kv('Load', c.load && c.load.length ? c.load.map((x) => x.toFixed(2)).join('  ') : ''),
            kv('Threads in All', d.tasks ? d.tasks.toLocaleString('en-GB') : ''),
          ]),
        ),
        sec(
          'Processor',
          plain_([
            kv('Model', esc(c.model)),
            kv('Cores', c.cores ? `${c.sockets > 1 ? `${c.sockets} × ` : ''}${c.cores} cores, ${c.threads} threads` : ''),
            kv('Fastest Core Now', mhz),
            kv('Highest Speed', c.maxMhz ? `${(c.maxMhz / 1000).toFixed(1)} GHz` : ''),
            kv('Cache', esc(ch(c.caches.length ? c.caches : [])) || ''),
            kv('Power Plan', esc([c.governor, c.driver].filter(Boolean).join(', '))),
            kv('HVM', c.hvm === null ? '' : c.virt ? `${esc(c.virt)}, ${c.hvm ? 'on' : 'off'}` : 'Not available'),
            kv('IOMMU', c.iommu === null ? '' : c.iommu ? `On, ${plural(c.iommu, 'group')}` : 'Off'),
            kv('Microcode', esc(c.microcode)),
          ]) +
            (c.loads && c.loads.length
              ? `<div class="card pad mt-3">${loadBars(c.loads, c.eff || [])}<div class="row-sub mt-2">How busy each thread is${c.eff && c.eff.length ? '. e is an efficiency core' : ''}</div></div>`
              : ''),
          '',
          lim,
        ),
        d.net.length
          ? sec(
              'Network',
              plain_(
                d.net.map(
                  (n) =>
                    `<div class="row static" data-k="${esc(n.name)}"><span class="row-text grow"><span class="row-label truncate">${esc(n.name)}${n.speed ? ` · ${n.speed >= 1000 ? `${n.speed / 1000} Gbps` : `${n.speed} Mbps`}` : n.up ? '' : ' · no cable'}</span><span class="row-sub wrap">${[esc(n.card || ''), n.mac ? esc(n.mac) : '', n.mtu ? `MTU ${n.mtu}` : '', n.driver ? esc(n.driver) : ''].filter(Boolean).join(' · ')}</span>${n.rxTotal ? `<span class="row-sub tnum">↓ ${size(n.rxTotal)}  ↑ ${size(n.txTotal)} since the start${n.errors ? ` · <span class="warn-t">${plural(n.errors, 'error')}</span>` : ' · no errors'}</span>` : ''}</span><span class="dot ${n.up ? '' : 'idle'}"></span></div>`,
                ),
              ),
            )
          : '',
        d.fs.length
          ? sec(
              'Space on the System',
              `<div class="card overflow-hidden">${d.fs.map((f) => use(f.name, f.used, f.total)).join('')}</div>`,
              '',
              d.data && d.data.where
                ? `This app keeps its own files on ${esc(d.data.where)}${d.data.array ? ', and waits with saving while that disk sleeps' : ''}.`
                : '',
            )
          : '',
        d.cmdline ? sec('Started With', `<div class="card prose"><span class="mono">${esc(d.cmdline)}</span></div>`) : '',
      ].join(''),
    );
  else if (sySeg === 'memory') {
    const part = [
        ['Docker', m.docker, 'var(--s0)'],
        ['Virtual Machines', m.vms, 'var(--s6)'],
        ['ZFS Cache', m.arc, 'var(--s4)'],
        ['Everything Else', m.system, 'var(--s5)'],
      ].filter(([, v]) => v > 0),
      rest = Math.max(0, m.total - m.used);
    paint(
      el,
      [
        sec(
          'In Use',
          `<div class="card pad"><span class="big-name tnum">${gb(m.used)} of ${gb(m.total)}</span><div class="stackbar mt-2">${part.map(([k, v, col]) => `<i data-k="${k}" style="width:${((v / m.total) * 100).toFixed(2)}%;background:${col}"></i>`).join('')}</div><div class="legend">${part.map(([k, v, col]) => `<span data-k="${k}"><i style="--c:${col}"></i>${k} <b>${gb(v)}</b></span>`).join('')}<span data-k="free"><i style="--c:var(--track)"></i>Available <b>${gb(rest)}</b></span></div></div>`,
        ),
        sec(
          'Details',
          plain_([
            kv('Used', `${gb(m.used)} · ${pct((m.used / m.total) * 100)}`),
            kv('Available', gb(m.available)),
            kv('Completely Free', m.free === undefined ? '' : gb(m.free)),
            kv('File Cache', m.cache ? gb(m.cache) : ''),
            kv('Unraid Itself and /tmp', m.shared ? gb(m.shared) : ''),
            kv('Waiting to Be Written', m.dirty === undefined ? '' : gb(m.dirty)),
            kv('Swap', m.swapTotal ? `${gb(m.swapUsed)} of ${gb(m.swapTotal)}` : ''),
          ]),
          '',
          'Linux fills free memory with recently used files and gives it back at once, so Available is what counts.',
        ),
        m.modules && m.modules.length
          ? sec(
              'Memory Sticks',
              plain_(
                m.modules.map(
                  (x) =>
                    `<div class="row static" data-k="${esc(x.slot + x.bank)}"><span class="row-text grow"><span class="row-label truncate">${gb(x.bytes)} ${esc(x.type)}</span><span class="row-sub wrap">${[esc([x.slot, x.bank].filter(Boolean).join(', ')), esc([x.maker, x.part].filter(Boolean).join(' '))].filter(Boolean).join(' · ')}</span></span><span class="row-value small tnum">${x.speed ? `${x.speed} MT/s` : ''}</span></div>`,
                ),
              ),
              '',
              [
                m.slots ? `${m.modules.length} of ${plural(m.slots, 'slot')} used` : '',
                m.max ? `the board takes up to ${gb(m.max)}` : '',
                m.ecc ? `error correction: ${esc(m.ecc)}` : '',
              ]
                .filter(Boolean)
                .join(', ')
                .replace(/^./, (x) => x.toUpperCase()) + '.',
            )
          : lim
            ? `<div class="section-foot">${lim}</div>`
            : '',
      ].join(''),
    );
  } else
    paint(
      el,
      [
        d.pci === null
          ? empty('grid', esc(lim))
          : ['Graphics', 'Storage', 'Network', 'USB', 'Sound', 'Other']
              .map((g) => {
                const l = d.pci.filter((x) => x.group === g);
                return l.length
                  ? sec(
                      g,
                      plain_(
                        l.map(
                          (x) =>
                            `<div class="row static" data-k="${esc(x.slot)}"><span class="row-text grow"><span class="row-label wrap">${esc(x.name)}</span><span class="row-sub wrap">${[esc(x.maker), esc(x.kind), x.driver ? `driver ${esc(x.driver)}` : 'no driver'].filter(Boolean).join(' · ')}</span><span class="row-sub tnum">${[esc(x.slot), x.iommu !== null ? `IOMMU group ${x.iommu}` : '', x.link ? esc(`${x.link}${x.less ? ` (takes ${x.less})` : ''}`) : ''].filter(Boolean).join(' · ')}</span></span></div>`,
                        ),
                      ),
                      '',
                      g === 'Graphics' ? 'Graphics cards slow their link down while they rest.' : '',
                    )
                  : '';
              })
              .join(''),
        d.usb && d.usb.length
          ? sec(
              'Plugged Into USB',
              plain_(
                d.usb.map(
                  (x) =>
                    `<div class="row static" data-k="${esc(x.id)}"><span class="row-text grow"><span class="row-label truncate">${esc(x.name)}</span><span class="row-sub truncate">${[esc(x.maker), esc(x.code)].filter(Boolean).join(' · ')}</span></span><span class="row-value small tnum">${x.mbps ? (x.mbps >= 1000 ? `${x.mbps / 1000} Gbps` : `${x.mbps} Mbps`) : ''}</span></div>`,
                ),
              ),
            )
          : '',
        d.plugins && d.plugins.length ? sec('Plugins', plain_(d.plugins.map((x) => kv(esc(x.name), esc(x.version || '–'))))) : '',
      ].join(''),
    );
}
function procScreen(el) {
  const p = sys.p;
  if (!p) {
    paint(el, '<div class="card empty">Reading…</div>');
    return;
  }
  const by = psSort,
    l = [...p.list].sort((a, b) => b[by] - a[by]).slice(0, 25);
  paint(
    el,
    sec(
      'Busiest',
      plain_(
        l.map(
          (x) =>
            `<div class="row static" data-k="${x.pid}"><span class="row-text grow"><span class="row-label truncate">${esc(x.name)}</span><span class="row-sub truncate">${[x.vm ? 'Virtual machine' : esc(x.box), `PID ${x.pid}`].filter(Boolean).join(' · ')}</span></span><span class="row-value small tnum sp-two"><span>${pct(x.cpu)}</span><span>${gb(x.mem)}</span></span></div>`,
        ),
      ),
      `<label class="sort-t">${by === 'cpu' ? 'By CPU' : 'By Memory'}${icon('updown')}<select class="native-select" aria-label="Sort by" data-ps-sort><option value="cpu"${by === 'cpu' ? ' selected' : ''}>Sort by CPU</option><option value="mem"${by === 'mem' ? ' selected' : ''}>Sort by Memory</option></select></label>`,
      `${plural(p.count, 'process', 'processes')} in all. 100 % is the whole processor.`,
    ),
  );
}
