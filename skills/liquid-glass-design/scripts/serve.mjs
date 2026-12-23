// Static development server for the gallery, recipes and playground (ES modules need http).
// Usage: node scripts/serve.mjs [port]   then open http://127.0.0.1:<port>/playground/index.html
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const port = Number(process.argv[2] ?? 4173);
const server = createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1); }
  catch { return res.writeHead(400).end(); }
  if (!path) return res.writeHead(302, { Location: '/assets/vanilla/index.html' }).end();
  // Only plain relative paths inside the skill folder.
  if (!/^[\w./-]+$/.test(path) || path.startsWith('/') || path.split('/').includes('..')) return res.writeHead(400).end();
  try {
    const body = await readFile(new URL(path, root));
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});
server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
