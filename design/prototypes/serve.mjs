// Design-prototype server: serves the repository root so prototypes import the skill's engine in place.
// Usage: node design/prototypes/serve.mjs [port]  then open http://127.0.0.1:<port>/design/prototypes/
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../../', import.meta.url);
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };
const port = Number(process.argv[2] ?? 4321);
createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
  // Only plain relative paths inside design/ and skills/ (prototypes read the engine and brand kit, nothing else).
  if (!/^[\w./-]*$/.test(path) || path.split('/').includes('..') || !/^(design|skills)\//.test(path)) return res.writeHead(404).end();
  try {
    if (path.endsWith('/') || (await stat(new URL(path, root))).isDirectory()) path = path.replace(/\/?$/, '/index.html');
    const body = await readFile(new URL(path, root));
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/design/prototypes/`));
