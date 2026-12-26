// Another server that runs this app too, as a client or a main one, or the older data container: it reads everything there and hands it over for its code.
import { Reach } from './reach.js';
import { shape, shapeLines, shapeProcs, shapeSystem } from './shape.js';
import { request } from './web.js';

export class Peer {
  constructor(cfg) {
    this.cfg = cfg;
    this.last = null;
    this.reach = new Reach();
    this.error = '';
  }
  h() {
    return { Authorization: `Bearer ${this.cfg.key}` };
  }
  async ask(path, opt = {}) {
    const r = await request(this.cfg.url + path, {
      ...opt,
      headers: { ...this.h(), ...(opt.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      pin: this.cfg.pin || '',
    });
    if (r.status === 401)
      throw Object.assign(new Error('That server has a different code now. It’s on its page, or in its container’s log'), {
        final: true,
      });
    if (r.status >= 400) throw new Error(String(r.json?.error || `Error ${r.status}`).slice(0, 300));
    return r;
  }
  start(watched) {
    this.watched = watched;
    const loop = async () => {
      await this.poll();
      if (!this.gone) this.t = setTimeout(loop, watched() ? 5000 : 20000);
    };
    return loop();
  }
  stop() {
    this.gone = true;
    clearTimeout(this.t);
  }
  async poll() {
    try {
      const r = await this.ask('/peer/state' + (this.watched && this.watched() ? '?watch=1' : ''), { timeout: 8000 });
      if (!r.json || !r.json.sys) throw new Error('That isn’t Unraid Monitor');
      const now = shape(r.json);
      this.error = now.error;
      if (now.online || !this.last) this.last = now;
      if (now.online) this.reach.good();
      else this.reach.bad();
    } catch (e) {
      this.error = e.message;
      this.reach.bad(e.final || e.code === 'CERT');
    }
  }
  snapshot() {
    return { ...(this.last || shape({})), error: this.error };
  }
  async logs(id) {
    return shapeLines((await this.ask('/peer/logs?id=' + encodeURIComponent(id), { timeout: 20000 })).json?.lines);
  }
  async act(kind, id, what) {
    await this.ask('/peer/action', { method: 'POST', body: { kind, id, what }, timeout: 95000 });
    setTimeout(() => this.poll(), 1500);
  }
  async system() {
    return shapeSystem((await this.extra('/peer/system')).json);
  }
  async procs() {
    return shapeProcs((await this.extra('/peer/procs')).json);
  }
  async speed() {
    const { key, port } = (await this.extra('/peer/speed', { method: 'POST', body: {} })).json || {};
    if (!/^[0-9a-f]{32}$/.test(key)) throw new Error('That server could not start a speed test');
    const u = new URL(this.cfg.url);
    return { key, port: Number.isInteger(port) ? port : null, host: u.hostname, own: `${u.origin}/speed` };
  }
  async extra(p, o = {}) {
    try {
      return await this.ask(p, { timeout: 20000, ...o });
    } catch (e) {
      throw e.message === 'Not found' ? new Error('Update Unraid Monitor on that server to the same version first') : e;
    }
  }
  async checkUpdates() {
    await this.ask('/peer/updates', { method: 'POST', body: {} });
  }
  static async probe(url, key) {
    let r;
    try {
      r = await request(url + '/peer/state', { headers: { Authorization: `Bearer ${key}` }, pin: 'ask', timeout: 10000 });
    } catch (e) {
      throw Object.assign(e, { noAnswer: true });
    }
    if (r.status === 401)
      throw new Error('That code isn’t right. It’s on Unraid Monitor’s page on that server, or in its container’s log');
    if (r.status !== 200 || !r.json || !r.json.sys)
      throw Object.assign(new Error('Unraid Monitor isn’t running at that address'), { noAnswer: true });
    const { sys } = shape(r.json);
    return { name: sys.host || 'Server', pin: r.cert, uid: sys.uid };
  }
}
