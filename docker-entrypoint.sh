#!/bin/sh
# Makes sure the app doesn't run as root.
#
# Started as an ordinary user, which the image does by itself, there is nothing to set up: the app just starts.
#
# Started as root (--user=0:0, as Unraid's template and compose.unraid.yaml do), this makes the app's own files in /data belong to
# PUID:PGID, joins the groups that own the Docker and libvirt sockets, and becomes that user for good, without any of root's rights.
#
# One right can stay: Unraid lets only root read its flash drive, where the settings and the parity history are. If there is such a
# file or socket, the app keeps CAP_DAC_OVERRIDE, which is to say file permissions don't stop it. Everything of Unraid's is mounted
# read-only, so it still can't change any of it.
#
# And one exception: libvirt may refuse that user, because it only talks to root or because the host has no user of that number. Then
# the app stays user 0, but without a single one of root's rights.
set -eu

data=${DATA_DIR:-/data}
host=${HOST_ROOT:-/host}
say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

# ---------- started as an ordinary user ----------
if [ "$(id -u)" != 0 ]; then
  mkdir -p "$data" 2>/dev/null || true
  for f in "$data" "$data/config.json" "$data/code"; do
    if [ -e "$f" ] && { [ ! -r "$f" ] || [ ! -w "$f" ]; }; then
      say "This container runs as $(id -u):$(id -g), and that user may not use $f." >&2
      say "On Unraid: edit the container, switch on Advanced View and add --user=0:0 to Extra Parameters." >&2
      say "Elsewhere: chown -R $(id -u):$(id -g) the folder that is mounted at $data." >&2
      exit 1
    fi
  done
  exec "$@"
fi

# ---------- started as root ----------
uid=${PUID:-99}
gid=${PGID:-100}
case "$uid:$gid" in
  *[!0-9:]* | :* | *:)
    say "PUID and PGID are numbers, not $uid and $gid" >&2
    exit 1
    ;;
esac

docker=${DOCKER_HOST:-/var/run/docker.sock}
docker=${docker#unix://}
libvirt=${LIBVIRT_SOCK:-/var/run/libvirt/libvirt-sock}
groups=$gid
keep=
become() {
  setpriv --reuid="$uid" --regid="$gid" --groups="$groups" --no-new-privs \
    --bounding-set="-all$keep" --inh-caps="-all$keep" --ambient-caps="-all$keep" "$@"
}

# the groups that may use the sockets
for s in "$docker" "$libvirt"; do
  [ -S "$s" ] || continue
  g=$(stat -c %g "$s")
  case ",$groups," in *",$g,"*) ;; *) groups="$groups,$g" ;; esac
done

# what only root may use, if it's there at all
only_root=
for f in "$host/config" "$host/emhttp/var.ini" "$host/cron.d/root" "$host/tmp" "$host/sys/firmware/dmi/tables/DMI"; do
  if [ -e "$f" ] && ! become test -r "$f"; then only_root="$only_root $f"; fi
done
for s in "$docker" "$libvirt"; do
  if [ -S "$s" ] && ! become test -w "$s"; then only_root="$only_root $s"; fi
done
if [ -n "$only_root" ]; then keep=,+dac_override; fi

# does libvirt talk to this user?
if [ "$uid" != 0 ] && [ -S "$libvirt" ]; then
  uri=${LIBVIRT_URI:-qemu+unix:///system?mode=legacy&socket=$libvirt}
  if ! become timeout 5 virsh -q -c "$uri" uri > /dev/null 2>&1 && timeout 5 virsh -q -c "$uri" uri > /dev/null 2>&1; then
    say "libvirt here doesn't talk to user $uid, so the app stays user 0, but without any of root's rights"
    uid=0
    gid=0
    keep=
    only_root=
  fi
fi

# only the app's own files, by name, and never through a link: whatever else is in that folder isn't ours
mkdir -p "$data"
if [ "$(stat -c %u "$data")" != "$uid" ] && ! become test -w "$data"; then chown "$uid:$gid" "$data"; fi
for f in config.json history.bin speed.json code; do
  for x in "$data/$f" "$data/$f.tmp" "$data/$f.unreadable"; do
    if [ -f "$x" ] && [ ! -L "$x" ]; then chown -h "$uid:$gid" "$x"; fi
  done
done
if [ -d "$data/icons" ] && [ ! -L "$data/icons" ]; then chown -hR "$uid:$gid" "$data/icons"; fi

if [ -n "$only_root" ]; then
  say "Running as $uid:$gid (groups $groups). Keeps the right to use what only root may:$only_root"
else
  say "Running as $uid:$gid (groups $groups), with no special rights"
fi
exec setpriv --reuid="$uid" --regid="$gid" --groups="$groups" --no-new-privs \
  --bounding-set="-all$keep" --inh-caps="-all$keep" --ambient-caps="-all$keep" "$@"
