// Adding a server: it is asked who it is before anything is saved. Used by Add a Server and by the setup page.
import { Bad } from './http.js';
import { Peer } from './peer.js';
import { UnraidApi } from './unraidapi.js';
import { tidyUrl } from './web.js';

const line = (v, max) =>
  String(v ?? '')
    .replace(/\p{Cc}/gu, '')
    .trim()
    .slice(0, max);

/**
 * b: what was typed { type: 'peer' | 'api', url, key, name }. here: the servers there are already, as the page sees them. code: this app's own.
 * Answers with { type, name, host, url, key, pin, uid }, or throws why not, with the field it's about in "at".
 */
export async function meet(b, { here, code }) {
  const no = (at, why) => Object.assign(new Bad(why), { at });
  const type = b.type,
    key = line(b.key, 4000).replace(/\s+/g, '');
  if (type !== 'peer' && type !== 'api') throw no('type', 'Choose how to connect');
  let url;
  try {
    url = tidyUrl(b.url, type === 'peer' ? 8421 : 0);
  } catch (e) {
    throw no('url', e.message);
  }
  if (!key) throw no('key', type === 'peer' ? 'Type the code' : 'Paste the API key');
  // The same code on two servers is fine: somebody may have typed this one's into the other's template. Only when it's refused there is it the likely mistake
  const own = (e) =>
    key === code && /code/i.test(e.message)
      ? new Error('That server has another code. The one you typed is from the server this app runs on')
      : e;
  let p;
  try {
    if (type === 'api') p = await UnraidApi.probe(url, key);
    else
      try {
        p = await Peer.probe(url, key);
      } catch (e) {
        // no port typed: the older data container's, then the app's own
        const full = tidyUrl(b.url, 8420);
        if (!e.noAnswer || full === url) throw own(e);
        try {
          p = await Peer.probe(full, key);
          url = full;
        } catch (x) {
          throw x.noAnswer ? e : own(x);
        }
      }
  } catch (e) {
    if (e.constructor !== Error) throw e; // a fault in here: that goes to the log
    throw no(/code|key/i.test(e.message) ? 'key' : 'url', e.message);
  }
  const at = p.url || url;
  // the same server at another address or with another code, for instance after its container was replaced: a new way to it, not a second one
  const moved = here.find((s) => s.type !== 'local' && p.uid && s.sys.uid === p.uid && (s.url !== at || s.reach === 'offline'));
  const m = { type, name: line(b.name, 60), host: p.name, url: at, key, pin: p.pin || '', uid: p.uid || '' };
  if (moved) return { ...m, same: moved.id };
  const twin = p.uid && here.find((s) => s.sys.uid === p.uid);
  if (here.some((s) => s.url === at)) throw no('url', 'That server is already here');
  if (twin)
    throw no(
      'url',
      twin.type === 'local'
        ? 'That’s the server this app runs on. It’s already here'
        : `That server is already here as ${twin.name}`,
    );
  return m;
}
