import {simulation} from './simulation.mjs';
// Demo aislada. Reiniciar el proceso restablece las plazas de ejemplo.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const port = Number(process.env.PREVIEW_PORT || 8897);
const origin = 'http://127.0.0.1:' + port;
const root = fileURLToPath(new URL('../public/', import.meta.url));
const shared = fileURLToPath(new URL('../../public/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif',
};

const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const {state,editTable,register}=simulation(catalog,randomUUID);

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status, data) => res.writeHead(status, { 'Content-Type': types['.json'] }).end(JSON.stringify(data));
  try {
    if (req.headers.host !== '127.0.0.1:' + port) return send(403, { error: 'forbidden' });
    const path = decodeURIComponent(new URL(req.url, origin).pathname);
    if (req.method === 'GET' && path === '/api/state') return send(200, state);
    if (req.method === 'POST' && ['/api/join', '/api/leave', '/api/table/create', '/api/table/remove', '/api/table/append'].includes(path)) {
      if (req.headers.origin && req.headers.origin !== origin) return send(403, { error: 'forbidden' });
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return send(413, { error: 'size' });
      }
      const handle = path.startsWith('/api/table/') ? editTable : register;
      return handle(path, JSON.parse(raw) || {}, send);
    }
    const file = path === '/' ? 'index.html' : path.slice(1);
    const mime = types[extname(file)];
    if (!['GET', 'HEAD'].includes(req.method) || !mime || !/^[\p{L}\p{N}_. /()-]+$/u.test(file) || file.includes('..')) {
      return send(404, { error: 'notfound' });
    }
    const base = /^(assets|avatars|fonts|hq|vendor)\//.test(file) ? shared : root;
    const contents = await readFile(join(base, file));
    res.writeHead(200, { 'Content-Type': mime }).end(contents);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof URIError) return send(400, { error: 'invalid' });
    send(404, { error: 'notfound' });
  }
});

const launch = process.argv.includes('--open') && process.platform === 'win32';
function openPage() {
  execFile('explorer.exe', [origin + '/#mesas'], () => {});
}
server.on('error', async error => {
  if (launch && error.code === 'EADDRINUSE') {
    const data = await fetch(origin + '/api/state', { signal: AbortSignal.timeout(2000) })
      .then(res => res.json()).catch(() => null);
    if (data?.events?.[0]?.id === state.events[0].id) return openPage();
  }
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Demo local en ' + origin + '  (Ctrl+C para cerrar)');
  if (launch) openPage();
});
