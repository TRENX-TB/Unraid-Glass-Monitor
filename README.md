# Unraid Glass Monitor

[![CI](https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/TRENX-TB/Unraid-Glass-Monitor/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Watches one or more Unraid® servers from one page with a Liquid Glass look, on a phone, a tablet or a computer: all servers together, or one at a time. Inside the app it is called Unraid Monitor.

> Unraid® is a registered trademark of Lime Technology, Inc. This app is not affiliated with, endorsed or sponsored by Lime Technology or Unraid.

![The overview on a wide screen, with made-up servers](docs/wide.webp)

## What it does

- **Liquid Glass.** Glass in the style of iOS 27. The tab bar bends and splits the light of what scrolls underneath, live, with WebGL; the buttons and the header are frosted glass. Four levels, from full refraction to a plain blur for older devices, sliders for how strong and how smooth it is, and Light, Dark and Colourful themes with your own accent colour.
- **Watches everything on a server.** Processor, memory, network, every temperature sensor and fan, disks (temperature, space, errors, SMART), array, parity checks, pools, shares, Docker containers, VMs, services, schedules, UPS, graphics card, Unraid's own notifications, and any web page or port you add.
- **Several servers, one page.** The same container goes on each: one is the main one, the others are its clients. Or they only need an API key.
- **History and alerts.** 10-second values for an hour, minutes for a day, quarters of an hour for 30 days. Alerts go to ntfy, Telegram, Discord or a webhook.
- **Speed test** from any device with a browser to any of your servers, built for 10 GbE, with a bufferbloat test.
- **Leaves disks asleep.** It reads what Unraid already keeps in memory and never asks a disk itself.
- **Only watches, unless you allow more.** Starting and stopping containers and VMs is off by default.
- **No accounts, no cloud, no libraries.** The finished image holds Node.js, `virsh`, this app's own code and nothing else.

![Overview, Storage and Apps on a phone, in three of the themes](docs/phone.webp)

## What you need

- **To read an Unraid server:** Unraid 7. (To connect one with only an API key: 7.2, or the Unraid Connect plugin.) Older versions weren't tried.
- **For the page alone,** watching servers elsewhere: any computer with Docker.
- A current browser.

## Quick start

### On an Unraid server

In Unraid's terminal:

```bash
cd /mnt/user/appdata
wget -O unraid-monitor.zip https://github.com/TRENX-TB/Unraid-Glass-Monitor/archive/refs/heads/main.zip
unzip -o unraid-monitor.zip
bash Unraid-Glass-Monitor-main/unraid/update.sh
```

Then **Docker → Add Container → Template: unraid-monitor → Apply**, and open `http://YOUR-SERVER:8420`.

### With Docker Compose

```bash
git clone https://github.com/TRENX-TB/Unraid-Glass-Monitor.git
cd Unraid-Glass-Monitor
cp .env.example .env     # optional: every setting has a default
docker compose up -d --build
```

Open <http://localhost:8420>. On an Unraid server, this reads that server too:

```bash
docker compose -f compose.yaml -f compose.unraid.yaml up -d --build
```

### With Docker alone

```bash
docker build --pull -t unraid-monitor .
docker run -d --name unraid-monitor --restart unless-stopped \
  -p 8420:8420 -p 8422:8422 \
  -v unraid-monitor:/data \
  -e PASSWORD='choose one' \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  unraid-monitor
```

## The setup

The first time you open the page it asks what it needs: **Main or Client**, the other servers, and how it should look. Nothing is saved until the last button.

- **Main** is the one you open. It shows its own server and all the others, keeps the history and sends the alerts.
- **Client** is the same app on another server. It hands its readings to the main one, and its page shows only the address and the code you type there. It can become the main one later: Reset → Start Setup Again.
- **Demo Mode** shows pretend servers, to look around in. Your own stay watched meanwhile.

Somebody who updates never sees the setup page.

## More servers

In the setup, or later under **Settings → Add a Server**. *Search My Network* finds Unraid servers in your own network.

| | Unraid Monitor as a client | API key |
|---|---|---|
| On the other server | this same app; choose *Client* in its setup | nothing |
| To connect | the address and code on its page | its address and a key with the Viewer role (Settings → Management Access → API Keys) |
| Shows | everything | no schedules except the mover's, no CPU and memory per container, no SMART details, no service list |

Two main ones can also show each other: the code is in Settings. The older **unraid-monitor-data** container goes on working, and `update.sh data` still updates it. To replace it by a client, remove it, install the app there, and add the server again on the main one: it keeps its name and history.

### On a network of its own (br0)

Port mappings do nothing there. Open the address that the container's log shows. If your UPS is connected to the same server, also switch on *Host access to custom networks* in Unraid's Docker settings.

## Backup and reset

**Settings → Export Backup** saves names, choices, 30 days of history and the speed tests as one file. It never holds codes, keys, passwords, addresses or your own checks, so each other server needs its code once more after an import. Importing adds what isn't there yet and changes nothing that is.

**Reset** starts the setup again with everything kept, or erases everything.

## Settings

All of them are optional. With Compose they go in `.env` ([.env.example](.env.example) explains each), in Unraid they're in the container's template.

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

**Set a password** if anybody else uses your network, and always before you allow start and stop. **Don't open the port to the internet.** From outside, use a VPN such as WireGuard or Tailscale, or a reverse proxy with HTTPS and a password.

### What the container may do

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

### Behind a reverse proxy

Pass on `Host`, `X-Forwarded-For` and `X-Forwarded-Proto` (the session cookie is then marked Secure) and allow WebSockets for the speed test. The app doesn't send `Strict-Transport-Security` itself, because that would force HTTPS on everything else at the same name; add it in the proxy if that's what you want. Without a password, put the public name in `ALLOWED_HOSTS`.

Found a hole? Please don't open an issue: [SECURITY.md](SECURITY.md) says where to send it.

## Updating

### The app

On Unraid, download again as above, then run `bash Unraid-Glass-Monitor-main/unraid/update.sh` on every server (`… update.sh data` where you have the older data container). The script

1. keeps the version you have as `unraid-monitor:before`,
2. builds the new one on the newest base image,
3. adds what's new to the template you saved. It changes nothing you set, and keeps a copy in `template-before/`.

Then: Docker → the container's icon → **Edit → Apply**. Settings and history stay. To go back: `docker tag unraid-monitor:before unraid-monitor:latest`, then Edit → Apply.

With Compose: `git pull && docker compose build --pull && docker compose up -d`.

### What it's built on

| | Where the version is | How it gets newer |
|---|---|---|
| Node.js and Debian | `FROM node:26-trixie-slim` in the [Dockerfile](Dockerfile) | every build with `--pull`; `--no-cache` also refreshes the Debian packages. Dependabot offers the next major version |
| esbuild, for building the page | `web-src/package-lock.json` | Dependabot, or `npm --prefix web-src update` |
| ESLint and Prettier | `package-lock.json` | Dependabot, or `npm update` |
| GitHub Actions | commits in `.github/workflows` | Dependabot |

Dependabot opens its pull requests once a week, and CI builds, starts and scans the images for each. If it's green, it can be merged.

## Good to know

**Speed test.** What it shows really arrived. LibreSpeed adds 6 % and OpenSpeedTest 4 % for the network's own packaging; this one doesn't, so a perfect 10 GbE line shows about 9.4 Gbps. Delay is timed by the server's kernel, because a busy browser adds up to 20 ms of its own. For 10 GbE use Chrome, Edge or Safari; Firefox stops at about 3 Gbps. The test has its own port, 8422, open only while one runs. Without it, or on an HTTPS page, the test goes through the page's port, which is slower.

**What it asks the internet.** Once a day GitHub for the newest version number (Settings → Software Update turns it off), Docker's registries for newer images of your containers, and the pictures of your containers. The app never updates itself.

**Sleeping disks.** The app never runs `smartctl`, and asks Docker and libvirt only questions they answer without touching a disk. If its own folder is on an array disk, it saves only while that disk is awake. The health check writes nothing with Docker 25 or newer, which Unraid 7 has. Docker 24 and older note every check on Docker's storage: if that is on a disk you want asleep, add `--no-healthcheck` to Extra Parameters.

**What it reads on the flash drive.** `parity-checks.log`, `domain.cfg`, the names and versions of the plugins, and the settings of dynamix, the UPS plugins, Tailscale and User Scripts. Other servers' keys are in `/data/config.json`, readable only by the app's own user, and never go to the browser.

## Contributing

Bug reports and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) has the layout of the code, how to run it, and what CI checks.

## License

[MIT](LICENSE). The glass effects build on measurements by three open-source projects, whose licences are in [THIRD_PARTY.md](THIRD_PARTY.md); keep that file with every copy.
