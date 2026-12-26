// What another server sends is only data: it gets the form this app expects before anything uses it. A field of the wrong kind
// becomes empty, long lists and texts are cut, and what isn't known here is left out. So a broken or hostile server can show
// nonsense about itself, and nothing more.
const text = (max) => (v) =>
  typeof v === 'string' || typeof v === 'number'
    ? String(v)
        .replace(/\p{Cc}/gu, (c) => (c === '\n' ? c : ''))
        .slice(0, max)
    : '';
const str = text(300);
const long = text(4000);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const flag = (v) => v === true;
const maybe = (v) => (typeof v === 'boolean' ? v : null);
const either = (v) => (typeof v === 'number' ? num(v) : str(v));
const like = (re) => (v) => (typeof v === 'string' && v.length < 2000 && re.test(v) ? v : '');
const link = like(/^https?:\/\//i);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (of, max) => (v) =>
  Array.isArray(v)
    ? v
        .slice(0, max)
        .map(of)
        .filter((x) => x !== null && x !== '')
    : [];

/** @param fields what it can have @param always the ones that are there even when they weren't sent */
const object =
  (fields, always = [], otherwise = null) =>
  (v) => {
    if (!isObject(v)) return typeof otherwise === 'function' ? otherwise() : otherwise;
    const out = {};
    for (const [k, read] of Object.entries(fields)) if (Object.hasOwn(v, k) || always.includes(k)) out[k] = read(v[k]);
    return out;
  };
const part = (fields) => object(fields, [], () => ({}));
const named = (fields) => object({ ...fields, name: str }, ['name']);

const amount = { total: num, used: num };
const smart = object(
  {
    ok: flag,
    hours: num,
    wear: num,
    items: list(object({ id: either, name: str, v: num, info: flag }, ['v']), 50),
    failing: list(str, 50),
  },
  ['ok', 'items', 'failing'],
);
const disk = named({
  label: str,
  kind: str,
  pool: str,
  dev: str,
  model: str,
  serial: str,
  ssd: flag,
  nvme: flag,
  size: num,
  temp: num,
  hot: num,
  max: num,
  asleep: flag,
  status: str,
  state: str,
  ok: flag,
  errors: num,
  reads: num,
  writes: num,
  fs: str,
  locked: flag,
  mounted: flag,
  fsState: str,
  total: num,
  used: num,
  free: num,
  pct: num,
  warnAt: num,
  critAt: num,
  comment: str,
  rps: num,
  wps: num,
  smart,
  ack: flag,
});
const container = object(
  {
    id: str,
    name: str,
    image: str,
    state: str,
    status: str,
    health: str,
    since: num,
    exit: num,
    oom: flag,
    error: str,
    cpu: num,
    mem: num,
    memMax: num,
    rx: num,
    tx: num,
    restarts: num,
    policy: str,
    created: num,
    ports: list(object({ host: num, port: num, type: str }), 200),
    ip: str,
    net: str,
    web: link,
    icon: like(/^[0-9a-f]{16}$/),
    iconUrl: link,
    project: str,
    update: maybe,
    auto: maybe,
    self: flag,
  },
  ['id', 'name', 'state', 'status', 'exit', 'cpu', 'mem', 'ports'],
);
const vm = object(
  {
    id: str,
    name: str,
    state: str,
    cpus: num,
    mem: num,
    rss: num,
    memUsed: num,
    cpu: num,
    rx: num,
    tx: num,
    disk: num,
    disks: list((v) => (isObject(v) ? object({ dev: str, file: str, src: str, bus: str, type: str, size: num })(v) : str(v)), 50),
    auto: maybe,
    os: str,
    desc: long,
  },
  ['id', 'name', 'state', 'cpu'],
);
const parity = object(
  {
    has: flag,
    valid: flag,
    disks: num,
    running: flag,
    paused: flag,
    what: str,
    pct: num,
    speed: num,
    eta: num,
    errors: num,
    history: list(object({ at: num, secs: num, speed: num, code: num, errors: num, what: str, size: num }, ['at']), 100),
  },
  ['has', 'valid', 'running', 'history'],
  () => ({ has: false, valid: false, running: false, history: [] }),
);
const group = (item, max) =>
  object({ on: flag, items: list(item, max), error: str, checkedAt: num }, ['on', 'items'], () => ({ on: false, items: [] }));

const server = {
  online: flag,
  error: str,
  at: num,
  version: str,
  control: flag,
  dataOnly: flag,
  limited: flag,
  denied: list(str, 50),
  sys: part({
    uid: str,
    host: str,
    comment: str,
    os: str,
    model: str,
    cpu: str,
    cores: num,
    threads: num,
    ip: str,
    tz: str,
    reg: str,
    url: link,
    boot: num,
  }),
  cpu: part({ pct: num, cores: list(num, 1024), load: list(num, 3), temp: num, tempMax: num }),
  mem: part({ ...amount, pct: num, cache: num, swap: num }),
  net: part({ rx: num, tx: num, ifaces: list(named({ rx: num, tx: num, errors: num }), 100) }),
  io: part({ r: num, w: num }),
  box: part(amount),
  temps: list(named({ id: str, group: str, c: num, crit: num, warn: num, main: flag }), 500),
  fans: list(named({ id: str, rpm: num, pct: num }), 100),
  gpu: list(named({ id: str, temp: num, pct: num, memUsed: num, memTotal: num, watts: num, fan: num }), 32),
  array: object(
    {
      state: str,
      label: str,
      note: str,
      ...amount,
      free: num,
      pct: num,
      data: num,
      disabled: num,
      missing: num,
      invalid: num,
      mover: flag,
      parity,
    },
    ['state', 'pct', 'parity'],
  ),
  disks: list(disk, 200),
  shares: list(named({ comment: str, used: num, free: num, pool: str, where: str, safe: flag }), 1000),
  docker: group(container, 1000),
  vms: group(vm, 300),
  services: list(named({ id: str, desc: str, on: flag, want: flag }), 200),
  jobs: list(
    named({ id: str, kind: str, cron: str, text: str, cmd: long, next: num, after: list(num, 10), last: num, running: flag }),
    500,
  ),
  notes: list(
    object({ id: str, at: num, title: str, subject: str, text: long, level: str }, ['id', 'title', 'subject', 'text']),
    200,
  ),
  ups: list(
    named({
      id: str,
      model: str,
      state: str,
      status: str,
      replace: flag,
      charge: num,
      runtime: num,
      load: num,
      watts: num,
      volts: num,
    }),
    20,
  ),
};

/** Everything about one server, in the form the rest of the app reads. */
export const shape = object(
  server,
  Object.keys(server).filter((k) => !['version', 'dataOnly', 'limited', 'denied', 'box', 'control'].includes(k)),
  () => shape({}),
);
export const shapeLines = list(object({ t: num, m: long, l: str }, ['t', 'm', 'l']), 2000);

/* ---------- the long answers: hardware and processes ---------- */
const known = (read) => (v) => (v === null || v === undefined ? null : read(v)); // null: that server can't tell
const module = object({ slot: str, bank: str, bytes: num, type: str, form: str, speed: num, rated: num, maker: str, part: str });
const modules = known(list(module, 256));

export const shapeSystem = object(
  {
    limited: flag,
    full: flag,
    board: part({ maker: str, model: str, version: str, product: str, bios: str, biosMaker: str, biosDate: str }),
    cpu: part({
      model: str,
      sockets: num,
      cores: num,
      threads: num,
      microcode: str,
      stepping: str,
      virt: str,
      hvm: maybe,
      iommu: num,
      caches: list(object({ level: num, type: str, bytes: num }), 20),
      l3: num,
      governor: str,
      driver: str,
      maxMhz: num,
      eff: list(num, 1024),
      mhz: list(num, 1024),
      loads: list(num, 1024),
      load: list(num, 3),
    }),
    modules,
    slots: num,
    memMax: num,
    ecc: str,
    pci: known(
      list(
        object({ slot: str, group: str, kind: str, name: str, maker: str, driver: str, iommu: num, link: str, less: str }),
        500,
      ),
    ),
    usb: known(list(object({ id: str, name: str, maker: str, code: str, mbps: num }), 200)),
    plugins: known(list(named({ version: str }), 500)),
    kernel: str,
    uefi: maybe,
    cmdline: long,
    mem: part({
      ...amount,
      available: num,
      free: num,
      cache: num,
      shared: num,
      swapTotal: num,
      swapUsed: num,
      dirty: num,
      docker: num,
      vms: num,
      arc: num,
      system: num,
      max: num,
      ecc: str,
      slots: num,
      modules,
    }),
    net: list(
      named({
        mac: str,
        mtu: num,
        speed: num,
        duplex: str,
        up: flag,
        real: flag,
        card: str,
        driver: str,
        rx: num,
        tx: num,
        rxTotal: num,
        txTotal: num,
        errors: num,
        dropped: num,
      }),
      100,
    ),
    fs: list(named({ ...amount, note: str }), 50),
    data: object({ path: str, share: str, disk: str, where: str, array: flag }),
    tasks: num,
    at: num,
  },
  ['board', 'cpu', 'mem', 'net', 'fs', 'pci', 'usb', 'plugins'],
  () => shapeSystem({}),
);
export const shapeProcs = object(
  { list: list(named({ pid: num, mem: num, threads: num, cpu: num, box: str, vm: flag }), 200), count: num, at: num },
  ['list'],
  () => ({ list: [], count: 0, at: 0 }),
);
