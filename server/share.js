// Hands this server's readings to an Unraid Monitor on another one, for its code. The full app and the data container both use it.
import { Bad, Limit, Tries, caller, json, same } from './http.js';

export function sharer({ code, reader, about, control, onWatch }) {
  const tries = new Tries(20, 60000);
  const limit = new Limit(300, 10);
  const id = (v) => String(v ?? '').slice(0, 200);
  const routes = {
    'GET /peer/state': (q) => {
      if (q.get('watch')) onWatch();
      return { ...reader().snapshot(), ...about(), control };
    },
    // without the code, which the data container prints in its own log
    'GET /peer/logs': async (q) => ({
      lines: (await reader().logs(id(q.get('id')))).map((l) => ({ ...l, m: l.m.replaceAll(code(), '••••••••') })),
    }),
    'POST /peer/action': async (q, b) => {
      if (!control) throw new Bad('Starting and stopping is turned off on that server', 403);
      await reader().act(b.kind, id(b.id), String(b.what));
      return { ok: true };
    },
    'POST /peer/updates': async () => {
      reader().checkUpdates();
      return { ok: true };
    },
    'GET /peer/system': () => reader().system(),
    'GET /peer/procs': () => reader().procs(),
    'POST /peer/speed': () => reader().speed(),
  };
  return async (req, url) => {
    const who = caller(req);
    limit.check(who);
    if (tries.blocked(who)) throw new Bad('Too many tries', 429);
    if (!same((req.headers.authorization || '').replace(/^Bearer /, ''), code())) {
      tries.wrong(who);
      throw new Bad('Wrong code', 401);
    }
    const route = `${req.method} ${url.pathname}`;
    if (!Object.hasOwn(routes, route)) throw new Bad('Not found', 404);
    return routes[route](url.searchParams, req.method === 'GET' ? null : await json(req));
  };
}
