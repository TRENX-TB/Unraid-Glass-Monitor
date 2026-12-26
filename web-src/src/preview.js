/* ============================== PREVIEW ONLY: Demo Mode without a server, in front of the app's own code (build.mjs --preview) ============================== */
(function () {
  /* the speed test here only acts: no server, no traffic */
  window.SpeedSim = class {
    constructor({ bloat, on }) {
      this.bloat = bloat;
      this.on = on;
      this.pings = [];
      this.t = 0;
      this.st = [];
      this.over = false;
    }
    stop() {
      this.over = true;
    }
    marks() {
      return this.st;
    }
    trace() {
      return this.v || [];
    }
    async go() {
      this.v = [];
      const T = { down: 9380, up: 9410, both: 0 },
        D = { ping: 0.21, down: 1.4, up: 0.9, both: 2.3 },
        P = [['ping', 1.6], ['down', 5], ['up', 5], ...(this.bloat ? [['both', 5]] : [])],
        t0 = Date.now(),
        jig = (a) => 1 + (Math.random() - 0.5) * a;
      for (const [p, secs] of P) {
        this.st.push({ p, at: (Date.now() - t0) / 1000 });
        this.on({ phase: p });
        const s = Date.now();
        while (Date.now() - s < secs * 1000) {
          await new Promise((r) => setTimeout(r, 100));
          if (this.over) throw Object.assign(new Error('Stopped'), { stopped: true });
          const k = Math.min(1, (Date.now() - s) / 1200),
            net = D[p] * jig(0.5) * (p === 'ping' ? 1 : 0.4 + 0.6 * k);
          while (this.v.length < (Date.now() - t0) / 100) this.v.push(Math.round(net * 100) / 100);
          this.pings.push({ net, phase: p, t: performance.now() });
          this.on({
            phase: p,
            progress: (Date.now() - s) / secs / 1000,
            down: p === 'down' ? T.down * k * jig(0.01) : p === 'both' ? 7900 * k * jig(0.02) : null,
            up: p === 'up' ? T.up * k * jig(0.01) : p === 'both' ? 7600 * k * jig(0.02) : null,
            ping: net,
          });
        }
      }
      return {
        down: 9382,
        up: 9411,
        ping: 0.21,
        pingApp: 0.5,
        best: 0.18,
        jitter: 0.04,
        pingDown: 1.42,
        pingUp: 0.93,
        pingBoth: this.bloat ? 2.3 : null,
        bothDown: this.bloat ? 7912 : null,
        bothUp: this.bloat ? 7630 : null,
        again: 0.002,
        bytes: 1.31e10,
        busy: false,
        via: false,
        trace: this.v,
        steps: this.st,
      };
    }
  };
  const API = pretend('PREVIEW');
  const real = window.fetch.bind(window);
  window.__sent = [];
  window.fetch = async (u, o = {}) => {
    const url = new URL(u, 'http://x');
    if (!url.pathname.startsWith('/api/')) return real(u, o);
    if (o.method === 'POST') window.__sent.push([url.pathname, JSON.parse(o.body || '{}')]);
    await new Promise((r) => setTimeout(r, 60));
    const f = API[url.pathname];
    let s = 200,
      d;
    try {
      if (!f) throw new Error('Not in the preview');
      d = f(o.method === 'POST' ? JSON.parse(o.body || '{}') : url.searchParams) || { ok: true };
    } catch (e) {
      s = 400;
      d = { error: e.message };
    }
    return new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } });
  };
})();
