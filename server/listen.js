// Opens the port, and says in the log where. On a network of its own (Unraid's br0) port mappings do nothing. Unraid then passes the port
// from the template in TCP_PORT_<port in the container>; the app answers there as well as on its own, so either address works.
import http from 'node:http';
import os from 'node:os';
import { carryUpgrade } from './speed.js';
import { log } from './util.js';

const valid = (p) => Number.isInteger(p) && p > 0 && p < 65536;

/** The ports to answer on: the container's own first. */
export function ports(usual, env = process.env) {
  const own = valid(Number(env.PORT)) ? Number(env.PORT) : usual;
  return [...new Set([own, ...[own, usual].map((p) => Number(env[`TCP_PORT_${p}`])).filter(valid)])];
}

export async function listen(answer, usual) {
  const open = [];
  for (const port of ports(usual)) {
    const s = http.createServer(answer);
    s.on('upgrade', carryUpgrade);
    s.headersTimeout = 15000;
    const why = await new Promise((done) => {
      s.once('error', done);
      s.listen(port, () => done(null));
    });
    if (!why) open.push(port);
    else log(`Port ${port} ${why.code === 'EADDRINUSE' ? 'is already in use' : `can’t be opened (${why.code})`}`);
  }
  if (!open.length) {
    log('No port could be opened. Set another one in PORT');
    process.exit(1);
  }
  return open;
}

/** Said once after the start, because on br0 nothing on Unraid's Docker page shows which address to open. Not on Docker's own bridge (172.17–31). */
export function where(open) {
  const given = Object.keys(process.env).some((k) => k.startsWith('TCP_PORT_')); // Unraid says so itself
  const own = Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a.family === 'IPv4' && !a.internal && (given || !/^172\.(1[7-9]|2\d|3[01])\./.test(a.address)))
    .map((a) => `http://${a.address}:${open[0]}`);
  if (own.length) log(`On br0 or the host’s network, its address is ${own.join(' or ')}`);
}
