// Docker's health check: does the app in this container still answer? Ends with 0 when it does.
import http from 'node:http';

const port = Number(process.env.PORT) || Number(process.argv[2]);
const req = http.get({ host: '127.0.0.1', port, path: '/healthz', timeout: 8000 }, (res) => {
  res.resume();
  process.exitCode = res.statusCode === 200 ? 0 : 1;
});
req.on('timeout', () => req.destroy(new Error('No answer')));
req.on('error', (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
