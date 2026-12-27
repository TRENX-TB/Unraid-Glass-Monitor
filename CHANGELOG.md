# Changes

## 1.5.3

- On a phone, the server picker at the top shrinks to its coloured dot when you scroll and the title appears. Tapping it still works.
- The title at the top is in the middle of the screen.

## 1.5.2

- The theme button at the top is gone. The theme is under Settings → Appearance, and in the setup.
- Haptics are gone, with their switch.
- Ready for Unraid's Apps tab: a published image, `ghcr.io/trenx-tb/glass-monitor`, and a template that uses it. Installs you built yourself go on as before.
- Built on Node 26.

## 1.5.1

**Changed**
- With a password set, everybody has to sign in once more after this update.

**Security**
- The password is checked through a slow, salted hash (scrypt). Before, somebody with a copy of `config.json` and a valid cookie could have tried out passwords quickly.
- Many password guesses sent at the same moment are now all counted.
- A certificate nobody vouches for is only accepted where its fingerprint is compared.
- Nested tags in Unraid's notifications are taken out completely.

## 1.5.0

**New**
- One container for every server. The setup asks whether this is the main one or a client. The older data container goes on working and doesn't need updating.
- A setup page on the first start. Whoever has the app already never sees it.
- Search My Network finds your other Unraid servers.
- Demo Mode: pretend servers to look around in, while your own stay watched.
- Software Update: tells you when there is a newer version, and what's new. It never updates itself.
- Export and import a backup, start the setup again, or erase everything.
- Works on a network address of its own (br0). The log shows the address.
- `TRUST_PROXY`, for behind a reverse proxy.

**Changed**
- A server is Connecting until it has answered once, and Offline 45 seconds after its last answer. The alert still comes after two minutes.
- Adding a server again with a new address or code moves the one you have, with its name and history.
- The template for new installs gives the container fewer rights.

**Fixed**
- The saved access token for ntfy was kept when the ntfy address changed, and so could go to another server.
- What was dismissed on a server stayed in the settings after that server was removed.

## 1.4.0

The first version prepared for others: one repository, one Dockerfile for both containers, and a security review of everything.

**Security**
- Fixed: one malformed request could end the app or the data container, without a password or code. Everybody who runs an older version should update **both** containers.
- Fixed: without a password, a web page could point its own name at the app and read it through the browser (DNS rebinding). Public names now have to be allowed with `ALLOWED_HOSTS`, or the app needs a password. IP addresses and private names work as before.
- Fixed: script code in a name (a server, a UPS, a USB device, a SMART value) could run in the page. Those texts are escaped now, and a strict Content-Security-Policy stops scripts that aren't the page's own.
- Fixed: a second server that answers nonsense could end the app. Its answers are checked field by field.
- Neither container runs as root any more, nor with root's rights.
- The app can't be shown in a frame on another page; `FRAME_ANCESTORS` allows it for one you name.
- Limits on how often one address can ask, stricter cookies, error messages without internals, no requests to link-local addresses.

**Changed**
- One download for both: `unraid/update.sh` for the app, `unraid/update.sh data` for the data container.
- Node.js 24 on Debian 13. Node.js 22 gets no fixes after April 2027.
- The health check is back. Docker 25 and newer, which Unraid 7 has, write nothing to storage for it.
- `PUID`, `PGID`, `PASSWORD_FILE` and `CODE_FILE`; `DOCKER_HOST` can be a proxy in front of Docker's socket.
- Compose files, automated tests of the finished images, weekly checks for new versions.

## 1.3.3
- A normal speed test shows no bufferbloat any more, on the screen or in the list. Only a Bufferbloat test does.
- The data container hasn't changed.

## 1.3.2
- Fixed: scrolling stuttered, most of all with a trackpad or mouse. The numbers were refreshed in the middle of a scroll, and the glass redrew its picture of the page each time. Now the app waits until the page is still.
- Fixed: on a wide screen the two columns of the Overview didn't line up. History has its title above the card like the others, and its chart ends where the card beside it does.
- Fixed: Array and Parity on the Overview end where the disks do, and open Storage.
- The data container hasn't changed.

## 1.3.1
- Fixed: a second server could not be added when its code was the same as the main server's, for example because that code had been typed into the data container's template. The data container itself hasn't changed.

## 1.3.0
- New: Speed Test from any device to any server, fast enough for 10 GbE, with ping, bufferbloat, a log and optional device names. Both containers have it, on port 8422.
- New: System Information: board, BIOS, processor, memory sticks, network cards, PCI and USB devices, plugins, processes.
- New: fans on the Overview.
- New: dismiss alerts and Unraid's notifications in this app. It replaces Mute; in Unraid nothing changes.
- Memory shows GB as well as %, on the rings, in the chart and in System Information.
- Colourful is new: one colour for page, cards and buttons, from the server, its health, its heat or the accent. Each server's colour can be chosen.
- A house instead of a gauge for the Overview tab.
- Fixed: reading the VMs' disk figures made libvirt open the image of every stopped VM every few seconds, which could keep or wake the disk it is on. Those figures are gone; a VM's page now shows where its image is.
- The app saves its own files only while the disk they are on is awake, and the containers no longer have a health check, because Docker writes to its storage each time one runs.
- A disk's page shows since when it sleeps and how often it woke.
- New alert when Docker's storage is nearly full.
- `update.sh` builds, and adds new entries to your saved template instead of replacing it.

## 1.2.0
- The data container makes its own code, keeps it, and shows it in its log. Add a Server only asks for that code and the address.
- A code already set in the template keeps working.

## 1.1.0
- New: Unraid Monitor Data, a container without a web page for every server except the main one.
- Add a Server makes the code itself: copy it into the data container's template, type the address, done.
- The same server can't be added twice.
- A server's page shows how it's connected and which version runs there.

## 1.0.0
First version.
