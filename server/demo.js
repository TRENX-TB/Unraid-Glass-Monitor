/* ============================== DEMO MODE: three pretend servers, to look around in without an Unraid server ==============================
   Nothing here is ever saved, exported or mixed with the real servers. What somebody changes in the demo is forgotten with it.
   The page's preview (web-src/build.mjs --preview) uses the same servers, so this file knows nothing of Node or of a browser. */
export function pretend(version) {
  const NOW = Date.now(),
    H = 3600000,
    D = 24 * H,
    TB = 1e12,
    GB = 1e9,
    G = 1073741824,
    M = 1048576;
  let seed = 11;
  const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    },
    wob = (k, p, a) => Math.sin(Date.now() / p + k) * a;
  const C = (name, image, cpu, mem, up, x = {}) => ({
    id: name + '-id',
    name,
    image,
    state: 'running',
    status: '',
    health: '',
    since: NOW - up * D,
    exit: null,
    oom: false,
    error: '',
    _c: cpu,
    cpu,
    mem: mem * M,
    memMax: 64 * G,
    rx: cpu * 90000,
    tx: cpu * 60000,
    restarts: 0,
    policy: 'unless-stopped',
    created: NOW - 40 * D,
    ports: [],
    ip: '',
    net: 'bridge',
    web: '',
    icon: '',
    project: '',
    update: false,
    self: false,
    ...x,
  });
  const P = (h, p) => [{ host: h, port: p || h, type: 'tcp' }],
    off = (e, days) => ({ state: 'exited', cpu: null, mem: null, rx: null, tx: null, exit: e, since: NOW - days * D });
  const disk = (name, label, kind, model, size, used, temp, x = {}) => ({
    name,
    label,
    kind,
    pool: kind === 'pool' ? name.replace(/\d+$/, '') : '',
    dev: 'sd' + 'bcdefghijk'[Math.floor(rnd() * 9)],
    model,
    serial: Math.floor(rnd() * 1e12)
      .toString(36)
      .toUpperCase(),
    ssd: false,
    nvme: false,
    size: size * TB,
    temp,
    hot: 45,
    max: 55,
    asleep: temp === null,
    status: 'DISK_OK',
    state: 'OK',
    ok: true,
    errors: 0,
    reads: 1e6,
    writes: 4e5,
    fs: kind === 'parity' ? '' : 'xfs',
    locked: false,
    mounted: true,
    fsState: '',
    total: used === null ? 0 : size * TB,
    used: (used || 0) * TB,
    free: used === null ? 0 : (size - used) * TB,
    pct: used === null ? null : (used / size) * 100,
    warnAt: 70,
    critAt: 90,
    comment: '',
    rps: 0,
    wps: 0,
    ack: false,
    smart: {
      ok: true,
      hours: 12000 + Math.floor(rnd() * 20000),
      wear: null,
      items: [
        { id: 5, name: 'Reallocated Sectors', v: 0 },
        { id: 197, name: 'Pending Sectors', v: 0 },
        { id: 198, name: 'Offline Uncorrectable', v: 0 },
        { id: 199, name: 'Cable (CRC) Errors', v: 0 },
      ],
      failing: [],
    },
    ...x,
  });
  const nv = (name, label, model, size, used, temp, wear) =>
    disk(name, label, 'pool', model, size, used, temp, {
      ssd: true,
      nvme: true,
      hot: 60,
      max: 70,
      fs: 'btrfs',
      dev: 'nvme0n1',
      smart: {
        ok: true,
        hours: 11206,
        wear,
        items: [
          { id: 'media', name: 'Media Errors', v: 0 },
          { id: 'unsafe', name: 'Unsafe Shutdowns', v: 14, info: true },
        ],
        failing: [],
      },
    });
  const runs = (h, m, test = () => true) => {
    const out = [];
    for (let i = 0; out.length < 5 && i < 400; i++) {
      const d = new Date();
      d.setHours(h, m, 0, 0);
      d.setDate(d.getDate() + i);
      if (d.getTime() > Date.now() && test(d)) out.push(d.getTime());
    }
    return out;
  };
  const job = (name, kind, cron, text, after, last, cmd = '') => ({
    id: name,
    name,
    kind,
    cron,
    text,
    cmd,
    next: after[0] || null,
    after,
    last,
    running: false,
  });
  const svc = (vm = true) =>
    [
      ['web', 'Web Interface', 'Unraid’s own pages', 1, 1],
      ['emhttpd', 'Array Manager', 'emhttpd', 1, 1],
      ['docker', 'Docker', 'Containers', 1, 1],
      ['vms', 'VM Manager', 'libvirt', vm, vm],
      ['smb', 'SMB Shares', 'Windows and Mac file sharing', 1, 1],
      ['nfs', 'NFS Shares', 'Linux file sharing', 0, 0],
      ['ssh', 'SSH', 'Remote terminal', 1, 1],
      ['ntp', 'Clock Sync', 'ntpd', 1, 1],
      ['syslog', 'System Log', 'rsyslogd', 1, 1],
      ['cron', 'Scheduler', 'crond', 1, 1],
      ['avahi', 'Network Discovery', 'Avahi, for Macs', 1, 1],
      ['ups', 'UPS Monitor', 'apcupsd', 1, 1],
      ['tailscale', 'Tailscale', 'Private network', 1, 1],
    ].map(([id, name, desc, on, want]) => ({ id, name, desc, on: !!on, want: !!want }));
  const arr = (disks, par) => {
    const d = disks.filter((x) => x.kind === 'data'),
      t = d.reduce((a, x) => a + x.total, 0),
      u = d.reduce((a, x) => a + x.used, 0);
    return {
      state: 'started',
      label: 'Started',
      note: '',
      total: t,
      used: u,
      free: t - u,
      pct: (u / t) * 100,
      data: d.length,
      disabled: 0,
      missing: 0,
      invalid: 0,
      mover: false,
      parity: {
        has: true,
        valid: true,
        disks: 1,
        running: false,
        paused: false,
        what: '',
        pct: null,
        speed: 0,
        eta: null,
        errors: null,
        history: [18, 49, 80, 110].map((x) => ({
          at: NOW - x * D,
          secs: 68400 + x * 30,
          speed: 256e6 - x * 1e5,
          code: 0,
          errors: 0,
          what: 'Parity Check',
        })),
        ...par,
      },
    };
  };
  const T = (id, name, group, c, x = {}) => ({ id, name, group, c, warn: null, crit: null, ...x });
  const d1 = [
    disk('parity', 'Parity', 'parity', 'ST18000NM000J', 18, null, 36),
    disk('disk1', 'Disk 1', 'data', 'ST18000NM000J', 18, 13.4, 38),
    disk('disk2', 'Disk 2', 'data', 'WDC WD120EDAZ', 12, 9.7, 47),
    disk('disk3', 'Disk 3', 'data', 'WDC WD120EMAZ', 12, 6.1, null),
    disk('disk4', 'Disk 4', 'data', 'WDC WD80EFAX', 8, 5.2, 35),
    nv('cache', 'Cache', 'Samsung SSD 990 PRO', 2, 0.82, 44, 4),
    nv('cache2', 'Cache 2', 'Samsung SSD 990 PRO', 2, null, 43, 4),
    disk('flash', 'Flash', 'boot', 'SanDisk Cruzer Fit', 0.032, 0.0014, null, {
      asleep: false,
      ssd: false,
      smart: null,
      fs: 'vfat',
    }),
  ];
  const d2 = [
    disk('parity', 'Parity', 'parity', 'ST12000VN0008', 12, null, 39),
    disk('disk1', 'Disk 1', 'data', 'ST12000VN0008', 12, 10.6, 40),
    disk('disk2', 'Disk 2', 'data', 'ST12000VN0008', 12, 8.9, 41),
    nv('cache', 'Cache', 'WD Black SN770', 1, 0.31, 48, 11),
  ];
  const d3 = [
    disk('disk1', 'Disk 1', 'data', '', 8, 3.3, 33, { smart: null, rps: null, wps: null }),
    disk('disk2', 'Disk 2', 'data', '', 8, 2.1, null, { smart: null, rps: null, wps: null }),
  ];
  const V = (name, state, cpus, m, cpu, os, x = {}) => ({
    id: name,
    name,
    state,
    cpus,
    mem: m * G,
    memUsed: null,
    _c: cpu,
    cpu,
    rx: state === 'running' ? 24000 : null,
    tx: state === 'running' ? 9000 : null,
    disks: [`/mnt/user/domains/${name}/vdisk1.img`],
    auto: state === 'running',
    os,
    desc: '',
    ...x,
  });
  const servers = [
    {
      id: 'local',
      name: 'Tower',
      type: 'local',
      tone: 0,
      address: '192.0.2.10',
      control: true,
      online: true,
      error: '',
      _b: [18, 46, 52],
      sys: {
        host: 'Tower',
        os: '7.2.3',
        reg: 'Pro',
        model: '',
        cpu: 'Intel Core i7-13700K',
        cores: 16,
        threads: 24,
        ip: '192.0.2.10',
        url: 'http://192.0.2.10',
        boot: NOW - 23 * D,
      },
      cpu: { cores: [], load: [2.41, 2.1, 1.93] },
      mem: { total: 64 * G },
      net: { ifaces: [] },
      io: { r: 4.2e6, w: 1.1e6 },
      temps: [
        T('c', 'Processor', 'CPU', 52, { main: true, crit: 100, warn: 80 }),
        T('c1', 'Core 0', 'CPU', 49, { crit: 100 }),
        T('c2', 'Core 1', 'CPU', 51, { crit: 100 }),
        T('m1', 'Memory Stick 1', 'Memory', 39),
        T('m2', 'Memory Stick 2', 'Memory', 40),
        T('b', 'Motherboard', 'Board', 36),
        T('n', 'Network Card', 'Network', 58, { crit: 100 }),
      ],
      fans: [
        { id: 'f1', name: 'CPU Fan', rpm: 1140, pct: 52 },
        { id: 'f2', name: 'Front Fan', rpm: 760, pct: 41 },
        { id: 'f3', name: 'Rear Fan', rpm: 820, pct: 41 },
      ],
      gpu: [{ id: 'g', name: 'GeForce RTX 3060', temp: 41, pct: 8, memUsed: 1.4 * G, memTotal: 12 * G, watts: 21, fan: 0 }],
      disks: d1,
      array: arr(d1),
      shares: [
        ['appdata', 'Cache', 0.19, 'Container settings'],
        ['backups', 'Cache → Array', 4.8, 'Computers and phones'],
        ['domains', 'Cache', 0.22, 'VM disks'],
        ['media', 'Cache → Array', 24.6, 'Films, series and music'],
        ['photos', 'Cache → Array', 3.4, ''],
        ['isos', 'Array', 0.06, ''],
      ].map(([name, where, u, comment]) => ({ name, where, comment, used: u * TB, free: 15 * TB, pool: '', safe: true })),
      docker: {
        on: true,
        checkedAt: NOW - 5 * H,
        items: [
          C('adguard', 'adguard/adguardhome:latest', 0.3, 92, 23, {
            ports: P(3000).concat(P(53)),
            web: 'http://192.0.2.10:3000/',
          }),
          C('frigate', 'ghcr.io/blakeblackshear/frigate:stable', 9.4, 2150, 6, {
            health: 'healthy',
            ports: P(8971),
            web: 'http://192.0.2.10:8971/',
          }),
          C('grafana', 'grafana/grafana:latest', 0.2, 118, 23, {
            ports: P(3001, 3000),
            web: 'http://192.0.2.10:3001/',
            update: true,
          }),
          C('home-assistant', 'ghcr.io/home-assistant/home-assistant:stable', 1.6, 612, 2, {
            net: 'host',
            web: 'http://192.0.2.10:8123/',
          }),
          C('immich', 'ghcr.io/immich-app/immich-server:release', 2.2, 1480, 11, {
            health: 'healthy',
            ports: P(2283),
            web: 'http://192.0.2.10:2283/',
            update: true,
            project: 'immich',
          }),
          C('jellyfin', 'lscr.io/linuxserver/jellyfin:latest', 3.1, 940, 23, {
            ports: P(8096),
            web: 'http://192.0.2.10:8096/',
          }),
          C('mariadb', 'lscr.io/linuxserver/mariadb:latest', 0.4, 260, 23, { ports: P(3306) }),
          C('mosquitto', 'eclipse-mosquitto:2', 0.1, 12, 23, { ports: P(1883) }),
          C('nextcloud', 'lscr.io/linuxserver/nextcloud:latest', 0.7, 430, 4, {
            health: 'unhealthy',
            ports: P(8443, 443),
            web: 'https://192.0.2.10:8443/',
            restarts: 3,
          }),
          C('paperless', 'ghcr.io/paperless-ngx/paperless-ngx:latest', 0.5, 680, 23, {
            health: 'healthy',
            ports: P(8000),
            web: 'http://192.0.2.10:8000/',
          }),
          C('redis', 'redis:7-alpine', 0.1, 9, 23, {}),
          C('test-build', 'local/test-build:latest', null, 0, 0, off(0, 34)),
          C('unraid-monitor', 'unraid-monitor:latest', 0.2, 71, 9, {
            ports: P(8420),
            web: 'http://192.0.2.10:8420/',
            self: true,
          }),
          C('vaultwarden', 'vaultwarden/server:latest', 0.1, 44, 23, {
            health: 'healthy',
            ports: P(8088, 80),
            web: 'http://192.0.2.10:8088/',
          }),
          C('zigbee2mqtt', 'koenkk/zigbee2mqtt:latest', 0.4, 96, 23, {
            ports: P(8085, 8080),
            web: 'http://192.0.2.10:8085/',
            update: true,
          }),
        ],
      },
      vms: {
        on: true,
        items: [V('Home Lab', 'running', 4, 8, 3.2, 'Debian'), V('Windows 11', 'stopped', 8, 16, null, 'Windows 11')],
      },
      services: svc(),
      jobs: [
        {
          ...job(
            'Sync Photos',
            'script',
            '*/15 * * * *',
            'Every 15 Minutes',
            [1, 2, 3, 4, 5].map((i) => (Math.floor(NOW / 900000) + i) * 900000),
            NOW - 600000,
            '/usr/local/emhttp/plugins/user.scripts/startCustom.php /boot/config/plugins/user.scripts/scripts/Sync Photos/script',
          ),
        },
        job('Mover', 'mover', '40 3 * * *', 'Daily at 03:40', runs(3, 40), null, '/usr/local/sbin/mover'),
        job(
          'Appdata Backup',
          'backup',
          '0 4 * * 1,4',
          'Mondays, Thursdays at 04:00',
          runs(4, 0, (d) => [1, 4].includes(d.getDay())),
          NOW - 2 * D,
          '/usr/local/emhttp/plugins/appdata.backup/scripts/backup.php',
        ),
        job(
          'SSD Trim',
          'trim',
          '0 5 * * 0',
          'Sundays at 05:00',
          runs(5, 0, (d) => !d.getDay()),
          null,
          '/usr/local/emhttp/plugins/dynamix/scripts/ssd_trim',
        ),
        job(
          'Parity Check',
          'parity',
          '0 2 * * 0',
          'First Sunday of the Month at 02:00',
          runs(2, 0, (d) => !d.getDay() && d.getDate() < 8),
          NOW - 18 * D,
          '/usr/local/sbin/mdcmd check NOCORRECT',
        ),
        job('Set Fan Curve', 'script', '', 'When the Array Starts', [], NOW - 23 * D, 'User Scripts: start'),
      ],
      notes: [
        {
          id: 'n1',
          at: NOW - 5 * H,
          title: 'Docker',
          subject: '3 container updates available',
          text: 'grafana, immich, zigbee2mqtt',
          level: 'info',
        },
        {
          id: 'n2',
          at: NOW - 26 * H,
          title: 'Unraid Disk 2 temperature',
          subject: 'Warning [TOWER] - Disk 2 is hot (47 °C)',
          text: 'WDC_WD120EDAZ (sde)',
          level: 'warn',
        },
      ],
      ups: [
        {
          id: 'ups0',
          name: 'Back-UPS 850',
          model: 'Back-UPS ES 850G2',
          state: 'ok',
          status: 'On Mains',
          charge: 100,
          runtime: 2460,
          load: 28,
          watts: 146,
          volts: 239,
          replace: false,
        },
      ],
    },
    {
      id: 'vault',
      name: 'Vault',
      type: 'peer',
      tone: 1,
      address: '192.0.2.11:8421',
      dataOnly: true,
      version,
      control: true,
      online: true,
      error: '',
      _b: [7, 31, 44],
      sys: {
        host: 'Vault',
        os: '7.2.3',
        reg: 'Plus',
        model: 'HP ProLiant MicroServer Gen10',
        cpu: 'AMD Ryzen 5 5600G',
        cores: 6,
        threads: 12,
        ip: '192.0.2.11',
        url: 'http://192.0.2.11',
        boot: NOW - 61 * D,
      },
      cpu: { cores: [], load: [0.62, 0.7, 0.66] },
      mem: { total: 32 * G },
      net: { ifaces: [] },
      io: { r: 1.82e8, w: 2e5 },
      temps: [T('c', 'Processor', 'CPU', 44, { main: true }), T('b', 'Motherboard', 'Board', 33)],
      fans: [{ id: 'f1', name: 'Fan 1', rpm: 690, pct: null }],
      gpu: [],
      disks: d2,
      array: arr(d2, { running: true, what: 'Parity Check', pct: 41.8, speed: 184e6, eta: 38100, errors: 0 }),
      shares: [
        ['appdata', 'Cache', 0.04, ''],
        ['mirror', 'Array', 19.1, 'Copy of Tower'],
      ].map(([name, where, u, comment]) => ({ name, where, comment, used: u * TB, free: 4.5 * TB, pool: '', safe: true })),
      docker: {
        on: true,
        checkedAt: NOW - 9 * H,
        items: [
          C('duplicati', 'lscr.io/linuxserver/duplicati:latest', 0.4, 210, 61, {
            ports: P(8200),
            web: 'http://192.0.2.11:8200/',
          }),
          C('rsync-server', 'axiom/rsync-server:latest', 0.1, 8, 61, { ports: P(873) }),
          C('syncthing', 'syncthing/syncthing:latest', 1.2, 180, 20, {
            health: 'healthy',
            ports: P(8384),
            web: 'http://192.0.2.11:8384/',
          }),
          C('unraid-monitor-data', 'unraid-monitor-data:latest', 0.1, 38, 9, { ports: P(8421), self: true }),
          C('uptime-page', 'nginx:alpine', 0.1, 11, 61, { ports: P(8099, 80) }),
        ],
      },
      vms: { on: false, items: [] },
      services: svc(false),
      jobs: [
        job('Mirror from Tower', 'script', '30 1 * * *', 'Daily at 01:30', runs(1, 30), NOW - 19 * H, 'User Scripts: custom'),
        {
          ...job(
            'Parity Check',
            'parity',
            '0 2 1 * *',
            '1st of the Month at 02:00',
            runs(2, 0, (d) => d.getDate() === 1),
            NOW - 22 * D,
            '/usr/local/sbin/mdcmd check',
          ),
          running: true,
        },
      ],
      notes: [],
      ups: [],
    },
    {
      id: 'offsite',
      name: 'Offsite',
      type: 'api',
      tone: 2,
      address: '198.51.100.4',
      control: false,
      online: true,
      error: '',
      limited: true,
      denied: [],
      _b: [4, 22, 39],
      sys: {
        host: 'Offsite',
        os: '7.2.2',
        reg: 'Basic',
        model: '',
        cpu: 'Intel N100',
        cores: 4,
        threads: 4,
        ip: '198.51.100.4',
        url: 'http://198.51.100.4',
        boot: NOW - 8 * D,
      },
      cpu: { cores: [], load: [] },
      mem: { total: 16 * G },
      net: { ifaces: [] },
      io: {},
      temps: [T('c', 'CPU Package', 'CPU', 39, { main: true })],
      fans: [],
      gpu: [],
      disks: d3,
      array: arr(d3, { has: false, valid: false, history: [] }),
      shares: [{ name: 'offsite-backup', where: '', comment: '', used: 5.4 * TB, free: 10.6 * TB, pool: '', safe: true }],
      docker: {
        on: true,
        items: [
          C('duplicati', 'lscr.io/linuxserver/duplicati:latest', null, 0, 0, {
            since: 0,
            status: 'Up 8 days',
            mem: null,
            rx: null,
            tx: null,
            restarts: null,
            web: 'http://198.51.100.4:8200/',
          }),
          C('wireguard', 'lscr.io/linuxserver/wireguard:latest', null, 0, 0, {
            since: 0,
            status: 'Up 8 days',
            mem: null,
            rx: null,
            tx: null,
            restarts: null,
          }),
        ],
      },
      vms: { on: false, items: [] },
      services: [],
      jobs: [
        job(
          'Mover',
          'mover',
          '0 */6 * * *',
          'Every 6 Hours',
          [0, 6, 12, 18]
            .flatMap((h) => runs(h, 0))
            .sort((a, b) => a - b)
            .slice(0, 5),
          null,
        ),
      ],
      notes: [],
      ups: [],
    },
  ];
  for (const s of servers) s.reach = 'online';
  const st = {
    version,
    setup: { needed: false },
    waiting: [],
    update: { latest: version, newer: false, auto: true, repo: '' },
    control: true,
    password: false,
    unit: 'C',
    servers,
    checks: [
      { id: 'k1', name: 'Router', target: 'http://192.0.2.1/', ok: true, ms: 4, why: '', up: 100, since: NOW - 40 * D },
      { id: 'k2', name: 'Internet', target: '1.1.1.1:443', ok: true, ms: 11, why: '', up: 99.93, since: NOW - 3 * D },
    ],
    watch: { 'local/container/home-assistant': true },
    rules: {
      offline: true,
      temps: true,
      cpuTemp: 85,
      disks: true,
      space: true,
      spaceAt: 95,
      load: true,
      apps: true,
      services: true,
      ups: true,
      checks: true,
      unraid: false,
    },
    send: {
      level: 'all',
      ended: true,
      ntfy: { url: 'https://ntfy.sh', topic: 'my-servers', token: false },
      discord: null,
      telegram: null,
      webhook: null,
    },
    alerts: [
      {
        key: 'local/disk-temp-disk2',
        since: NOW - 48 * 60000,
        level: 'warn',
        title: 'Disk 2 Is Hot',
        text: '47 °C. Unraid’s limit is 45 °C',
        server: 'local',
        name: 'Tower',
        screen: 'disk:disk2',
        muted: false,
      },
      {
        key: 'local/sick-nextcloud',
        since: NOW - 3 * H,
        level: 'warn',
        title: 'nextcloud Is Unhealthy',
        text: 'It’s running, but its own health check fails',
        server: 'local',
        name: 'Tower',
        screen: 'container:nextcloud-id',
        muted: false,
      },
    ],
    speed: null,
    log: [
      {
        key: 'a',
        server: 'offsite',
        name: 'Offsite',
        level: 'crit',
        title: 'Offsite Is Offline',
        text: 'No answer',
        since: NOW - 8 * D,
        until: NOW - 8 * D + 11 * 60000,
      },
      {
        key: 'b',
        server: 'local',
        name: 'Tower',
        level: 'crit',
        title: 'Running on Battery',
        text: '',
        since: NOW - 12 * D,
        until: NOW - 12 * D + 4 * 60000,
      },
    ],
  };
  function live() {
    st.now = Date.now();
    servers.forEach((s, i) => {
      if (!s.online) return;
      const [c, m, t] = s._b,
        load = c + wob(i, 7000, c * 0.35) + wob(i * 3, 2300, c * 0.2);
      s.cpu.pct = Math.max(1, load);
      s.mem.pct = m + wob(i, 60000, 1.5);
      s.mem.used = (s.mem.total * s.mem.pct) / 100;
      s.cpu.temp = Math.round((t + (load - c) * 0.4) * 10) / 10;
      s.temps[0].c = s.cpu.temp;
      s.net.rx = Math.max(0, (i ? 9e5 : 6.2e6) * (1 + wob(i, 5000, 0.5)));
      s.net.tx = Math.max(0, (i ? 2e5 : 1.4e6) * (1 + wob(i + 2, 4000, 0.5)));
      s.docker.items.forEach((x, k) => {
        if (x.state === 'running' && x._c !== null) {
          x.cpu = Math.max(0, Math.round(x._c * (1 + wob(k, 3100 + k * 90, 0.25)) * 100) / 100);
          x.rx = x.cpu * 9e4;
          x.tx = x.cpu * 5e4;
        }
      });
      s.vms.items.forEach((v) => {
        if (v.state === 'running') v.cpu = Math.max(0.2, 3.2 + wob(1, 4000, 1.4));
      });
      if (s.array.parity.running) {
        s.array.parity.pct = Math.min(99, s.array.parity.pct + 0.0008);
        s.array.parity.eta -= 3;
      }
    });
    st.speed = latest();
    st.checks.forEach((k, i) => {
      if (k.ok) k.ms = Math.max(2, Math.round((i ? 11 : 4) + wob(i, 5000, 2)));
    });
    return JSON.parse(JSON.stringify(st));
  }
  function series(key, r) {
    const [step, n] = { '1h': [20, 180], '24h': [300, 288], '7d': [1800, 336], '30d': [7200, 360] }[r] || [300, 288],
      end = Math.ceil(Date.now() / 1000 / step) * step * 1000,
      [id, k, name, sub] = key.split('/'),
      s = servers.find((x) => x.id === id);
    if (id !== 'k' && !s) return null;
    if (s && s.type === 'api' && (k === 'c' || k === 'v')) return null;
    const h0 = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7),
      noise = (i, q) => {
        const x = Math.sin((i + (h0 % 997)) * q) * 43758.5453;
        return x - Math.floor(x);
      },
      dsk = k === 'd' && s.disks.find((d) => d.name === name),
      con = k === 'c' && s.docker.items.find((c) => c.name === name);
    const b =
      id === 'k'
        ? [k === 'k1' ? 4 : 11, 5, 0.1]
        : k === 'cpu'
          ? [s._b[0], s._b[0] * 1.1, 0.8]
          : k === 'mem'
            ? [s._b[1], 5, 0.3]
            : k === 'temp'
              ? [s._b[2], 7, 0.7]
              : k === 'rx'
                ? [s._b[0] * 3e5, s._b[0] * 6e5, 0.9]
                : k === 'tx'
                  ? [s._b[0] * 9e4, s._b[0] * 2e5, 0.9]
                  : dsk
                    ? [dsk.temp === null ? 31 : dsk.temp - 3, 5, 0.6]
                    : con
                      ? sub === 'mem'
                        ? [(con.mem || 1e8) * 0.92, (con.mem || 1e8) * 0.1, 0.2]
                        : [Math.max(0.05, con._c || 0.1) * 0.8, Math.max(0.1, con._c || 0.1), 0.9]
                      : [3, 3, 0.8];
    const v = [];
    for (let i = 0; i < n; i++) {
      const t = new Date(end - (n - i) * step * 1000),
        hr = t.getHours() + t.getMinutes() / 60,
        dayw = r === '1h' ? 0.4 + 0.3 * Math.sin(i / 23 + h0) : Math.max(0, Math.sin(((hr - 9) / 24) * 2 * Math.PI)) * 0.7,
        spike = hr > 3.6 && hr < 5 && r !== '1h' ? 0.8 : 0;
      const x =
        b[0] +
        b[1] *
          (dayw * 0.5 +
            spike * b[2] * 0.7 +
            (noise(i, 12.9898) - 0.5) * b[2] * 0.5 +
            (noise(Math.floor(i / 7), 78.233) - 0.5) * b[2] * 0.6) -
        (dsk && dsk.temp === null && i > n * 0.8 ? 1e9 : 0);
      v.push(x < -1e8 ? null : Math.max(0, Math.round(x * 100) / 100));
    }
    return { step, end, v };
  }
  const speed = {
    names: { a1: 'Sam’s iPhone' },
    log: [
      {
        id: 't1',
        at: NOW - 3 * H,
        server: 'local',
        name: 'Tower',
        dev: 'a1',
        kind: 'iPhone',
        app: 'Safari',
        ip: '192.0.2.42',
        down: 1184,
        up: 962,
        ping: 2.9,
        jitter: 0.8,
        pingDown: 14,
        pingUp: 21,
        pingBoth: null,
        browser: 3.6,
        again: 0.11,
        bytes: 1.9e9,
        mode: 'speed',
      },
      {
        id: 't2',
        at: NOW - 28 * H,
        server: 'local',
        name: 'Tower',
        dev: 'a2',
        kind: 'Mac',
        app: 'Chrome',
        ip: '192.0.2.30',
        down: 9402,
        up: 9391,
        ping: 0.19,
        jitter: 0.05,
        pingDown: 1.2,
        pingUp: 1.1,
        pingBoth: 2.6,
        bothDown: 8100,
        bothUp: 7900,
        browser: 0.4,
        again: 0,
        bytes: 2.4e10,
        mode: 'bloat',
      },
      {
        id: 't3',
        at: NOW - 6 * D,
        server: 'vault',
        name: 'Vault',
        dev: 'a3',
        kind: 'iPad',
        app: 'Safari',
        ip: '192.0.2.55',
        down: 713,
        up: 640,
        ping: 3.4,
        jitter: 1.1,
        pingDown: 44,
        pingUp: 71,
        pingBoth: null,
        browser: 4.4,
        again: 0.3,
        bytes: 1.1e9,
        mode: 'speed',
      },
    ],
  };
  const latest = () => {
    const e = speed.log[0];
    return e ? { ...e, who: speed.names[e.dev] || '' } : null;
  };
  const sysOf = (s) => {
    const api = s.type === 'api',
      i = servers.indexOf(s),
      thr = s.sys.threads,
      big = i === 0;
    const m = {
        total: s.mem.total,
        used: s.mem.used || s.mem.total * 0.4,
        available: s.mem.total - (s.mem.used || 0),
        cache: s.mem.total * 0.31,
      },
      docker = s.docker.items.reduce((a, c) => a + (c.mem || 0), 0),
      vms = s.vms.items.filter((v) => v.state === 'running').reduce((a, v) => a + v.mem, 0);
    const mod = (slot, bytes, type, speed, maker, part) => ({
        slot,
        bank: '',
        bytes,
        type,
        form: 'DIMM',
        speed,
        rated: speed,
        maker,
        part,
      }),
      pci = (slot, group, kind, name, maker, driver, iommu, link = '', less = '') => ({
        slot,
        group,
        kind,
        name,
        maker,
        driver,
        iommu,
        link,
        less,
      });
    const base = {
      board: big
        ? {
            maker: 'ASUSTeK COMPUTER INC.',
            model: 'PRIME Z790-P',
            version: 'Rev 1.xx',
            product: '',
            bios: '1812',
            biosDate: '05/20/2026',
          }
        : {
            maker: 'HPE',
            model: 'MicroServer Gen10',
            version: '',
            product: 'HP ProLiant MicroServer Gen10',
            bios: '5.12',
            biosDate: '11/02/2025',
          },
      kernel: '6.12.54-Unraid',
      uefi: true,
      tasks: big ? 1184 : 612,
      at: Date.now(),
    };
    const cpu = {
      model: s.sys.cpu,
      sockets: 1,
      cores: s.sys.cores,
      threads: thr,
      microcode: api ? '' : '0x12c',
      virt: api ? '' : big ? 'Intel VT-x' : 'AMD-V',
      hvm: api ? null : big,
      iommu: api ? null : big ? 21 : 0,
      caches: api
        ? []
        : big
          ? [
              { level: 1, type: 'Data', bytes: 49152 },
              { level: 1, type: 'Instruction', bytes: 32768 },
              { level: 2, type: 'Unified', bytes: 2097152 },
              { level: 3, type: 'Unified', bytes: 31457280 },
            ]
          : [
              { level: 1, type: 'Data', bytes: 32768 },
              { level: 2, type: 'Unified', bytes: 524288 },
              { level: 3, type: 'Unified', bytes: 16777216 },
            ],
      governor: api ? '' : big ? 'powersave' : 'ondemand',
      driver: api ? '' : big ? 'intel_pstate' : 'acpi-cpufreq',
      maxMhz: big ? 5400 : i === 1 ? 4400 : 3400,
      eff: big ? [16, 17, 18, 19, 20, 21, 22, 23] : [],
      mhz: api ? [] : Array.from({ length: thr }, (_, k) => 1100 + ((k * 731) % 2900)),
      loads: Array.from({ length: thr }, (_, k) =>
        Math.max(1, Math.min(100, Math.round(s._b[0] * (0.4 + ((k * 37) % 17) / 9) + wob(k, 1700 + k * 60, 8)))),
      ),
      load: s.cpu.load,
    };
    if (api)
      return {
        ...base,
        limited: true,
        board: { maker: 'CWWK', model: 'CW-N100-NAS', version: '', product: '', bios: '', biosDate: '' },
        cpu,
        mem: {
          ...m,
          modules: [mod('DIMM 0', 16 * G, 'DDR5', 4800, 'Crucial', 'CT16G48C40S5')],
          slots: 1,
          max: 0,
          ecc: '',
          swapUsed: 0,
        },
        pci: null,
        usb: null,
        plugins: null,
        fs: [],
        data: null,
        tasks: 0,
        net: [
          {
            name: 'eth0',
            mac: '00:e0:4c:68:01:22',
            mtu: 1500,
            speed: 2500,
            up: true,
            real: true,
            card: '',
            driver: '',
            errors: 0,
            rxTotal: 0,
            txTotal: 0,
          },
        ],
      };
    return {
      ...base,
      full: true,
      cpu,
      cmdline: 'BOOT_IMAGE=/bzimage initrd=/bzroot' + (big ? ' intel_iommu=on iommu=pt' : ''),
      data: { where: 'Cache', array: false },
      mem: {
        ...m,
        free: m.available * 0.22,
        shared: 1.6 * G,
        dirty: 3.1 * M,
        swapTotal: 0,
        swapUsed: 0,
        docker,
        vms,
        arc: 0,
        system: Math.max(0, m.used - docker - vms),
        max: big ? 192 * G : 64 * G,
        ecc: '',
        slots: big ? 4 : 2,
        modules: big
          ? [
              mod('DIMM_A2', 32 * G, 'DDR5', 5600, 'G Skill Intl', 'F5-5600J3036D32G'),
              mod('DIMM_B2', 32 * G, 'DDR5', 5600, 'G Skill Intl', 'F5-5600J3036D32G'),
            ]
          : [
              mod('DIMM 0', 16 * G, 'DDR4', 3200, 'Kingston', 'KVR32N22D8/16'),
              mod('DIMM 1', 16 * G, 'DDR4', 3200, 'Kingston', 'KVR32N22D8/16'),
            ],
      },
      net: big
        ? [
            {
              name: 'eth0',
              mac: '24:5e:be:4a:11:08',
              mtu: 9000,
              speed: 10000,
              up: true,
              real: true,
              card: 'Aquantia AQC113CS NBase-T',
              driver: 'atlantic',
              errors: 0,
              rxTotal: 8.42e12,
              txTotal: 2.13e13,
            },
            {
              name: 'eth1',
              mac: '24:5e:be:4a:11:09',
              mtu: 1500,
              speed: null,
              up: false,
              real: true,
              card: 'Intel I226-V',
              driver: 'igc',
              errors: 0,
              rxTotal: 0,
              txTotal: 0,
            },
          ]
        : [
            {
              name: 'eth0',
              mac: '94:40:c9:22:7f:03',
              mtu: 1500,
              speed: 1000,
              up: true,
              real: true,
              card: 'Broadcom NetXtreme BCM5720',
              driver: 'tg3',
              errors: 14,
              rxTotal: 2.1e13,
              txTotal: 9.2e11,
            },
          ],
      fs: [
        { name: 'Docker Storage', total: 107 * GB, used: (big ? 41 : 14) * GB },
        { name: 'System in Memory', total: s.mem.total / 2, used: 1.1 * G },
        { name: 'Flash Drive', total: 32 * GB, used: 1.4 * GB },
      ],
      pci: big
        ? [
            pci(
              '01:00.0',
              'Graphics',
              'Graphics',
              'GeForce RTX 3060 Lite Hash Rate',
              'NVIDIA',
              'nvidia',
              15,
              'PCIe 1 x16',
              'PCIe 4 x16',
            ),
            pci('00:17.0', 'Storage', 'SATA controller', 'Raptor Lake SATA AHCI Controller', 'Intel', 'ahci', 6),
            pci(
              '03:00.0',
              'Storage',
              'SAS controller',
              'SAS3008 PCI-Express Fusion-MPT SAS-3',
              'Broadcom / LSI',
              'mpt3sas',
              17,
              'PCIe 3 x4',
              'PCIe 3 x8',
            ),
            pci('02:00.0', 'Storage', 'NVMe', 'NVMe SSD Controller S4LV008', 'Samsung', 'nvme', 16, 'PCIe 4 x4'),
            pci('05:00.0', 'Network', 'Ethernet', 'AQC113CS NBase-T', 'Aquantia', 'atlantic', 18, 'PCIe 3 x4'),
            pci('06:00.0', 'Network', 'Ethernet', 'Ethernet Controller I226-V', 'Intel', 'igc', 19, 'PCIe 2 x1'),
            pci(
              '00:14.0',
              'USB',
              'USB controller',
              'Raptor Lake USB 3.2 Gen 2x2 (20 Gb/s) XHCI Host Controller',
              'Intel',
              'xhci_hcd',
              4,
            ),
            pci('01:00.1', 'Sound', 'Sound', 'GA106 High Definition Audio Controller', 'NVIDIA', '', 15, 'PCIe 4 x16'),
          ]
        : [
            pci('00:11.0', 'Storage', 'SATA controller', 'FCH SATA Controller [AHCI mode]', 'AMD', 'ahci', null),
            pci('02:00.0', 'Network', 'Ethernet', 'NetXtreme BCM5720', 'Broadcom', 'tg3', null, 'PCIe 2 x2'),
          ],
      usb: big
        ? [
            { id: '1-4', name: 'Cruzer Fit', maker: 'SanDisk', code: '0781:5571', mbps: 480 },
            { id: '1-7', name: 'Back-UPS ES 850G2', maker: 'American Power Conversion', code: '051d:0002', mbps: 12 },
            { id: '1-9', name: 'Sonoff Zigbee 3.0 USB Dongle Plus', maker: 'ITead', code: '10c4:ea60', mbps: 12 },
          ]
        : [{ id: '1-1', name: 'Ultra Fit', maker: 'SanDisk', code: '0781:5583', mbps: 5000 }],
      plugins: (big
        ? [
            ['appdata.backup', '2026.10.11'],
            ['community.applications', '2026.12.02'],
            ['dynamix.system.temp', '2026.08.17'],
            ['fix.common.problems', '2026.11.09'],
            ['nvidia-driver', '2026.12.01'],
            ['unassigned.devices', '2026.11.22'],
            ['user.scripts', '2026.07.30'],
          ]
        : [
            ['community.applications', '2026.12.02'],
            ['user.scripts', '2026.07.30'],
          ]
      ).map(([name, version]) => ({ name, version })),
    };
  };
  const find = (id) => servers.find((s) => s.id === id),
    bad = (m) => {
      throw new Error(m);
    };
  const API = {
    '/api/speed': () => JSON.parse(JSON.stringify(speed)),
    '/api/speed/start': () => ({ key: 'demo', port: 8422, sim: { http: '', ws: '', q: '' } }),
    '/api/speed/save': (b) => {
      const e = { ...b, id: 't' + Date.now(), at: Date.now(), name: find(b.server).name, ip: '192.0.2.23' };
      speed.log.unshift(e);
      speed.log.length = Math.min(speed.log.length, 50);
      return e;
    },
    '/api/speed/name': (b) => {
      if (b.name) speed.names[b.dev] = b.name;
      else delete speed.names[b.dev];
    },
    '/api/speed/remove': (b) => {
      speed.log = b.id === 'all' ? [] : speed.log.filter((e) => e.id !== b.id);
    },
    '/api/notes/hide': (b) => {
      for (const s of servers) for (const n of s.notes) if (b.keys.includes(`${s.id}/${n.id}`)) n.hidden = b.on !== false;
    },
    '/api/servers/tone': (b) => {
      find(b.id).tone = b.tone;
    },
    '/api/system': (q) => sysOf(find(q.get('s'))),
    '/api/procs': (q) => {
      const s = find(q.get('s'));
      if (s.type === 'api') bad('Unraid’s API doesn’t list processes. A client there does');
      const one = (name, cpu, m, pid, box = '', vm = false) => ({
        name,
        cpu: Math.max(0, Math.round(cpu * (1 + wob(pid, 1900, 0.3)) * 100) / 100),
        mem: m * M,
        pid,
        box,
        vm,
        threads: 4,
      });
      return {
        count: s.id === 'local' ? 412 : 218,
        at: Date.now(),
        list: [
          one('qemu-system-x86', 3.2, 8310, 21877, '', true),
          one('frigate.detecto', 5.1, 980, 14021, 'frigate'),
          one('ffmpeg', 2.4, 210, 14077, 'frigate'),
          one('jellyfin', 1.8, 890, 9210, 'jellyfin'),
          one('immich', 1.3, 1210, 11893, 'immich'),
          one('python3', 1.1, 580, 7741, 'home-assistant'),
          one('shfs', 0.9, 96, 5120),
          one('mariadbd', 0.3, 248, 8801, 'mariadb'),
          one('unraidd', 0.3, 0, 4711),
          one('smbd', 0.2, 31, 6034),
          one('php-fpm', 0.2, 64, 3990),
          one('node', 0.2, 71, 16004, 'unraid-monitor'),
          one('dockerd', 0.1, 142, 5890),
          one('nginx', 0.1, 22, 3921),
          one('kworker/3:1', 0, 0, 77),
        ],
      };
    },
    '/api/sleep': (q) => {
      const d = find(q.get('s')).disks.find((x) => x.name === q.get('d'));
      return !d || d.ssd
        ? {}
        : { minutes: 1440, awake: d.asleep ? 37 : 100, woke: d.asleep ? 2 : 0, since: d.asleep ? NOW - 5.2 * H : 0 };
    },
    '/api/state': live,
    '/api/history': (q) =>
      Object.fromEntries(
        (q.get('k') || '')
          .split('|')
          .map((k) => [k, series(k, q.get('r'))])
          .filter(([, v]) => v),
      ),
    '/api/code': () => ({ code: '5f0c1d9ab2e74c6688d1a03fe2b7c945' }),
    '/api/logs': (q) => {
      const n = q.get('id').replace(/-id$/, ''),
        L = [
          'Starting ' + n,
          'Configuration loaded from /config',
          'Listening on 0.0.0.0',
          'Connected to database',
          'Health check answered in 12 ms',
          'WARNING slow answer from upstream (1.8 s)',
          'Scheduled job finished in 3.1 s',
          'ERROR connection reset by peer, trying again',
          'Connected again',
        ];
      return {
        lines: Array.from({ length: 40 }, (_, i) => {
          const m = L[i < 4 ? i : 4 + ((i * 7) % 5)];
          return { t: Date.now() - (40 - i) * 47000, m, l: /ERROR/.test(m) ? 'e' : /WARNING/.test(m) ? 'w' : '' };
        }),
      };
    },
    '/api/action': (b) => {
      const s = find(b.server);
      if (b.kind === 'container') {
        const c = s.docker.items.find((x) => x.id === b.id);
        if (b.what === 'stop') Object.assign(c, { ...off(0, 0), health: '' }, { since: Date.now() });
        else
          Object.assign(c, {
            state: 'running',
            since: Date.now(),
            exit: null,
            health: c.health === 'unhealthy' ? 'starting' : c.health,
            _c: c._c ?? 0.2,
            mem: c.mem || 60 * M,
          });
      } else {
        const v = s.vms.items.find((x) => x.id === b.id);
        v.state = { start: 'running', stop: 'stopped', force: 'stopped', restart: 'running', pause: 'paused', resume: 'running' }[
          b.what
        ];
        if (v.state !== 'running') v.cpu = v.rx = v.tx = null;
        else v.rx = v.tx = 9000;
      }
    },
    '/api/servers/add': (b) => {
      if (!b.url) bad('Type an address');
      if (!b.key) bad(b.type === 'peer' ? 'Type the code' : 'Paste the API key');
      const x = JSON.parse(JSON.stringify(servers[1]));
      x.id = 's' + Date.now();
      x.type = b.type;
      x.name = b.name || 'New Server';
      x.tone = servers.length;
      x.address = b.url;
      servers.push(x);
      return { id: x.id, name: x.name };
    },
    '/api/servers/rename': (b) => {
      const s = find(b.id);
      s.name = b.name || s.sys.host;
    },
    '/api/servers/move': (b) => {
      const i = servers.findIndex((s) => s.id === b.id),
        j = i + b.by;
      [servers[i], servers[j]] = [servers[j], servers[i]];
    },
    '/api/servers/remove': (b) => {
      servers.splice(
        servers.findIndex((s) => s.id === b.id),
        1,
      );
      st.alerts = st.alerts.filter((a) => a.server !== b.id);
    },
    '/api/checks/add': (b) => {
      if (!b.target) bad('Type an address');
      if (st.checks.length >= 20) bad('That’s enough checks for a demo');
      const c = {
        id: 'k' + Date.now(),
        name: b.name || b.target,
        target: b.target,
        ok: true,
        ms: 9,
        why: '',
        up: 100,
        since: Date.now(),
      };
      st.checks.push(c);
      return c;
    },
    '/api/checks/remove': (b) => {
      st.checks = st.checks.filter((c) => c.id !== b.id);
    },
    '/api/watch': (b) => {
      const k = `${find(b.server).id}/${b.kind}/${b.name}`;
      if (b.on && Object.keys(st.watch).length < 200) st.watch[k] = true;
      else delete st.watch[k];
    },
    '/api/mute': (b) => {
      const a = st.alerts.find((x) => x.key === b.key);
      if (a) a.muted = b.on;
    },
    '/api/log/clear': () => {
      st.log = [];
    },
    '/api/rules': (b) => {
      for (const k of Object.keys(st.rules))
        if (k in b) st.rules[k] = typeof st.rules[k] === 'boolean' ? !!b[k] : Number(b[k]) || 90;
    },
    '/api/unit': (b) => {
      st.unit = b.unit === 'F' ? 'F' : 'C';
    },
    '/api/updates': () => {
      servers.forEach((s) => {
        if (s.docker.checkedAt) s.docker.checkedAt = Date.now();
      });
    },
    '/api/send/test': () => {},
    '/api/logout': () => {},
    '/api/send': (b) => {
      for (const k of ['level', 'ended']) if (k in b) st.send[k] = b[k];
      if (b.ntfy && !/^[\w-]+$/.test(b.ntfy.topic)) bad('A topic is letters, numbers, - and _');
      for (const k of ['ntfy', 'discord', 'telegram', 'webhook'])
        if (k in b)
          st.send[k] = b[k] && (k === 'discord' ? true : { ...b[k], url: b[k].url || (k === 'ntfy' ? 'https://ntfy.sh' : '') });
    },
  };
  return API;
}
