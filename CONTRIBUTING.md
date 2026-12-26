# Contributing

Thanks for looking into this. Bug reports, ideas and pull requests are all welcome. Holes go to [SECURITY.md](SECURITY.md) instead.

**Never put real data into the repository:** no server names, addresses, serial numbers, codes or keys, also not in tests, pictures or issues. Use made-up names, and addresses from `192.0.2.0/24`, which are reserved for examples.

## Running it

You need Node.js 22 or newer, and a C compiler for the speed test.

```bash
npm ci                          # ESLint and Prettier
npm --prefix web-src ci         # esbuild
npm run build                   # the page: public/index.html and public/scripts.txt
gcc -O2 -pthread -static -o speed/speed speed/speed.c    # optional

DATA_DIR=./data npm start       # http://localhost:8420, without a server of its own
```

The page on made-up data, without any server: `node web-src/build.mjs --preview preview.html`, then open that file.

## Before a pull request

```bash
npm run lint                    # npm run format fixes the layout
npm test
docker build -t unraid-monitor:ci . && docker build -t unraid-monitor-data:ci --target data .
bash test/image.sh unraid-monitor:ci unraid-monitor-data:ci
```

CI runs the same, and scans the image. One thing per pull request, please, with a line in `CHANGELOG.md`.

## Where things are

| | |
|---|---|
| `server/index.js` | the app, as a main one or a client. `data.js` is the older data container |
| `server/reach.js`, `join.js`, `find.js`, `listen.js` | online or not, adding a server, searching for one, ports and br0 |
| `server/backup.js`, `updates.js`, `demo.js` | export and import, the check for a new version, the pretend servers |
| `server/local.js`, `sysinfo.js`, `docker.js`, `libvirt.js`, `ups.js`, `cron.js` | read this server |
| `server/peer.js`, `unraidapi.js` | read other servers, through Unraid Monitor there or Unraid's API. All sources give the same form |
| `server/shape.js` | that form. Whatever another server sends goes through it. A new field has to be added here, or it's left out |
| `server/http.js`, `web.js`, `share.js` | answering and asking: headers, limits, who may ask what, which addresses are off limits |
| `server/alerts.js`, `checks.js`, `history.js`, `speedlog.js`, `config.js` | decide, remember, save |
| `speed/speed.c`, `server/speed.js` | the speed test's own server, and what starts it |
| `web-src/template.html` | the design kit, used exactly as it came. Don't change it; `src/app.css` can override it |
| `web-src/src/` | the page itself. `build.mjs` puts everything together |
| `unraid/` | templates for Unraid's Docker page, and the script that installs and updates |
| `docker-entrypoint.sh` | gives up root |

## Decisions to keep

- **Looking never wakes a disk.** Everything about disks comes from what Unraid already keeps. Never ask libvirt for `domstats --block`, or for all of domstats: it opens the image of every stopped VM.
- **No libraries in the finished image.** Node.js can do what's needed.
- **The app only watches** until the template says otherwise, and stop, restart and force off ask twice.
- **Text from a server is text.** In the page's templates every value goes through `esc()`. The Content-Security-Policy is the second line of defence: no inline handlers in new markup, use `data-…` attributes and the listeners in `app.js`.
- **No BuildKit in the Dockerfile.** Unraid's own Docker doesn't come with it.
- **The template keeps working.** `unraid/update.sh` may add to a saved template, never change or remove what somebody set.
- What the app writes to the page by itself goes through `calm()`: not while the page moves, or the glass takes new pictures in the middle of a scroll and it stutters.
- Dismissing a notification hides it in this app only. Unraid's own stay as they are.
- A disk's warm and hot limits are Unraid's own. Only the processor's limit and the space limit are set here.
- Colourful is one hue, worked out in OKLCH so that every hue is equally bright and readable. On reds and ambers the accent steps back to cream, so that orange and red go on meaning trouble.
