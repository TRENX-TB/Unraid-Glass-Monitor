#!/bin/bash
# Tries the finished images the way they're really started:   bash test/image.sh APP_IMAGE DATA_IMAGE
# Checks that they come up healthy on a read-only file system, answer, and never run as root.
set -euo pipefail
app=${1:?APP_IMAGE} data=${2:?DATA_IMAGE}
id=um-test-$$
bad=0

# shellcheck disable=SC2317,SC2329 # called by the trap
clean() {
  docker rm -f "$id" > /dev/null 2>&1 || true
  docker volume rm "$id-host" "$id-data" > /dev/null 2>&1 || true
}
trap clean EXIT
check() { # what, expected, found
  if [ "$2" = "$3" ]; then echo "  ok    $1"; else
    echo "  FAIL  $1: expected '$2', found '$3'"
    bad=1
  fi
}
inside() { docker exec "$id" node -e "$1" 2>&1; }
status_of() { docker exec "$id" sed -n "s/^$1:[[:space:]]*\([^[:space:]]*\).*/\1/p" /proc/1/status; }
start() { # arguments of docker run
  docker rm -f "$id" > /dev/null 2>&1 || true
  docker run -d --name "$id" --read-only --tmpfs /tmp --cap-drop=ALL --security-opt=no-new-privileges:true "$@" > /dev/null
  for _ in $(seq 60); do
    case "$(docker inspect -f '{{.State.Status}} {{.State.Health.Status}}' "$id")" in
      'running healthy') return ;;
      running*) sleep 1 ;;
      *) break ;;
    esac
  done
  docker logs "$id"
}
healthy() { docker inspect -f '{{.State.Status}} {{.State.Health.Status}}' "$id"; }
rights=(--user=0:0 --cap-add=CHOWN --cap-add=DAC_OVERRIDE --cap-add=SETGID --cap-add=SETPCAP --cap-add=SETUID)

echo "The app, as the image starts it"
start -v "$id-data:/data" "$app"
check 'comes up' 'running healthy' "$(healthy)"
check 'user' 99 "$(status_of Uid)"
check 'rights' 0000000000000000 "$(status_of CapEff)"
check 'the page' '200 true' "$(inside 'fetch("http://127.0.0.1:8420/setup").then((r) => console.log(r.status, /script-src/.test(r.headers.get("content-security-policy"))))')"
check 'npm and yarn are gone' '' "$(docker exec "$id" sh -c 'command -v npm npx yarn corepack || true')"
check 'virsh is there' yes "$(docker exec "$id" sh -c 'virsh --version > /dev/null && echo yes')"
check 'the speed test is there' yes "$(docker exec "$id" sh -c 'test -x /usr/local/bin/speed && echo yes')"

echo "Started as root, with files that only root may read, as on Unraid"
docker run --rm --user=0 --entrypoint=sh -v "$id-host:/host" -v "$id-data:/data" "$app" -c '
  mkdir -p /host/emhttp /host/config && echo version=\"7\" > /host/emhttp/var.ini && chmod 700 /host/config
  chown -R 0:0 /data && chmod 600 /data/config.json'
start "${rights[@]}" -v "$id-host:/host:ro" -v "$id-data:/data" "$app"
check 'comes up' 'running healthy' "$(healthy)"
check 'user' 99 "$(status_of Uid)"
check 'group' 100 "$(status_of Gid)"
check 'the one right it keeps: CAP_DAC_OVERRIDE' 0000000000000002 "$(status_of CapEff)"
check 'no way to get more' '0000000000000002 1' "$(status_of CapBnd) $(status_of NoNewPrivs)"
check 'reads what only root may' yes "$(inside 'require("fs").readdirSync("/host/config"); console.log("yes")')"
check 'its settings are its own' '99:100 600' "$(docker exec "$id" stat -c '%u:%g %a' /data/config.json)"

echo "Started as root with another user, and nothing that only root may read"
start "${rights[@]}" -e PUID=1234 -e PGID=1234 -v "$id-data:/data" "$app"
check 'comes up' 'running healthy' "$(healthy)"
check 'user' 1234 "$(status_of Uid)"
check 'rights' 0000000000000000 "$(status_of CapEff)"

echo "Its folder belongs to somebody else"
docker rm -f "$id" > /dev/null
said=$(docker run --rm --name "$id" -v "$id-data:/data" "$app" 2>&1 || true)
check 'says so and stops' yes "$(grep -q 'may not use /data' <<< "$said" && echo yes)"

echo "The data container"
docker volume rm "$id-data" > /dev/null
start -v "$id-data:/data" "$data"
check 'comes up' 'running healthy' "$(healthy)"
check 'user' 99 "$(status_of Uid)"
log=$(docker logs "$id" 2>&1)
check 'shows its code' yes "$(grep -qE 'Code:  [0-9a-f]{32}' <<< "$log" && echo yes)"
check 'answers nobody without it' 401 "$(inside 'fetch("http://127.0.0.1:8421/peer/state").then((r) => console.log(r.status))')"

exit "$bad"
