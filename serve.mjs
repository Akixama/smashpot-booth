// Serves this folder on this computer only. No packages, no internet.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url)), port = Number(process.env.PORT || 4310);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path)), type = TYPES[extname(file)];
  // Made by tools/rounds.mjs. Without it the answer is null, and the game uses made-up rounds. MADE_UP=1 does the same on purpose.
  if (path === '/rounds.json') { const made = join(root, 'local', 'rounds.json'); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }).end(!process.env.MADE_UP && existsSync(made) ? await readFile(made) : 'null'); return; }
  if (!file.startsWith(root) || !type || file.slice(root.length).split(sep).some((p) => p.startsWith('.'))) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(body);
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(e);
    res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(e.code === 'ENOENT' ? 'Not found' : 'Could not read that file');
  }
}).listen(port, '127.0.0.1', () => console.log(`Game:         http://localhost:${port}/\nSecond screen: http://localhost:${port}/board.html\nStaff:        http://localhost:${port}/staff.html`));
