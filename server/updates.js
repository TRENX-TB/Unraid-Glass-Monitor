// Is there a newer version? Reads two public files of the project on GitHub: package.json for the version and CHANGELOG.md for what's new
// (entries that start with "## 1.2.3"). Nothing is sent but the request itself, nothing is downloaded to run, and the app never updates
// itself. What comes back isn't trusted: one fixed address, no redirects, a size limit, a strict version number, plain text.
const DAY = 24 * 3600e3,
  AGAIN = 60e3; // by itself once a day, by hand at most once a minute
const VERSION = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/;

export function newer(a, b) {
  const x = VERSION.exec(a),
    y = VERSION.exec(b);
  if (!x || !y) return false;
  for (let i = 1; i < 4; i++) if (x[i] !== y[i]) return Number(x[i]) > Number(y[i]);
  return false;
}

/** The entries of a changelog that are newer than this version, without its markdown. */
export const notesFrom = (text, current) =>
  text
    .split(/^## /m)
    .slice(1)
    .filter((s) => newer(s.split('\n')[0].trim(), current))
    .map((s) => s.trim())
    .join('\n\n')
    .replace(/\*\*|`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#+ /gm, '')
    .replace(/\n {2,}/g, ' ')
    .slice(0, 4000);

export class Updates {
  /** repo: "owner/name". base is only another address in the tests. */
  constructor({ repo, current, enabled, base = `https://raw.githubusercontent.com/${repo}/main` }) {
    Object.assign(this, { repo, current, enabled, base });
    this.last = { latest: null, notes: '', at: 0, error: '', missing: false };
    this.running = null;
  }
  async read(file, max) {
    const r = await fetch(`${this.base}/${file}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(10e3),
      headers: { 'User-Agent': 'unraid-monitor' },
    });
    if (r.status === 404) throw Object.assign(new Error('There’s no public version on GitHub yet'), { missing: true });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const parts = [];
    let size = 0;
    for await (const d of r.body) {
      size += d.length;
      if (size > max) throw new Error('GitHub sent more than expected');
      parts.push(d);
    }
    return Buffer.concat(parts).toString('utf8');
  }
  async look() {
    try {
      const { version } = JSON.parse(await this.read('package.json', 64e3)) || {};
      if (!VERSION.test(version)) throw new Error('GitHub sent no version number');
      const notes = newer(version, this.current)
        ? notesFrom(await this.read('CHANGELOG.md', 512e3).catch(() => ''), this.current)
        : '';
      this.last = { latest: version, notes, at: Date.now(), error: '', missing: false };
    } catch (e) {
      const error =
        e.name === 'TimeoutError' || e.message === 'fetch failed'
          ? 'Couldn’t reach GitHub'
          : e instanceof SyntaxError
            ? 'GitHub sent something unexpected'
            : e.message;
      this.last = { ...this.last, at: Date.now(), error, missing: !!e.missing };
    }
  }
  status() {
    const { latest } = this.last;
    return { current: this.current, ...this.last, newer: newer(latest, this.current), auto: this.enabled(), repo: this.repo };
  }
  async check() {
    if (!this.running && Date.now() - this.last.at > AGAIN)
      this.running = this.look().finally(() => {
        this.running = null;
      });
    await this.running;
    return this.status();
  }
  start() {
    const tick = () => {
      if (this.enabled() && Date.now() - this.last.at > DAY - 3600e3) this.check();
    };
    setTimeout(tick, 60e3).unref();
    setInterval(tick, 3600e3).unref();
  }
}
