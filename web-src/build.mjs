#!/usr/bin/env node
/* Builds the app's single page from the iOS 27 kit's template and the app's own parts.

     node build.mjs                 → ../public/index.html, the page the server hands out, and ../public/scripts.txt
     node build.mjs --preview FILE  → the same page on the demo's pretend servers, to open without a server
     add --dev to leave everything readable

   head, style   the kit's own (template.html), with this app's name, icons and storage prefix
   body          src/body.html
   script        the kit's engine, then src/charts.js, speed.js, extra.js, wizard.js, setup.js, manage.js and app.js
   css           the kit's, then src/app.css and setup.css

   The kit's code is used as it is, but without its haptics: this app has none. scripts.txt holds the fingerprint of every script in the page, for the Content-Security-Policy. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dev = args.includes('--dev');
const preview = args.includes('--preview');
const target = preview ? path.resolve(args[args.indexOf('--preview') + 1]) : path.join(here, '..', 'public', 'index.html');
const read = (name) => fs.readFileSync(path.join(here, name), 'utf8');
const kit = read('template.html').split('\n');

function find(line, from = 0, last = false) {
  const i = last ? kit.lastIndexOf(line) : kit.indexOf(line, from);
  if (i < from) throw new Error(`The template has no line ${JSON.stringify(line)}: has the kit changed?`);
  return i;
}
function swap(text, before, after) {
  if (text.split(before).length !== 2) throw new Error(`Expected once: ${JSON.stringify(before)}`);
  return text.split(before).join(after);
}
/** Bundled as one piece, so that what nothing uses falls away. */
async function minify(contents, loader) {
  const r = await build({
    stdin: { contents, loader },
    bundle: true,
    minify: true,
    write: false,
    format: loader === 'js' ? 'iife' : undefined,
    target: 'safari16',
    legalComments: 'none',
    logLevel: 'warning',
  });
  return r.outputFiles[0].text.trim();
}

/* ---------- the kit's parts ---------- */
const styleOpen = find('<style>');
const styleEnd = find('</style>');
const engineOpen = find('<script>', styleEnd, true);
const marker = kit.findIndex((l) => l.startsWith('/* ') && l.includes('YOUR APP'));
const lines = (from, to) => kit.slice(from, to).join('\n');
const icons = `
<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">`;

let head = lines(0, styleOpen);
head = swap(
  head,
  '<meta name="apple-mobile-web-app-title" content="My App">',
  '<meta name="apple-mobile-web-app-title" content="Servers">',
);
head = swap(head, '<title>My App</title>', `<title>Unraid Monitor</title>${preview ? '' : icons}`);
head = swap(head, "var LG_KEY = 'lg_';", `var LG_KEY = '${preview ? 'umdemo_' : 'um_'}';`);

/* ---------- the app's parts ---------- */
const parts = [
  ...(preview ? ['../../server/demo.js', 'preview.js'] : []),
  'charts.js',
  'speed.js',
  'extra.js',
  'wizard.js',
  'setup.js',
  'manage.js',
  'app.js',
];
// the kit calls haptic() all over. As an empty function those calls fall away when the page is made small
const tick = [
  kit.findIndex((l) => l.startsWith('let hapticsOn = ')),
  find("hapticInput.addEventListener('click', e => e.stopPropagation());"),
];
if (tick[0] < engineOpen || tick[1] - tick[0] > 10) throw new Error('The kit’s haptics weren’t found: has the kit changed?');
const engine = [
  ...kit.slice(engineOpen + 1, tick[0]),
  'let hapticsOn = false;',
  'function haptic() {}',
  ...kit.slice(tick[1] + 1, marker),
].join('\n');
let css = `${lines(styleOpen + 1, styleEnd)}\n${read('src/app.css')}\n${read('src/setup.css')}`;
let body = read('src/body.html');
let script = `${engine}\n${parts.map((f) => read(`src/${f}`).replace(/^export /gm, '') + '\n').join('')}`;
if (preview) script = script.replace("'PREVIEW'", `'${JSON.parse(read('../package.json')).version}'`);
const source = body + script;

if (!dev) {
  // functions that the markup calls by name have to keep theirs
  const called = [...source.matchAll(/\bon[a-z]+=\\?["']\s*([A-Za-z_]\w*)\(/g)].map((m) => m[1]);
  const names = [...[...new Set(called)].sort(), 'GLens'];
  script = await minify(`${script}\n${names.map((n) => `window.${n} = ${n};`).join('\n')}`, 'js');
  css = await minify(css, 'css');
  for (let before; before !== body;) {
    before = body;
    body = body.replace(/<!--[\s\S]*?-->/g, '');
  }
  body = body.replace(/\n\s+/g, '\n');
}
const credits =
  '<!-- Glass, tab bar and control sizes after measurements by liquid_prism (BSD-3-Clause), liquid_glass_widgets and liquidum (MIT): THIRD_PARTY.md -->';
const html = `${head}
<style>
${css}
</style>
</head>
<body>
${credits}
${body}
<script>
${script}
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, html);
console.log(`${path.relative(process.cwd(), target)}: ${html.length} characters${dev ? ' (dev)' : ''}`);

/* ---------- fingerprints of its scripts ---------- */
if (!preview) {
  const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map((m) => m[1]);
  const accents = [...source.matchAll(/setAccent\('\$\{k\}'\)/g)].length ? accentNames(source) : [];
  const handlers = [...source.matchAll(/\bon[a-z]+="([^"]+)"/g)].map((m) => m[1]).filter((h) => !h.includes('${'));
  const all = new Set([...blocks, ...handlers, ...accents.map((k) => `setAccent('${k}')`)]);
  const prints = [...all].map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`);
  fs.writeFileSync(path.join(path.dirname(target), 'scripts.txt'), `'unsafe-hashes' ${prints.join(' ')}\n`);
  console.log(`scripts.txt: ${blocks.length} scripts, ${handlers.length} handlers, ${accents.length} accent colours`);
}
/** The kit makes one button for each accent colour, with that colour's name in its handler. */
function accentNames(code) {
  const table = /\bconst ACCENTS = \[([\s\S]*?)\n\];/.exec(code);
  const names = table ? [...table[1].matchAll(/\[\s*'([^']+)'/g)].map((m) => m[1]) : [];
  if (!names.length) throw new Error('The kit’s list of accent colours wasn’t found');
  return names;
}
