# One file, two images:
#
#   docker build --pull -t unraid-monitor .                      the app (the last stage)
#   docker build --pull -t unraid-monitor-data --target data .   the older data container, for those who have it
#
# "26-trixie-slim" is Node 26 on Debian 13, always with the newest security fixes: that's what --pull is for. Nothing here needs
# BuildKit, because Unraid's own Docker doesn't come with it.
FROM node:26-trixie-slim AS base

# ---------- the speed test's server: one C file, one static program ----------
FROM base AS speed
RUN apt-get update \
  && apt-get install -y --no-install-recommends gcc libc6-dev \
  && rm -rf /var/lib/apt/lists/*
COPY speed/speed.c /src/
RUN gcc -O2 -Wall -Wextra -fstack-protector-strong -D_FORTIFY_SOURCE=2 -pthread -static -s -o /speed /src/speed.c

# ---------- what both images share ----------
FROM base AS runtime
# virsh for the VMs, and the names of PCI devices. npm and yarn only serve to build things: out with them
RUN apt-get update \
  && apt-get install -y --no-install-recommends libvirt-clients pci.ids \
  && rm -rf /var/lib/apt/lists/* /usr/local/lib/node_modules /opt/yarn-* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg \
  && useradd --system --uid 99 --gid 100 --no-create-home --home-dir /tmp --shell /usr/sbin/nologin app \
  && mkdir /data \
  && chown 99:100 /data
WORKDIR /app
COPY --from=speed /speed /usr/local/bin/speed
COPY package.json LICENSE THIRD_PARTY.md docker-entrypoint.sh ./
COPY server ./server
COPY public ./public
# virsh wants to know where its user keeps things, even one without a name
ENV NODE_ENV=production DATA_DIR=/data HOME=/tmp XDG_CACHE_HOME=/tmp XDG_CONFIG_HOME=/tmp XDG_RUNTIME_DIR=/tmp
VOLUME /data
# Unraid's "nobody" and "users". Started as root instead, the entrypoint sets things up and then becomes this user (PUID, PGID)
USER 99:100
ENTRYPOINT ["sh", "/app/docker-entrypoint.sh"]

# ---------- the older data container: no page. New installs use the app itself, as a client ----------
FROM runtime AS data
LABEL org.opencontainers.image.title="unraid-monitor-data" \
  org.opencontainers.image.description="Hands one Unraid server's readings to Unraid Monitor on another" \
  org.opencontainers.image.licenses="MIT"
EXPOSE 8421 8422
HEALTHCHECK --interval=2m --timeout=10s --start-period=30s --retries=3 CMD ["node", "server/health.js", "8421"]
CMD ["node", "--max-old-space-size=128", "server/data.js"]

# ---------- the web page: esbuild is installed from the lockfile, used, and left behind ----------
FROM base AS page
WORKDIR /src/web-src
COPY web-src/package.json web-src/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web-src ./
RUN npm run build

# ---------- the app ----------
FROM runtime AS app
LABEL org.opencontainers.image.title="unraid-monitor" \
  org.opencontainers.image.description="Watches one or more Unraid servers" \
  org.opencontainers.image.licenses="MIT"
COPY --from=page /src/public/index.html /src/public/scripts.txt ./public/
EXPOSE 8420 8422
HEALTHCHECK --interval=2m --timeout=10s --start-period=30s --retries=3 CMD ["node", "server/health.js", "8420"]
CMD ["node", "--max-old-space-size=256", "server/index.js"]
