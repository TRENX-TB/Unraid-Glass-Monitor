// A UPS on the server: apcupsd (built into Unraid, port 3551) or NUT (the plugin, port 3493). Both answer plain text over TCP.
import net from 'node:net';
import { num, numOrNull } from './util.js';

function talk(host, port, onOpen, isDone, timeout = 3000) {
  return new Promise((resolve) => {
    let buf = Buffer.alloc(0);
    const s = net.connect({ host, port }),
      end = (v) => {
        s.destroy();
        clearTimeout(t);
        resolve(v);
      },
      t = setTimeout(() => end(null), timeout);
    s.on('connect', () => onOpen(s));
    s.on('error', () => end(null));
    s.on('close', () => end(buf.length ? buf : null));
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (isDone(buf)) end(buf);
      if (buf.length > 200000) end(null);
    });
  });
}

export async function apcupsd(host, port = 3551) {
  const b = await talk(
    host,
    port,
    (s) => {
      const m = Buffer.from('status'),
        l = Buffer.alloc(2);
      l.writeUInt16BE(m.length);
      s.write(Buffer.concat([l, m]));
    },
    (x) => x.length >= 2 && x[x.length - 1] === 0 && x[x.length - 2] === 0,
  );
  if (!b) return null;
  const kv = {};
  let i = 0;
  while (i + 2 <= b.length) {
    const n = b.readUInt16BE(i);
    if (!n) break;
    const m = b
      .subarray(i + 2, i + 2 + n)
      .toString('utf8')
      .match(/^([^:]+?)\s*:\s*(.*?)\s*$/);
    if (m) kv[m[1].trim()] = m[2];
    i += 2 + n;
  }
  if (!kv.STATUS || (/COMMLOST/.test(kv.STATUS) && !kv.MODEL))
    return kv.STATUS
      ? [
          {
            name: kv.UPSNAME || 'UPS',
            model: '',
            state: 'lost',
            status: 'Not Answering',
            charge: null,
            runtime: null,
            load: null,
            watts: null,
            volts: null,
          },
        ]
      : null;
  const load = numOrNull(parseFloat(kv.LOADPCT)),
    nom = numOrNull(parseFloat(kv.NOMPOWER)),
    on = /ONBATT/.test(kv.STATUS);
  return [
    {
      name: kv.UPSNAME || 'UPS',
      model: kv.MODEL || '',
      state: /COMMLOST/.test(kv.STATUS) ? 'lost' : on ? 'battery' : 'ok',
      status: /COMMLOST/.test(kv.STATUS)
        ? 'Not Answering'
        : on
          ? 'On Battery'
          : /LOWBATT/.test(kv.STATUS)
            ? 'Low Battery'
            : /REPLACEBATT/.test(kv.STATUS)
              ? 'Replace Battery'
              : 'On Mains',
      replace: /REPLACEBATT/.test(kv.STATUS),
      charge: numOrNull(parseFloat(kv.BCHARGE)),
      runtime: kv.TIMELEFT ? Math.round(num(kv.TIMELEFT) * 60) : null,
      load,
      watts: load !== null && nom ? Math.round((load * nom) / 100) : null,
      volts: numOrNull(parseFloat(kv.LINEV)),
    },
  ];
}

export async function nut(host, port = 3493) {
  const l = await talk(
    host,
    port,
    (s) => s.write('LIST UPS\n'),
    (x) => /END LIST UPS|^ERR/m.test(x.toString()),
  );
  if (!l) return null;
  const names = [...l.toString().matchAll(/^UPS (\S+) "(.*)"$/gm)].map((m) => [m[1], m[2]]),
    out = [];
  for (const [n, desc] of names) {
    const r = await talk(
      host,
      port,
      (s) => s.write(`LIST VAR ${n}\n`),
      (x) => /END LIST VAR|^ERR/m.test(x.toString()),
    );
    if (!r) continue;
    const v = Object.fromEntries([...r.toString().matchAll(/^VAR \S+ (\S+) "(.*)"$/gm)].map((m) => [m[1], m[2]])),
      st = (v['ups.status'] || '').split(' ');
    if (!v['ups.status']) continue;
    const load = numOrNull(v['ups.load']),
      nom = numOrNull(v['ups.realpower.nominal']);
    out.push({
      name: desc && !/unavailable/i.test(desc) ? desc : n,
      model: [v['device.mfr'] || v['ups.mfr'], v['device.model'] || v['ups.model']].filter(Boolean).join(' '),
      state: st.includes('OB') ? 'battery' : st.includes('OL') ? 'ok' : 'lost',
      replace: st.includes('RB'),
      status: st.includes('OB')
        ? 'On Battery'
        : st.includes('LB')
          ? 'Low Battery'
          : st.includes('RB')
            ? 'Replace Battery'
            : st.includes('OL')
              ? 'On Mains'
              : 'Not Answering',
      charge: numOrNull(v['battery.charge']),
      runtime: numOrNull(v['battery.runtime']),
      load,
      watts: numOrNull(v['ups.realpower']) ?? (load !== null && nom ? Math.round((load * nom) / 100) : null),
      volts: numOrNull(v['input.voltage']),
    });
  }
  return out.length ? out : null;
}
