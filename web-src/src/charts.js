/* ============================== charts: SVG, so the glass sees them like the rest of the page ==============================
   drawChart(el, { series: [{ name, color, step, end, v }], fmt, min, max, limit }) draws lines over time with a finger or mouse readout.
   A value of -1 is a moment without an answer (checks). secs: counts from 0 seconds instead of telling the time; bands: [{ at, name }] parts of it; gap: how many empty readings don't break the line. */
const SVGNS = 'http://www.w3.org/2000/svg';
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)),
    n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
function drawChart(el, o) {
  el._o = o;
  const W = el.clientWidth;
  if (!W) return;
  const list = o.series.filter((s) => s.v && s.v.some((x) => x !== null)),
    H = o.h || 180,
    L = 0,
    R = 40,
    T = 8,
    B = 22,
    pw = W - L - R,
    ph = H - T - B;
  if (!list.length) {
    setHTML(el, `<div class="chart-none">${esc(o.none || 'No readings yet. They’re collected from now on.')}</div>`);
    el._p = null;
    return;
  }
  const vals = list.flatMap((s) => s.v.filter((x) => x !== null && x >= 0));
  let lo = o.min ?? 0,
    hi = o.max ?? null;
  if (hi === null) {
    const base = o.base || 1;
    hi = niceMax(Math.max(...vals, o.floor || 0) / base) * base;
  }
  if (o.fit) {
    const a = Math.min(...vals),
      b = Math.max(...vals, o.limit && o.limit - Math.max(...vals) < 12 ? o.limit : 0);
    lo = Math.max(0, Math.floor((a - 3) / 5) * 5);
    hi = Math.max(lo + 10, Math.ceil((b + 2) / 5) * 5);
  }
  const t1 = Math.max(...list.map((s) => s.end)),
    t0 = Math.min(...list.map((s) => s.end - s.v.length * s.step * 1000)),
    X = (t) => L + ((t - t0) / (t1 - t0)) * pw,
    Y = (v) => T + ph - ((clamp(v, lo, hi) - lo) / (hi - lo)) * ph,
    f1 = (n) => n.toFixed(1);
  let h = `<svg viewBox="0 0 ${W} ${H}" height="${H}" aria-hidden="true">`;
  for (let i = 0; i <= 2; i++) {
    const v = lo + ((hi - lo) * i) / 2,
      y = Math.round(Y(v)) + 0.5;
    h += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="ax" x="${W}" y="${y + 4}" text-anchor="end">${esc(o.ax ? o.ax(v) : o.fmt(v))}</text>`;
  }
  const span = (t1 - t0) / 1000,
    day = span > 90000 * 1.2,
    n = W > 460 ? 5 : 4;
  for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / (n - 1),
      d = new Date(t),
      s = o.secs
        ? `${Math.round(t / 1000)} s`
        : i === n - 1
          ? 'Now'
          : day
            ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
            : hm(t);
    h += `<text class="ax" x="${f1(X(t))}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(s)}</text>`;
  }
  (o.bands || []).forEach((b, i, l) => {
    const x = X(b.at * 1000),
      x2 = i < l.length - 1 ? X(l[i + 1].at * 1000) : W - R;
    if (i) h += `<line class="gl" x1="${f1(x)}" x2="${f1(x)}" y1="${T}" y2="${T + ph}"/>`;
    if (x2 - x > 36) h += `<text class="ax" x="${f1(x + 6)}" y="${T + 12}">${esc(b.name)}</text>`;
  });
  if (o.limit && o.limit <= hi) {
    const y = Math.round(Y(o.limit)) + 0.5;
    h += `<line class="lim" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke-dasharray="6 4"/><text class="ax" x="${L}" y="${y - 5}">${esc(o.limitName || 'Limit')} ${esc(o.fmt(o.limit))}</text>`;
  }
  for (const s of list) {
    // a line breaks where nothing was read; one missing reading in between doesn't break it
    const seg = [];
    let cur = null,
      miss = 0;
    const at = (i) => s.end - (s.v.length - i - 0.5) * s.step * 1000;
    s.v.forEach((v, i) => {
      if (v === null || v < 0) {
        if (v < 0) {
          cur = null;
          h += `<rect class="bad-x" x="${f1(X(at(i)) - 1.5)}" y="${T}" width="3" height="${ph}" rx="1.5"/>`;
        } else if (++miss > (o.gap || 1)) cur = null;
        return;
      }
      miss = 0;
      if (!cur) seg.push((cur = []));
      cur.push([X(at(i)), Y(v)]);
    });
    for (const p of seg) {
      const d = p.length === 1 ? `M${f1(p[0][0] - 1)} ${f1(p[0][1])}h2` : 'M' + p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L');
      if (list.length === 1 && p.length > 1)
        h += `<path class="ar" style="fill:${s.color}" d="${d}L${f1(p[p.length - 1][0])} ${T + ph}L${f1(p[0][0])} ${T + ph}Z"/>`;
      h += `<path class="ln" style="stroke:${s.color}" d="${d}"/>`;
    }
  }
  h += '</svg>';
  el._p = { list, X, Y, t0, t1, W, H, T, ph, L, R, o };
  if (!el._held) setHTML(el, h);
  if (!el._wired) wireChart(el);
}
function wireChart(el) {
  el._wired = true;
  const off = () => {
    el._held = false;
    el.querySelector('.tip')?.remove();
    el.querySelectorAll('.xh, .pt').forEach((x) => x.remove());
  };
  const move = (e) => {
    const p = el._p;
    if (!p) return;
    const r = el.getBoundingClientRect(),
      x = clamp(e.clientX - r.left, p.L, p.W - p.R),
      t = p.t0 + ((x - p.L) / (p.W - p.L - p.R)) * (p.t1 - p.t0),
      svg = el.querySelector('svg');
    if (!svg) return;
    const rows = [];
    let tx = null;
    el.querySelectorAll('.pt').forEach((q) => q.remove());
    for (const s of p.list) {
      const i = clamp(Math.floor((t - (s.end - s.v.length * s.step * 1000)) / (s.step * 1000)), 0, s.v.length - 1),
        v = s.v[i],
        at = s.end - (s.v.length - i - 0.5) * s.step * 1000;
      if (tx === null) tx = at;
      rows.push([s, v]);
      if (v !== null && v >= 0) {
        const c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('class', 'pt');
        c.setAttribute('cx', p.X(at));
        c.setAttribute('cy', p.Y(v));
        c.setAttribute('r', '5');
        c.style.fill = s.color;
        svg.appendChild(c);
      }
    }
    let xh = svg.querySelector('.xh');
    if (!xh) {
      xh = document.createElementNS(SVGNS, 'line');
      xh.setAttribute('class', 'xh');
      svg.insertBefore(xh, svg.querySelector('.ln'));
    }
    const px = p.X(tx);
    xh.setAttribute('x1', px);
    xh.setAttribute('x2', px);
    xh.setAttribute('y1', p.T);
    xh.setAttribute('y2', p.T + p.ph);
    let tip = el.querySelector('.tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'tip';
      el.appendChild(tip);
    }
    const w = new Date(tx),
      long = p.t1 - p.t0 > 90000000;
    tip.replaceChildren();
    const line = (color, value, name) => {
      const d = document.createElement('div');
      if (color) {
        const i = document.createElement('i');
        i.style.setProperty('--c', color);
        d.append(i);
      }
      const b = document.createElement('b'),
        s = document.createElement('span');
      b.textContent = value;
      s.textContent = name;
      if (value) d.append(b);
      d.append(s);
      tip.append(d);
    };
    rows.forEach(([s, v]) =>
      line(
        p.list.length > 1 ? s.color : '',
        v === null ? '–' : v < 0 ? 'No answer' : p.o.fmt(v, s.name),
        p.list.length > 1 ? s.name : '',
      ),
    );
    line(
      '',
      '',
      p.o.secs
        ? `${(tx / 1000).toFixed(1)} s`
        : (long ? w.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' : '') + hm(tx),
    );
    const tw = tip.offsetWidth,
      left = clamp(px + 12 + tw > p.W ? px - tw - 12 : px + 12, 0, p.W - tw);
    tip.style.transform = `translate(${Math.round(left)}px, 0px)`;
    el._held = true;
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') {
      haptic();
      move(e);
    }
  });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') off();
  });
}
window.addEventListener('resize', () => {
  clearTimeout(drawChart.t);
  drawChart.t = setTimeout(
    () =>
      $$('.chart').forEach((c) => {
        if (c._o) {
          c._h = null;
          drawChart(c, c._o);
        }
      }),
    180,
  );
});
const legend = (list, fmt) =>
  list.length < 2
    ? ''
    : `<div class="legend">${list
        .map((s) => {
          const v = [...s.v].reverse().find((x) => x !== null && x >= 0);
          return `<span><i style="--c:${s.color}"></i>${esc(s.name)} <b>${v === undefined ? '–' : esc(fmt(v, s.name))}</b></span>`;
        })
        .join('')}</div>`;
