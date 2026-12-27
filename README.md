<p align="center"><img src="docs/icon.png" width="104" alt=""></p>

<h1 align="center">Unraid Glass Monitor</h1>

<p align="center">
  <b>All your Unraid® servers on one page: temperatures, disks, containers, VMs and what needs you.</b><br>
  Self-hosted in one small Docker container. Made for iPhone and iPad.
</p>

<p align="center">
  <a href="https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/ci.yml"><img src="https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/codeql.yml"><img src="https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/codeql.yml/badge.svg" alt="CodeQL"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-blue.svg" alt="Licence: MIT"></a>
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> · <a href="#quick-start">Quick start</a> · <a href="#settings">Settings</a> ·
  <a href="#security">Security</a> · <a href="#updating">Updating</a> · <a href="#if-something-doesnt-work">Help</a>
</p>

<p align="center"><img src="docs/hero.webp" width="100%" alt="The overview of three servers on an iPad and on an iPhone"></p>

Watches one or more Unraid servers from one page: all of them together, or one at a time. It runs on the servers themselves, without an
account or a cloud, and opens like an app from your Home Screen. Inside the app it is called Unraid Monitor.

**Works with:** Unraid 7 · Docker containers and VMs · UPS (apcupsd, NUT) · NVIDIA and AMD graphics cards · alerts to ntfy, Telegram, Discord
or a webhook · Docker and Docker Compose

> An independent hobby project. Unraid® is a registered trademark of Lime Technology, Inc. This app is not affiliated with, endorsed or
> sponsored by Lime Technology or Unraid. It isn't connected with Apple either: the Liquid Glass look is recreated here in CSS and JavaScript.

## What it does

- **Watches everything on a server:** processor, memory, network, every temperature sensor and fan, disks (temperature, space, errors, SMART),
  array, parity checks, pools, shares, Docker containers, VMs, services, schedules, UPS, graphics card, Unraid's own notifications, and any web
  page or port you add.
- **Several servers, one page.** The same container goes on each: one is the main one, the others are its clients. Or they only need an API key.
- **History and alerts:** 10-second values for an hour, minutes for a day, quarters of an hour for 30 days. Alerts go to ntfy, Telegram, Discord
  or a webhook.
- **Speed test** from any device with a browser to any of your servers, built for 10 GbE, with a bufferbloat test.
- **Leaves disks asleep.** It reads what Unraid already keeps in memory and never asks a disk itself.
- **Only watches, unless you allow more.** Starting and stopping containers and VMs is off by default.
- **No accounts, no cloud, no libraries.** The finished image holds Node.js, `virsh`, this app's own code and nothing else.
- **A setup page** on the first start, which finds your other servers on the network.
- **Made for iPhone and iPad:** a floating tab bar at the bottom on a phone; tabs along the top and cards side by side on an iPad or
  computer. Add it to your Home Screen and it opens like an app.
- **Liquid Glass:** see-through bars, buttons and menus in the style of iOS 27, in Light, Dark and Colourful, with ten accent colours. Under
  **Appearance** you choose how clear the glass is, simpler glass for older devices, coloured or monochrome icons, and the size.
- **Backup and reset:** save names, choices and history to a file, or start again.
- **Tells you about new versions** (and can be told not to). It never updates itself.
- **Demo Mode** with pretend servers, to look around in. Your own stay watched meanwhile.

## Screenshots

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/iphone-small.webp">
    <img src="docs/iphone.webp" width="100%" alt="Four iPhones: the containers, the disks, the schedules, and the settings">
  </picture><br>
  <sub>On an iPhone: Apps, Storage, Activity and Settings</sub>
</p>

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/ipad-small.webp">
    <img src="docs/ipad.webp" width="100%" alt="Two iPads: the disks of two servers in the dark theme and their containers in the light theme">
  </picture><br>
  <sub>On an iPad: Storage and Apps</sub>
</p>

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/details-small.webp">
    <img src="docs/details.webp" width="100%" alt="Four iPhones: one server; a warm disk through the day; a speed test at 9.38 Gbps; the alerts">
  </picture><br>
  <sub>Up close: one server, one disk, the speed test, and the alerts</sub>
</p>

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/themes-small.webp">
    <img src="docs/themes.webp" width="100%" alt="The overview in four looks: Light, Dark, and Colourful in its dark and its light style">
  </picture><br>
  <sub>Light, Dark and Colourful, which can follow the server, its health, its temperature or your accent colour</sub>
</p>

<p align="center"><sub>All pictures show made-up data.</sub></p>

## What you need

- **To read an Unraid server:** Unraid 7. (To connect one with only an API key: 7.2, or the Unraid Connect plugin.) Older versions weren't tried.
- **For the page alone,** watching servers elsewhere: any computer with Docker.
- A current browser.

Just looking? Demo Mode needs only the container.

## Quick start

### Docker Compose

```bash
git clone https://github.com/TRENX-TB/Unraid-Glass-Monitor.git
cd Unraid-Glass-Monitor
cp .env.example .env          # optional: every setting has a default
docker compose up -d --build
```

Open `http://YOUR-SERVER:8420`. On an Unraid server, this reads that server too:

```bash
docker compose -f compose.yaml -f compose.unraid.yaml up -d --build
```

### Docker without Compose

```bash
docker build --pull -t unraid-monitor .
docker run -d --name unraid-monitor --restart unless-stopped \
  -p 8420:8420 -p 8422:8422 \
  -v unraid-monitor:/data \
  -e PASSWORD='choose one' \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  unraid-monitor
```

### Unraid

**From the Apps tab**, once it is listed there: search for *GlassMonitor* and install. Updates then come through the Docker tab.

**Or build it on your server.** In Unraid's terminal:

```bash
cd /mnt/user/appdata
wget -O unraid-monitor.zip https://github.com/TRENX-TB/Unraid-Glass-Monitor/archive/refs/heads/main.zip
unzip -o unraid-monitor.zip
bash Unraid-Glass-Monitor-main/unraid/update.sh
```

Then **Docker → Add Container → Template → unraid-monitor**, check the ports and the appdata folder, and **Apply**. Open
`http://YOUR-SERVER:8420`.

**On br0 (a custom network)** the container has an IP address of its own, and Unraid ignores the port mapping. Give it a **Fixed IP
address** that nothing else uses, outside your router's DHCP range, and open `http://THAT-IP:8420`, not your server's address. The
container's log shows the address. If your UPS is connected to the same server, also switch on *Host access to custom networks* in Unraid's
Docker settings.

### The first start

A setup page asks what it needs: **Main or Client**, the other servers, and how it should look. Nothing is saved until the last button.
Somebody who updates never sees it.

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/setup-small.webp">
    <img src="docs/setup.webp" width="100%" alt="Four steps of the setup on an iPhone: Welcome, Main or Client, Servers, and Look">
  </picture><br>
  <sub>The setup page: Welcome, main or client, your servers, and the look</sub>
</p>

- **Main** is the one you open. It shows its own server and all the others, keeps the history and sends the alerts.
- **Client** is the same app on another server. It hands its readings to the main one, and its page shows only the address and the code you type
  there. It can become the main one later: Reset → Start Setup Again.
- **Demo Mode** shows pretend servers, to look around in. Your own stay watched meanwhile.

### On your iPhone and iPad

Open the app in Safari and choose **Share → Add to Home Screen**. On Android it's **Install app** in the browser's menu.

## Connecting more servers

In the setup, or later under **Settings → Add a Server**. *Search My Network* finds Unraid servers in your own network.

| | Unraid Monitor as a client | API key |
|---|---|---|
| On the other server | this same app; choose *Client* in its setup | nothing |
| To connect | the address and code on its page | its address and a key with the Viewer role (Settings → Management Access → API Keys) |
| Shows | everything | no schedules except the mover's, no CPU and memory per container, no SMART details, no service list |

Two main ones can also show each other: the code is in Settings. The older **unraid-monitor-data** container goes on working, and `update.sh data` still updates it. To replace it by a client, remove it, install the app there, and add the server again on the main one: it keeps its name and history.

## Settings

All optional. With Compose they go in `.env` ([`.env.example`](.env.example) explains each); with `docker run`, use `-e NAME=value`; on Unraid
they are in the container's template.

| Variable | Default | What it does |
|---|---|---|
| `PASSWORD` | empty | Asked for before anything is shown. Empty: no sign-in. `PASSWORD_FILE` reads it from a file (Docker secrets) |
| `ALLOW_CONTROL` | `no` | `yes`: containers and VMs can be started, stopped and restarted from the app. A second server decides for itself too |
| `ALLOWED_HOSTS` | empty | Only without a password: public names the app may be opened at, with commas. IP addresses and private names always work |
| `TRUST_PROXY` | `no` | `yes`: every visitor comes through your own reverse proxy. Wrong passwords then count for each visitor instead of for the proxy |
| `FRAME_ANCESTORS` | empty | Pages that may show the app in a frame, such as `https://dashboard.example.com` |
| `CHECK_UPDATES` | `yes` | Ask Docker once a day whether newer images exist for your containers |
| `UPS_HOST` | this server | The address of apcupsd or NUT, if it runs on another machine |
| `TZ` | `Etc/UTC` | Time zone. On an Unraid server, that server's own is used |
| `PUID`, `PGID` | `99`, `100` | The user and group the app becomes when the container is started as root |
| `CODE` | made by itself | Older data container only: the code that the app asks with, 16 characters or more. Also `CODE_FILE` |
| `DOCKER_HOST` | `/var/run/docker.sock` | Another path, or `tcp://…` of a proxy in front of the socket |
| `SPEED_PORT` | `8422` | The speed test's port |
| `HTTP_PORT` | `8420` | Compose only: the page's port on your computer |
| `DATA_PORT` | `8421` | Compose only: the older data container's port on that server |
| `APPDATA` | a Docker volume | Compose only: a folder for settings and history |

NVIDIA card: with the Nvidia Driver plugin, add `--runtime=nvidia` to Extra Parameters and the variables `NVIDIA_VISIBLE_DEVICES=all` and `NVIDIA_DRIVER_CAPABILITIES=utility`. AMD cards need nothing. Intel graphics don't publish their load.

## Security

The app is made for a home network. Out of the box **anyone on that network can use it**, as with a screen on the wall. Starting and stopping
containers and VMs is off until you allow it.

- **Ask for a password:** set `PASSWORD` if anybody else uses your network, and always before you allow start and stop.
- **From outside your home**, use a VPN such as WireGuard or Tailscale, or a reverse proxy with HTTPS and a password. Don't forward the port to
  the internet.
- **Behind a reverse proxy**, pass on `Host`, `X-Forwarded-For` and `X-Forwarded-Proto` (the session cookie is then marked Secure) and allow
  WebSockets for the speed test. The app doesn't send `Strict-Transport-Security` itself, because that would force HTTPS on everything else at
  the same name; add it in the proxy if that's what you want. Without a password, put the public name in `ALLOWED_HOSTS`.

[SECURITY.md](SECURITY.md) has the details, and how to report a problem. Please don't open an issue for a hole.

### Permissions

| | |
|---|---|
| **User** | `99:100` (Unraid's nobody and users), never root |
| **Rights** | none. On Unraid one stays, `CAP_DAC_OVERRIDE`, because only root may read Unraid's flash drive. The log says so when it starts |
| **Unraid's folders** | read-only |
| **Docker's socket** | needed to see containers. It can't be made read-only: whoever takes over this app could control Docker |

On Unraid the container is started with `--user=0:0`. [docker-entrypoint.sh](docker-entrypoint.sh) then gets the folder and the groups ready and gives up root for good before the app starts. If libvirt refuses the app's user, the app stays user 0, but without any of root's rights; the log says that too.

### Keeping Docker's socket out of the app

A proxy in front of the socket can let questions through and nothing else. Start and stop don't work then, everything else does:

```yaml
# compose.override.yaml; leave the docker.sock line out of the app's volumes
services:
  app:
    environment:
      DOCKER_HOST: tcp://docker-proxy:2375
  docker-proxy:
    image: tecnativa/docker-socket-proxy # better: pin the version you tried
    restart: unless-stopped
    environment: { CONTAINERS: 1, IMAGES: 1, DISTRIBUTION: 1 }
    volumes: ['/var/run/docker.sock:/var/run/docker.sock:ro']
```

## Your data

Everything is in `/data`: settings, codes and history. That is a Docker volume, or the folder you chose; on Unraid it is the appdata folder.

**Settings → Export Backup** saves names, choices, 30 days of history and the speed tests as one file. It never holds codes, keys, passwords, addresses or your own checks, so each other server needs its code once more after an import. Importing adds what isn't there yet and changes nothing that is.

**Reset** starts the setup again with everything kept, or erases everything.

The app runs as the user `99:100`, not as root. A volume needs nothing. **A folder of your own must belong to that user:**

```bash
sudo chown -R 99:100 /path/to/folder
```

## Updating

**Settings → Software Update** shows whether there is a newer version, and what is new in it. The app never updates itself.

With Compose:

```bash
git pull
docker compose build --pull
docker compose up -d
```

On Unraid, an install from the Apps tab updates on the Docker tab (*Check for Updates*). If you built it yourself, download again as above, then run `bash Unraid-Glass-Monitor-main/unraid/update.sh` on every server (`… update.sh data` where you have the older data container). The script

1. keeps the version you have as `unraid-monitor:before`,
2. builds the new one on the newest base image,
3. adds what's new to the template you saved. It changes nothing you set, and keeps a copy in `template-before/`.

Then: Docker → the container's icon → **Edit → Apply**. Settings and history stay. To go back: `docker tag unraid-monitor:before unraid-monitor:latest`, then Edit → Apply.

**What it is built on:**

| | Where the version is | How it gets newer |
|---|---|---|
| Node.js and Debian | `FROM node:26-trixie-slim` in the [Dockerfile](Dockerfile) | every build with `--pull`; `--no-cache` also refreshes the Debian packages. Dependabot offers the next major version |
| esbuild, for building the page | `web-src/package-lock.json` | Dependabot, or `npm --prefix web-src update` |
| ESLint and Prettier | `package-lock.json` | Dependabot, or `npm update` |
| GitHub Actions | commits in `.github/workflows` | Dependabot |

**Its dependencies:** Dependabot opens pull requests once a week, and CI builds, starts and scans the images for each. If it's green, it can
be merged.

## If something doesn't work

- **The page doesn't open.** The container's log says which address to open. On br0 that is the container's own address, not your server's.
- **"This app doesn't know the name …"** Without a password, a public name has to be in `ALLOWED_HOSTS`. IP addresses and private names always
  work.
- **"That user may not use /data."** The lines below it in the log say what puts it right, see [Your data](#your-data).
- **No containers or VMs.** The app needs Docker's socket and libvirt's, see [Permissions](#permissions). On Unraid, start from the template.
- **Another server says Connecting or Offline.** It is Connecting until it has answered once, and Offline 45 seconds after its last answer. Check
  its address, and that the code or API key is still the same.
- **The search finds no servers.** One with its own web port, or in another network, has to be typed in.
- **The speed test is slow.** See [Good to know](#good-to-know).
- **Something else?** [Open an issue](https://github.com/TRENX-TB/Unraid-Glass-Monitor/issues) with your version, how you run the app and what
  its log says. Take out names, addresses and codes first.

### Good to know

**Speed test.** What it shows really arrived. LibreSpeed adds 6 % and OpenSpeedTest 4 % for the network's own packaging; this one doesn't, so a perfect 10 GbE line shows about 9.4 Gbps. Delay is timed by the server's kernel, because a busy browser adds up to 20 ms of its own. For 10 GbE use Chrome, Edge or Safari; Firefox stops at about 3 Gbps. The test has its own port, 8422, open only while one runs. Without it, or on an HTTPS page, the test goes through the page's port, which is slower.

**What it asks the internet.** Once a day GitHub for the newest version number (Settings → Software Update turns it off), Docker's registries for newer images of your containers, and the pictures of your containers. The app never updates itself.

**Sleeping disks.** The app never runs `smartctl`, and asks Docker and libvirt only questions they answer without touching a disk. If its own folder is on an array disk, it saves only while that disk is awake. The health check writes nothing with Docker 25 or newer, which Unraid 7 has. Docker 24 and older note every check on Docker's storage: if that is on a disk you want asleep, add `--no-healthcheck` to Extra Parameters.

**What it reads on the flash drive.** `parity-checks.log`, `domain.cfg`, the names and versions of the plugins, and the settings of dynamix, the UPS plugins, Tailscale and User Scripts. Other servers' keys are in `/data/config.json`, readable only by the app's own user, and never go to the browser.

## API

Scripts can use what the page uses. Every `POST` needs the header `X-UM: 1` and JSON. With a password set, sign in first: `POST /api/login` with
`{"password": "…"}` gives a cookie.

| Method | Path | |
|---|---|---|
| GET | `/healthz` | `{"ok": true}` while the app is up, no password |
| GET | `/api/state` | everything the page shows: all servers with their disks, containers, VMs and alerts |
| GET | `/api/history?k=local/cpu&r=24h` | past values; `r`: `1h`, `24h`, `7d` or `30d` |
| GET | `/api/speed` | the speed tests |
| POST | `/api/action` | `{"server": "local", "kind": "container", "id": "ID", "what": "restart"}`; only with `ALLOW_CONTROL` |
| GET | `/api/backup` | the backup file |

## How it is put together

```
server/                 Node: reads this server and the others, keeps the history, sends the alerts, serves the page
web-src/                the page's source and its build script; public/index.html is built from it
speed/                  the speed test's own server, one C file
test/                   npm test, and a trial run of the finished images
unraid/                 templates for Unraid, and the script that installs and updates
Dockerfile, compose.yaml, compose.unraid.yaml, compose.data.yaml, .env.example
```

The tab bar's glass is drawn live with WebGL and bends and splits the light of what scrolls underneath; the buttons and the header are
frosted glass. With Glass Quality on Classic, for older devices, all of it is a plain blur.

`npm --prefix web-src ci && npm run build && DATA_DIR=./data npm start` starts it on `http://localhost:8420`, and `npm test` runs the tests.

## Sources and dependencies

**Libraries the app uses:** none. These only help to build it (exact versions are in the two `package-lock.json`):

| | For | Licence |
|---|---|---|
| [esbuild](https://github.com/evanw/esbuild) | only to build the page | MIT |
| [ESLint](https://github.com/eslint/eslint) and [Prettier](https://github.com/prettier/prettier) | checking and tidying the code | MIT |

**In the image:** [Node.js](https://github.com/nodejs/docker-node) on [Debian](https://www.debian.org), `virsh` from
[libvirt](https://libvirt.org) for the VMs, and the [PCI ID list](https://pci-ids.ucw.cz) for the names of devices.

**Projects it builds on**

- [liquid_prism](https://github.com/rehmatsg/liquid_prism), [liquid_glass_widgets](https://github.com/sdegenaar/liquid_glass_widgets)
  and [liquidum](https://github.com/mohamedalsamrai/liquidum): the glass effect

## Contributing

Bug reports, ideas and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) has the layout of the code, how to run it, and what CI
checks. [CHANGELOG.md](CHANGELOG.md) has all the changes.

## Licence

[MIT](LICENSE). The glass effect builds on three open-source projects, credited in [THIRD_PARTY.md](THIRD_PARTY.md): keep that file
with the app.
