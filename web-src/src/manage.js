/* ------------------------------ Settings: software update, Demo Mode, backup and reset ------------------------------ */
let notes = null; // what's new, asked for when the screen opens
const upText = (u) =>
  u.newer
    ? `Version ${u.latest} is available`
    : u.error
      ? u.error
      : u.latest
        ? 'Up to date'
        : u.auto
          ? 'Not checked yet'
          : 'Not checked by itself';

function updateRow() {
  const u = S.update;
  setText($i('up-sub'), upText(u));
  $i('up-sub').classList.toggle('new-t', !!u.newer);
  // no link to a page that isn't there: the project may not be public yet
  $i('up-link').classList.toggle('hidden', !!u.missing || (!u.latest && u.auto));
  if (u.repo && !$i('up-link').href) $i('up-link').href = `https://github.com/${u.repo}`;
}
function updateScreen() {
  const u = S.update;
  setText($i('up-now'), S.version);
  setText($i('up-latest'), u.latest || '–');
  setText(
    $i('up-foot'),
    u.error
      ? `${u.error}.`
      : u.newer
        ? 'The app never updates itself: you do that on your server.'
        : u.latest
          ? 'You have the newest version.'
          : 'Tap Check Now to look.',
  );
  $i('up-new').classList.toggle('hidden', !u.newer || !notes);
  setText($i('up-notes'), notes || ''); // from outside, so always as plain text
  setSwitch($i('sw-update'), !!u.auto);
}
async function openUpdate() {
  if (!S.update.newer) return;
  try {
    notes = (await call('GET', '/api/update')).notes;
    updateScreen();
  } catch (e) {}
}

const tapped = (id, event, fn) =>
  $i(id).addEventListener(event, (e) => {
    LG.haptic();
    Promise.resolve(fn(e, $i(id))).catch((x) => {
      if (x.status !== 401) fail(x);
    });
  });
tapped('up-check', 'click', async (e, b) => {
  b.disabled = true;
  try {
    const u = await post('/api/update/check');
    notes = u.notes;
    S.update = u;
    updateScreen();
    LG.toast(upText(u), u.error ? 'warn' : 'ok');
  } finally {
    b.disabled = false;
  }
});
tapped('up-auto', 'click', () => {
  S.update.auto = !S.update.auto;
  updateScreen();
  return say(post('/api/update/auto', { on: S.update.auto }));
});

/** The app from its beginning: after the setup, and into or out of the demo. */
function toStart() {
  store('tab', 'home');
  store('scope', 'all');
  location.replace('/');
}
// the demo and your own servers share no names, charts or screens, so the page starts afresh in between
const setDemo = async (on) => {
  setSwitch($i('sw-demo'), on);
  await post('/api/demo', { on });
  toStart();
};
tapped('dm-row', 'click', () => setDemo(!S.demo));
document.querySelector('[data-demo-off]').addEventListener('click', () => {
  LG.haptic();
  setDemo(false).catch(fail);
});

tapped('bk-export', 'click', (e) => {
  if (!S.demo) return;
  e.preventDefault();
  LG.toast('Turn Demo Mode off first', 'warn');
});
tapped('bk-file', 'change', async (e, f) => {
  if (!f.files[0]) return;
  const sub = $i('bk-sub');
  setText(sub, 'Importing…');
  try {
    const r = await importBackup(f.files[0]);
    LG.toast(r.waiting.length ? 'Imported. Some servers need their code again' : 'Backup imported', 'ok');
    hist = {};
    refresh();
  } finally {
    f.value = '';
    setText(sub, 'Adds what isn’t here yet');
  }
});

tapped('rs-setup', 'click', (e, b) =>
  confirmTap(b, 'Tap Again to Start Setup', () =>
    post('/api/reset', { what: 'setup' }).then(() => location.replace('/setup'), fail),
  ),
);
$i('rs-word').addEventListener('input', () => {
  $i('rs-erase').disabled = val('rs-word').toUpperCase() !== 'ERASE';
});
tapped('rs-form', 'submit', async (e) => {
  e.preventDefault();
  const b = $i('rs-erase');
  if (b.disabled) return;
  b.disabled = true;
  try {
    await post('/api/reset', { what: 'everything', confirm: 'ERASE' });
    location.replace('/setup');
  } catch (x) {
    b.disabled = false;
    throw x;
  }
});

/* ------------------------------ a client's own page ------------------------------ */
let clientCode = '';
function clientPage() {
  const m = S.me,
    near = S.asked && S.now - S.asked.at < 90000;
  $i('ov-client').classList.remove('hidden');
  setText($i('ov-title'), m.name);
  screenEl('home').dataset.title = m.name;
  if (LG.screen === 'home') setTextId('header-title', m.name);
  const state = !S.asked ? 'Waiting for Your Main One' : near ? 'Connected' : 'Your Main One Is Away',
    sub = !S.asked
      ? 'Nobody has asked yet'
      : near
        ? `${esc(S.asked.by)} asked just now`
        : `Last asked ${span(S.now - S.asked.at)} ago`;
  paint(
    $i('cl-state'),
    row({ lead: tile('server', 'rgb(var(--accent))'), title: state, sub: dotted(near ? '' : 'off', sub) }) +
      (m.online ? '' : row({ lead: tile('alert', '#ff453a'), title: 'This Server Can’t Be Read', sub: esc(m.error) })),
  );
  // the port this page was opened at, when it isn't the usual one
  setText($i('cl-address'), (m.address || location.hostname) + (['', '8420'].includes(location.port) ? '' : `:${location.port}`));
  setText($i('cl-version'), S.version);
  if (!clientCode)
    call('GET', '/api/code').then(
      (r) => {
        clientCode = r.code;
        setText($i('cl-code-v'), r.code);
      },
      () => {},
    );
}
$i('cl-code').addEventListener('click', async () => {
  LG.haptic();
  if (clientCode && (await copyText(clientCode))) LG.toast('Code copied', 'ok');
});
