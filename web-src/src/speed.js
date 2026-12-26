/* ============================== speed test: the measuring itself ==============================
   Every connection has a worker of its own, so the page stays smooth and no thread waits for another.
   Down: counted here, as it arrives. Up: counted by the server, as it arrives there. Nothing is estimated and nothing is added for headers.
   Two ways to download take turns on very fast links, since browsers differ in which one they are quicker at.
   Delay: small messages all through the test, timed by the server's kernel (net) and through the browser (app). See speed/speed.c */
function speedWorker() {
  let n = 0,
    last = 0;
  const tell = () => {
    const t = performance.now();
    if (t - last > 40) {
      last = t;
      postMessage({ n, t: performance.timeOrigin + t });
    }
  };
  const down = {
    xhr(url) {
      return new Promise((ok, no) => {
        const x = new XMLHttpRequest();
        let got = 0;
        x.open('GET', url + '&n=64000000');
        x.responseType = 'arraybuffer';
        x.onprogress = (e) => {
          n += e.loaded - got;
          got = e.loaded;
          tell();
        };
        x.onload = () => {
          n += x.response.byteLength - got;
          tell();
          ok();
        };
        x.onerror = () => no(new Error('broke off'));
        x.send();
      });
    },
    async stream(url) {
      const r = await fetch(url, { cache: 'no-store' }),
        rd = r.body.getReader();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        n += value.length;
        tell();
      }
    },
  };
  const pinger = (url) => {
    const ws = new WebSocket(url);
    let left = 0,
      prev = null,
      sent = 0;
    const go = () => {
      left = 5;
      prev = null;
      sent = performance.now();
      ws.send('p');
    };
    ws.onopen = go;
    ws.onerror = () => postMessage({ err: 'ws' });
    ws.onclose = () => postMessage({ err: 'ws' });
    ws.onmessage = (e) => {
      left--;
      if (left > 0) ws.send('p');
      const v = e.data.trim().split(' ').map(Number),
        app = prev === null ? null : (v[1] - prev) / 1000;
      prev = v[1];
      postMessage({ up: v[0], us: v[1], sent: v[2], again: v[3], net: v[4] / 1000, min: v[5] / 1000, app });
      if (left <= 0) {
        const took = performance.now() - sent;
        setTimeout(go, took > 60 ? 0 : 20);
      }
    };
  };
  self.onmessage = async (e) => {
    const m = e.data;
    if (m.do === 'ping') return pinger(m.url);
    if (m.do === 'down') {
      for (;;) {
        const a = n;
        try {
          await down[m.how](m.url);
        } catch (x) {
          if (n === a) {
            if (m.how === 'stream') m.how = 'xhr';
            else {
              postMessage({ err: String(x.message || x) });
              return;
            }
          }
        }
      }
    }
    if (m.do === 'up') {
      let size = 1 << 20;
      for (let bad = 0; ;) {
        const t = performance.now(),
          body = m.blob.slice(0, size);
        try {
          const r = await fetch(m.url, { method: 'POST', body, cache: 'no-store' });
          if (!r.ok) throw new Error('refused');
          await r.text();
          bad = 0;
        } catch (x) {
          if (++bad > 3) {
            postMessage({ err: String(x.message || x) });
            return;
          }
          size = 1 << 20;
          continue;
        }
        const ms = performance.now() - t;
        if (ms < 350 && size < m.blob.size) size = Math.min(m.blob.size, size * 2);
        else if (ms > 2500 && size > 262144) size >>= 1;
      }
    }
  };
}
const median = (a) => {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y),
      m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  },
  part = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : null);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* what the test can reach the server by: its own port, or the way round through the page's */
async function speedWay(list) {
  let why = null;
  for (const w of list) {
    const c = new AbortController(),
      t = setTimeout(() => c.abort(), 2500);
    try {
      const r = await fetch(`${w.http}/hello${w.q}`, { cache: 'no-store', signal: c.signal });
      if (r.ok && (await r.text()) === 'speed') return w;
      why = new Error('Something else answers on that port');
    } catch (e) {
      why = e;
    } finally {
      clearTimeout(t);
    }
  }
  throw why || new Error('No way to that server');
}
class SpeedRun {
  constructor({ way, bloat, on }) {
    this.w = way;
    this.bloat = !!bloat;
    this.on = on || (() => {});
    this.workers = [];
    this.pings = [];
    this.c = Math.floor(Math.random() * 64);
    this.streams = 6;
    this.over = false;
    this.phase = '';
    this.steps = [];
    this.how = 'stream';
  }
  url(p, ws) {
    return `${ws ? this.w.ws : this.w.http}/${p}${this.w.q}&c=${this.c}`;
  }
  worker(msg, on) {
    const w = new Worker((SpeedRun.src ||= URL.createObjectURL(new Blob([`(${speedWorker})()`], { type: 'text/javascript' }))));
    w.onmessage = (e) => on(e.data, w);
    w.onerror = () => on({ err: 'worker' }, w);
    w.postMessage(msg);
    this.workers.push(w);
    return w;
  }
  end(list) {
    for (const w of list) {
      w.terminate();
      this.workers = this.workers.filter((x) => x !== w);
    }
  }
  stop() {
    this.over = true;
    this.end([...this.workers]);
  }
  check() {
    if (this.over) throw Object.assign(new Error('Stopped'), { stopped: true });
    if (this.failed) throw this.failed;
  }
  async sleep(ms) {
    const e = performance.now() + ms;
    while (performance.now() < e) {
      this.check();
      await wait(Math.min(50, e - performance.now()));
    }
  }
  async go() {
    try {
      this.t0 = performance.now();
      this.step('ping');
      let first;
      const open = new Promise((ok, no) => {
        first = ok;
        setTimeout(() => no(new Error('The server doesn’t answer the ping')), 4000);
      });
      this.worker({ do: 'ping', url: this.url('ping', true) }, (m) => {
        if (m.err) {
          this.pingLost = true;
          if (!this.pings.length) first(false);
          return;
        }
        first(true);
        if (this.w.via) {
          m.net = m.app;
          m.min = null;
          if (m.net === null) return;
        }
        m.t = performance.now();
        m.phase = this.phase;
        this.pings.push(m);
        this.lastPing = m;
      });
      if (!(await open)) throw new Error('The server doesn’t answer the ping');
      await this.sleep(this.bloat ? 3000 : 1500);
      const out = { idle: this.delay('ping') };
      out.down = await this.load('down', ['down']);
      out.up = await this.load('up', ['up']);
      if (this.bloat) out.both = await this.load('both', ['down', 'up']);
      this.stop();
      this.over = false;
      return this.result(out);
    } catch (e) {
      this.end([...this.workers]);
      throw e;
    }
  }
  step(p) {
    this.phase = p;
    this.steps.push({ p, t: performance.now() });
    this.on({ phase: p });
  }
  /* the first part of every phase only gets things going: connections speed up, the browser wakes its threads */
  delay(phase, from = 300) {
    const s = this.pings.filter((p) => p.phase === phase),
      a = s.length ? s[0].t + from : 0,
      x = s.filter((p) => p.t >= a),
      net = x.map((p) => p.net),
      app = x.map((p) => p.app).filter((v) => v !== null),
      d = [];
    for (let i = 1; i < app.length; i++) d.push(Math.abs(app[i] - app[i - 1]));
    return {
      net: median(net),
      app: median(app),
      high: part(net, 0.95),
      highApp: part(app, 0.95),
      jitter: d.length ? d.reduce((q, v) => q + v, 0) / d.length : null,
      min: s.length ? s[s.length - 1].min : null,
      n: x.length,
    };
  }
  async load(phase, ways) {
    // let what is still under way arrive first, so the last phase doesn't count in this one
    const calm = performance.now();
    this.step('pause');
    while (performance.now() - calm < 1500) {
      await this.sleep(100);
      if (this.lastPing && performance.now() - this.lastPing.t < 90 && performance.now() - calm > 350) break;
    }
    this.step(phase);
    const RAMP = 1500,
      LONG = this.bloat ? 8000 : 7000,
      list = [],
      got = new Map();
    let bytes = 0,
      start = performance.now();
    const fail = (m) => {
      this.failed = new Error(
        m.err === 'worker' ? 'This browser can’t run the test' : 'The connection broke off during the test',
      );
    };
    const downs = () => {
      const l = [];
      for (let i = 0; i < (ways.length > 1 ? 3 : this.streams); i++)
        l.push(
          this.worker({ do: 'down', how: this.how, url: this.url('down') }, (m, w) => {
            if (m.err) return fail(m);
            const g = got.get(w) || { n: 0, l: [] };
            bytes += m.n - g.n;
            g.n = m.n;
            g.l.push(m);
            got.set(w, g);
          }),
        );
      list.push(...l);
      return l;
    };
    let now_ = ways.includes('down') ? downs() : [];
    if (ways.includes('up')) {
      const blob = (this.blob ||= noise(16 << 20));
      for (let i = 0; i < (ways.length > 1 ? 3 : this.streams); i++)
        list.push(
          this.worker({ do: 'up', blob, url: this.url('up') }, (m) => {
            if (m.err) fail(m);
          }),
        );
    }
    const marks = [],
      tick = (early) => {
        const now = performance.now(),
          p = this.lastPing;
        marks.push({ t: now, down: bytes, up: p ? p.up : 0, us: p ? p.us : 0 });
        const k = marks.length - 1,
          at = (ms) => {
            for (let i = k; i >= 0; i--) if (now - marks[i].t >= ms) return marks[i];
            return marks[0];
          },
          a = at(700),
          rate = (way) =>
            way === 'down'
              ? now - a.t > 80
                ? ((bytes - a.down) * 8) / (now - a.t) / 1000
                : 0
              : p && p.us > a.us
                ? ((p.up - a.up) * 8) / (p.us - a.us)
                : 0;
        this.on({
          phase,
          progress: early ? 0 : Math.min(1, (now - start) / (RAMP + LONG)),
          down: ways.includes('down') ? rate('down') : null,
          up: ways.includes('up') ? rate('up') : null,
          ping: p ? p.net : null,
          app: p ? p.app : null,
          t: now - this.t0,
        });
      };
    if (phase === 'down' && !this.tried) {
      // more than 2 Gbps: the browser may be the slower part, so see which way it is quicker at
      this.tried = true;
      const run = async (ms) => {
        let a = null;
        const t0 = performance.now();
        while (performance.now() - t0 < ms) {
          await this.sleep(100);
          tick(true);
          if (!a && performance.now() - t0 >= ms / 2) a = { b: bytes, t: performance.now() };
        }
        return ((bytes - a.b) * 8) / (performance.now() - a.t) / 1000;
      };
      const one = await run(1200);
      if (one > 2000) {
        this.end(now_);
        this.how = 'xhr';
        now_ = downs();
        const two = await run(1400);
        if (two < one * 1.08) {
          this.end(now_);
          this.how = 'stream';
          downs();
        }
      }
      start = performance.now();
    }
    let from = null;
    while (performance.now() - start < RAMP + LONG) {
      await this.sleep(100);
      tick();
      if (!from && performance.now() - start >= RAMP) from = marks[marks.length - 1];
    }
    const end = marks[marks.length - 1],
      res = {};
    if (ways.includes('down')) res.down = this.sum(got, from.t, end.t) || ((end.down - from.down) * 8) / (end.t - from.t) / 1000;
    if (ways.includes('up')) res.up = end.us > from.us ? ((end.up - from.up) * 8) / (end.us - from.us) : 0;
    this.used = (this.used || 0) + (ways.includes('down') ? bytes : 0) + (ways.includes('up') ? end.up - marks[0].up : 0);
    res.delay = this.delay(phase, RAMP);
    this.end(list);
    return res;
  }
  /* every connection by its own thread's clock, so it doesn't matter when its messages got here */
  sum(got, a, b) {
    a += performance.timeOrigin;
    b += performance.timeOrigin;
    let all = 0;
    for (const { l } of got.values()) {
      const x = l.filter((m) => m.t >= a && m.t <= b),
        p = x[0],
        q = x[x.length - 1];
      if (x.length > 5) all += ((q.n - p.n) * 8) / (q.t - p.t) / 1000;
      else if (l.length && l[l.length - 1].t > a) return 0;
    }
    return all;
  }
  result(o) {
    const p = this.lastPing,
      idle = o.idle,
      add = (x) => (x && x.delay.net !== null ? Math.max(0, x.delay.net - idle.net) : null);
    return {
      how: this.how,
      busy: !this.w.via && Math.max(o.down.delay.app - o.down.delay.net, o.up.delay.app - o.up.delay.net) > 8,
      via: !!this.w.via,
      down: o.down.down,
      up: o.up.up,
      ping: idle.net,
      pingApp: idle.app,
      best: idle.min,
      jitter: idle.jitter,
      pingDown: o.down.delay.net,
      pingUp: o.up.delay.net,
      pingBoth: o.both ? o.both.delay.net : null,
      highDown: o.down.delay.high,
      highUp: o.up.delay.high,
      highBoth: o.both ? o.both.delay.high : null,
      bothDown: o.both ? o.both.down : null,
      bothUp: o.both ? o.both.up : null,
      bloat: Math.max(...[add(o.down), add(o.up), add(o.both)].filter((x) => x !== null)),
      again: p && p.sent ? (p.again / p.sent) * 100 : null,
      bytes: this.used,
      trace: this.trace(),
      steps: this.marks(),
      raw: o,
    };
  }
  marks() {
    const t0 = this.pings[0].t;
    return this.steps.filter((x) => x.p !== 'pause').map((x) => ({ p: x.p, at: Math.max(0, (x.t - t0) / 1000) }));
  }
  /* the delay all through the test, in steps of 100 ms, for the chart */
  trace() {
    const a = this.pings;
    if (!a.length) return [];
    const t0 = a[0].t,
      out = [];
    for (const p of a) {
      const i = Math.floor((p.t - t0) / 100);
      (out[i] ||= []).push(p.net);
    }
    const v = [];
    for (let i = 0; i < out.length; i++) v.push(out[i] ? Math.round(Math.max(...out[i]) * 100) / 100 : null);
    return v;
  }
}
/* bytes that can't be made smaller on the way */
function noise(size) {
  const one = new Uint8Array(1 << 20);
  for (let i = 0; i < one.length; i += 65536) crypto.getRandomValues(one.subarray(i, i + 65536));
  return new Blob(Array(size >> 20).fill(one));
}
/* how much longer everything takes while the line is busy. The same steps as the well-known bufferbloat tests */
const bloatGrade = (ms) =>
  ms === null || ms === undefined ? '' : ms < 5 ? 'A+' : ms < 30 ? 'A' : ms < 60 ? 'B' : ms < 200 ? 'C' : ms < 400 ? 'D' : 'F';
