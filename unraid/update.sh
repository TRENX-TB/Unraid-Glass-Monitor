#!/bin/bash
# Builds this version on an Unraid server and gets the template you saved there ready for it.
#
#   bash unraid/update.sh          the app
#   bash unraid/update.sh data     the older data container, where you have one
#
# It never changes anything you set. What this version has and your template doesn't is added to it, and the template as it was is
# kept in template-before/. The version you run now stays as NAME:before, for going back.
set -euo pipefail
cd "$(dirname "$0")/.."

case "${1:-app}" in
  app) name=unraid-monitor ;;
  data) name=unraid-monitor-data ;;
  *) echo "Usage: bash unraid/update.sh [data]" >&2; exit 2 ;;
esac
target=${1:-app}
case $target in
  app) template=unraid/my-$name.xml ;;
  # not an .xml name: Community Applications would offer it to new people
  data) template=unraid/data-container.template ;;
esac
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' package.json | head -1)
saved=${TEMPLATES:-/boot/config/plugins/dockerMan/templates-user}
if [ ! -d "$saved" ]; then
  echo "$saved isn't there. Is this an Unraid server with Docker switched on?" >&2
  exit 1
fi

if [ "$target" = data ] && ! grep -qsE "<Repository>$name(:[^<]*)?</Repository>" "$saved"/*.xml; then
  echo "There is no data container here. Every server uses the same app now: run this without \"data\"," >&2
  echo "and choose Client when its setup asks." >&2
  exit 1
fi

# installed from the Apps tab, it runs the published image: building one here would change nothing
published='<Repository>ghcr\.io/trenx-tb/glass-monitor(:[^<]*)?</Repository>'
if [ "$target" = app ] && grep -qsE "$published" "$saved"/*.xml && ! grep -qsE "<Repository>$name(:[^<]*)?</Repository>" "$saved"/*.xml; then
  echo "This server has the app from the Apps tab. Update it there: Docker tab, Check for Updates, then update."
  echo "Nothing was changed."
  exit 0
fi

# ---------- the image ----------
id_of() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }
old=$(id_of "$name:latest")
if [ -n "$old" ] && [ "$old" != "$(id_of "$name:$version")" ]; then # not when this is only a second run
  docker tag "$name:latest" "$name:before"
  echo "Kept the version you have as $name:before"
fi
docker build --pull --target "$target" -t "$name:$version" -t "$name:latest" .

# ---------- the template you saved ----------
# prints file $1 with the entries that only this version has, and with --user=0:0 (see docker-entrypoint.sh for what that's for)
added=
improve() {
  local new='' line path text
  added=
  while IFS= read -r line; do
    path=$(sed -n 's/.* Target="\([^"]*\)".*/\1/p' <<< "$line")
    if ! grep -qF "Target=\"$path\"" "$1"; then
      new+="$line"$'\n'
      added+="$(sed -n 's/.*Config Name="\([^"]*\)".*/\1/p' <<< "$line"), "
    fi
  done < <(grep '<Config ' "$template")
  text=$(NEW="$new" awk '/<\/Container>/ && !d { printf "%s", ENVIRON["NEW"]; d = 1 } { print }' "$1")
  if ! grep -qE '<ExtraParams>[^<]*(--user|-u)[= ]' "$1"; then
    text=$(sed -E 's#<ExtraParams>([^<]*)</ExtraParams>#<ExtraParams>\1 --user=0:0</ExtraParams>#; s#<ExtraParams> *(/>)#<ExtraParams/>#; s#<ExtraParams/>#<ExtraParams>--user=0:0</ExtraParams>#' <<< "$text")
    added+="--user=0:0 in Extra Parameters, "
  fi
  printf '%s\n' "$text" > "$1.new"
}

found=
for f in "$saved"/*.xml; do
  if [ ! -f "$f" ] || ! grep -qE "<Repository>$name(:[^<]*)?</Repository>" "$f"; then continue; fi
  found=1
  improve "$f"
  if [ -z "$added" ]; then
    rm -f "$f.new"
    echo "Your saved template already has everything"
  elif grep -q '</Container>' "$f.new"; then
    mkdir -p template-before
    cp "$f" "template-before/$(basename "$f").$(date +%Y%m%d-%H%M%S)"
    mv "$f.new" "$f"
    echo "Added to your saved template: ${added%, }"
  else
    rm -f "$f.new"
    echo "Could not read $f, so it stays as it was" >&2
  fi
done
if [ -z "$found" ]; then
  # the published template, pointed at the image that was just built here
  sed -e "s#<Name>[^<]*</Name>#<Name>$name</Name>#" -e "s#<Repository>[^<]*</Repository>#<Repository>$name</Repository>#" \
    -e 's#<Registry>[^<]*</Registry>#<Registry/>#' -e 's#<TemplateURL>[^<]*</TemplateURL>#<TemplateURL/>#' \
    "$template" > "$saved/my-$name.xml"
  echo "Added the template"
fi

# ---------- what to do now ----------
ours=$(docker ps --format '{{.Names}} {{.Image}} {{.Ports}}' | grep "unraid-monitor.*8422" || true)
if [ -z "$ours" ] && (exec 3<> /dev/tcp/127.0.0.1/8422) 2> /dev/null; then
  echo "Port 8422 is taken by something else here: choose another number for \"Speed test\" in the next step"
fi
echo
if [ -n "$found" ]; then
  echo "$name $version is built. Now: Docker tab, click the icon of $name, Edit, Apply"
else
  echo "$name $version is built. Now: Docker tab, Add Container, Template: $name, Apply"
  echo "Then open its page: the setup asks whether this is the main one or a client"
fi
