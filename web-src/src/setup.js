/* ------------------------------ what this app asks on its first start (the steps for wizard.js) ------------------------------
   Welcome, the servers, how it looks, Ready. Nothing is saved until the last button, and then all of it at once. */
Object.assign(ICONS, {
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  upload: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14',
});

/* the rows a step is built from */
const mirror = (sel) => {
  const v = sel.closest('.row')?.querySelector('.row-value');
  if (v && sel.selectedIndex >= 0) setText(v, sel.options[sel.selectedIndex].text);
};
const wizField = (label, path, value, attrs = '') =>
  `<div class="row block"><label class="row-label" for="f-${path}">${esc(label)}</label><input class="field" id="f-${path}" data-bind="${path}" value="${esc(value ?? '')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${attrs}></div>`;
const wizSwitch = (path, on, ic, color, label, sub) =>
  `<button class="row" data-flip="${path}"><span class="row-lead">${tile(ic, color)}<span class="row-text"><span class="row-label">${esc(label)}</span><span class="row-sub">${esc(sub)}</span></span></span><span class="switch" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}"><span class="knob"></span></span></button>`;
const wizSelect = (label, path, value, options) =>
  `<label class="row"><span class="row-lead grow"><span class="row-text"><span class="row-label truncate">${esc(label)}</span><span class="row-sub row-value truncate"></span></span></span><span class="row-trail">${icon('updown', 'chev')}</span><select class="native-select" data-bind="${path}" data-redraw aria-label="${esc(label)}">${options.map(([v, t]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const wizStatic = (lead, label, sub, end = '') =>
  `<div class="row static"><span class="row-lead grow">${lead}<span class="row-text"><span class="row-label truncate">${esc(label)}</span><span class="row-sub">${esc(sub)}</span></span></span>${end}</div>`;
const wizPart = (title, body, foot = '', button = '') =>
  `<div><div class="section-label"><span>${esc(title)}</span>${button}</div><div class="card overflow-hidden iconed">${body}</div>${foot ? `<div class="section-foot">${foot}</div>` : ''}</div>`;

/* A backup is only read here to be sent to the app's own server, which checks all of it. Settings uses this too. */
async function importBackup(file) {
  if (file.size > 32 * 1024 * 1024) throw new Error('That file is too big to be a backup');
  const data = await file
    .text()
    .then(JSON.parse, () => null)
    .catch(() => null);
  if (!data) throw new Error('That isn’t a backup file');
  return post('/api/backup', data);
}

/* S holds the server's first answer: the servers that are there already, and how far the setup is */
function startSetup() {
  const mine = S.servers.find((s) => s.type === 'local'),
    named = (s) => (s.name === s.sys.host ? '' : s.name),
    WAYS = { peer: 'Unraid Monitor', api: 'API Key' };
  const data = {
    demo: false,
    role: S.role || 'main',
    names: Object.fromEntries(S.servers.map((s) => [s.id, named(s)])),
    add: [], // { name, type, url, key, ok: what was typed when the server last answered, host: its own name }
    unit: S.unit,
  };
  let found = null; // what the search came back with
  const typed = (x) => JSON.stringify([x.type, x.url.trim(), x.key.trim()]),
    called = (x) => x.name.trim() || x.host || x.url.trim(),
    waits = () => S.waiting.filter((n, i) => !data.add.some((x) => x.from === i)), // named in a backup, code not typed yet
    fresh = () => (found || []).filter((f) => !data.add.some((x) => x.url === f.address));

  const welcome = {
    id: 'welcome',
    title: 'Welcome',
    text: 'All your Unraid servers on one page: temperatures, disks, containers, VMs and what needs you. It takes a minute to set up.',
    body: (
      d,
    ) => `<div><div class="card overflow-hidden iconed">${wizSwitch('demo', d.demo, 'star', '#ff9f0a', 'Demo Mode', 'Try it with pretend servers')}</div><div class="section-foot">${d.demo ? 'You can add your own servers later: turn this off in Settings.' : 'Leave this off to see your own servers.'}</div></div>
      ${d.demo ? '' : `<div class="card overflow-hidden iconed"><label class="row"><span class="row-lead">${tile('upload', '#0a84ff')}<span class="row-text"><span class="row-label">Import a Backup</span><span class="row-sub">Made with Export Backup in this app</span></span></span><span class="row-trail">${chev}</span><input class="native-select" type="file" data-file="restore" accept=".json,application/json" aria-label="Import a Backup"></label></div>`}
      ${S.setup.again ? '<button class="fill-btn big-btn" data-run="cancel">Leave Everything as It Is</button>' : ''}`,
    actions: {
      async cancel() {
        await post('/api/setup', { cancel: true });
        toStart();
      },
      async restore(file) {
        const r = await importBackup(file);
        LG.toast(r.waiting.length ? 'Imported. Your other servers need their codes again' : 'Backup imported', 'ok');
        Object.assign(S, await call('GET', '/api/state')); // the names that were in it
        for (const s of S.servers) data.names[s.id] ||= named(s);
        data.unit = S.unit;
      },
    },
  };

  const hint = {
    peer: 'Shows everything. On that server, install Unraid Monitor too and choose Client in its setup. It then shows its address and code.',
    api: 'Nothing to install, but it shows less. On that server, with Unraid 7.2 or newer: Settings, Management Access, API Keys. Create one with the Viewer role.',
  };
  const card = (x, i) =>
    `<div><div class="section-label"><span class="truncate">${esc(x.name.trim() || `Server ${S.servers.length + i + 1}`)}</span><button data-remove="add.${i}">Remove</button></div><div class="card overflow-hidden">
      ${wizSelect('Connect With', `add.${i}.type`, x.type, Object.entries(WAYS))}
      ${wizField('Address', `add.${i}.url`, x.url, 'placeholder="tower2.local or its IP address" inputmode="url"')}
      ${wizField(x.type === 'peer' ? 'Code' : 'API Key', `add.${i}.key`, x.key, `placeholder="${x.type === 'peer' ? '32 letters and numbers' : 'Paste it here'}"`)}
      ${wizField('Name (optional)', `add.${i}.name`, x.name, `maxlength="60" placeholder="${esc(x.host || 'The one set in Unraid')}"`)}</div><div class="section-foot">${hint[x.type]}</div></div>`;
  const offer = (label, sub, what) =>
    wizStatic(tile('server', '#0a84ff'), label, sub, `<button class="tint-btn chip" data-run="add:${what}">Add</button>`);
  const servers = {
    id: 'servers',
    title: 'Servers',
    wait: 'Connecting…',
    get text() {
      return mine
        ? 'The server this app runs on is here already. Add any others, or just go on.'
        : 'Which Unraid servers do you want to watch?';
    },
    body(d) {
      const f = fresh(),
        w = waits();
      return `${S.servers
        .map((s) =>
          wizPart(
            s.type === 'local' ? 'This Server' : s.name,
            `${wizStatic(tile('server', tone(s)), s.sys.host || s.name, s.type === 'local' ? `Found${s.sys.os ? ` · Unraid ${s.sys.os}` : ''}` : `${s.address} · connected before`)}${wizField('Name (optional)', `names.${s.id}`, d.names[s.id], `maxlength="60" placeholder="${esc(s.sys.host || 'Name')}"`)}`,
          ),
        )
        .join('')}
        ${w.length ? wizPart('From Your Backup', w.map((n, i) => offer(n, 'Needs its code or key once more', `w${i}`)).join('')) : ''}
        ${d.add.map(card).join('')}
        ${f.length ? wizPart('Found', f.map((x, i) => offer(x.name || 'Unraid', `${x.address} · ${x.data ? 'Unraid Monitor is running' : 'no Unraid Monitor there yet'}`, `f${i}`)).join('')) : ''}
        ${found && !f.length ? `<div class="card"><div class="empty">${icon('search')}<div>No ${d.add.length || S.servers.length ? 'other ' : ''}servers were found. One with its own web port, or in another network, has to be typed in.</div></div></div>` : ''}
        <div class="stack"><button class="fill-btn big-btn" data-run="find" data-busy="Searching…">${icon('search')}Search My Network</button><button class="fill-btn big-btn" data-add="add">${icon('plus')}Add by Hand</button></div>`;
    },
    check(d) {
      if (!d.add.length && !S.servers.length) return { say: 'Add a server first, or go back and turn on Demo Mode' };
      for (const [i, x] of d.add.entries()) {
        if (!x.url.trim()) return { at: `add.${i}.url`, say: 'Type its address' };
        if (d.add.findIndex((y) => y.url.trim() === x.url.trim()) !== i)
          return { at: `add.${i}.url`, say: 'Another one here has this address' };
        if (!x.key.trim()) return { at: `add.${i}.key`, say: x.type === 'peer' ? 'Type the code' : 'Paste the API key' };
      }
      return null;
    },
    async leave(d) {
      for (const [i, x] of d.add.entries()) {
        if (x.ok === typed(x)) continue;
        try {
          x.host = (await post('/api/setup/test', x)).name;
        } catch (e) {
          throw Object.assign(e, { say: e.message, at: e.at && `add.${i}.${e.at}` });
        }
        x.ok = typed(x);
      }
    },
    actions: {
      async find() {
        found = (await post('/api/find')).found;
      },
      add(what) {
        const f = what[0] === 'f' && fresh()[what.slice(1)],
          x = blankServer();
        if (f) Object.assign(x, { url: f.address, host: f.name, type: f.data || !f.name ? 'peer' : 'api' });
        else {
          x.name = waits()[what.slice(1)];
          x.from = S.waiting.indexOf(x.name);
        }
        data.add.push(x);
      },
    },
  };
  const blankServer = () => ({ name: '', type: 'peer', url: '', key: '', ok: '', host: '' });

  const role = {
    id: 'role',
    title: 'Main or Client?',
    text: 'Every server runs this same app. One is the main one, which you open. The others are clients and hand it their readings.',
    body: (
      d,
    ) => `<div><div class="card overflow-hidden iconed"><div class="row block"><span class="row-lead">${tile('server', '#0a84ff')}<span class="row-label">Use This One As</span></span><div class="seg" data-seg="role" data-redraw style="--n:2"><span class="seg-thumb"></span><button data-v="main">Main</button><button data-v="client">Client</button></div></div></div><div class="section-foot">${d.role === 'client' ? 'It reads this server only, and shows a code to type in on your main one. No alerts or history of its own.' : 'It shows this server and all the others you add, keeps their history and sends the alerts.'}</div></div>
      ${d.role === 'client' && S.servers.length > 1 ? '<div class="card prose">The other servers in here are kept, but this one stops watching them. Choose Main later to go on.</div>' : ''}
      ${d.role === 'client' ? `<div class="card overflow-hidden">${wizField('Name (optional)', `names.${mine.id}`, d.names[mine.id], `maxlength="60" placeholder="${esc(mine.sys.host || 'Name')}"`)}</div>` : ''}`,
  };
  const look = {
    id: 'look',
    title: 'Look',
    text: 'The theme is for this device: every phone, tablet and computer can have its own.',
    body: (
      d,
    ) => `<div class="card overflow-hidden iconed"><div class="row block"><span class="row-lead">${tile('moon', '#3a3a3c')}<span class="row-label">Theme</span></span><div class="seg" id="setup-theme" style="--n:3"><span class="seg-thumb"></span><button data-v="light">Light</button><button data-v="dark">Dark</button><button data-v="colourful">Colourful</button></div></div>
      <div class="row block"><span class="row-lead"><span class="tile">${icon('palette')}</span><span class="row-label">Accent Colour</span></span><div class="swatches" role="radiogroup" aria-label="Accent Colour">${ACCENTS.map(([k, c]) => `<button class="swatch" style="--c:${c}" role="radio" aria-checked="${k === (html.dataset.accent || ACCENTS[0][0])}" aria-label="${k}" data-run="accent:${k}"></button>`).join('')}</div></div></div>
      ${d.role === 'client' ? '' : wizPart('For Everybody', `<div class="row block"><span class="row-lead">${tile('thermo', '#ff375f')}<span class="row-label">Temperatures In</span></span><div class="seg" data-seg="unit" style="--n:2"><span class="seg-thumb"></span><button data-v="C"${d.unit === 'C' ? ' aria-pressed="true"' : ''}>Celsius</button><button data-v="F">Fahrenheit</button></div></div>`)}`,
    drawn: (root) => initSeg(root.querySelector('#setup-theme'), currentTheme(), setAppTheme),
    actions: {
      accent(k) {
        setAccent(k);
        tint(true);
      },
    },
  };
  const ready = {
    id: 'ready',
    title: 'Ready',
    wait: 'Saving…',
    text: 'Check this over. Everything can be changed later in Settings, and that’s also where you choose which alerts go to your phone.',
    body: (d) =>
      `<div class="card overflow-hidden iconed">${S.servers.map((s) => wizStatic(tile('server', tone(s)), d.names[s.id].trim() || s.sys.host || s.name, s.type === 'local' ? 'This server' : s.address)).join('')}${d.add.map((x) => wizStatic(tile('server', '#0a84ff'), called(x), `${WAYS[x.type]} · ${x.url.trim()}`)).join('')}</div>`,
  };

  createWizard({
    screen: 'setup',
    title: 'Set Up',
    data,
    blank: { add: blankServer },
    steps: (d) =>
      d.demo
        ? [{ ...welcome, next: 'Start the Demo' }]
        : d.role === 'client' && mine
          ? [welcome, role, { ...look, next: 'Finish' }]
          : [welcome, ...(mine ? [role] : []), servers, look, ready],
    async finish(d) {
      try {
        await post(
          '/api/setup',
          d.demo
            ? { demo: true }
            : d.role === 'client'
              ? { role: 'client', names: d.names }
              : { names: d.names, unit: d.unit, servers: d.add.map(({ name, type, url, key }) => ({ name, type, url, key })) },
        );
      } catch (e) {
        if (e.status !== 409) throw Object.assign(e, { at: '' }); // its field is two steps back
      }
      toStart();
    },
  });
}
