import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { database } from './database.mjs';
import { exchange } from './src/service.ts';

const db = database(process.env.DB_PATH || 'data/sparegrid.sqlite');
const root = resolve('dist');
const port = Number(process.env.PORT || 3000);
const dev = process.argv.includes('--dev');
const vite = dev
  ? await (
      await import('vite')
    ).createServer({
      server: { middlewareMode: true, hmr: false },
    })
  : null;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.css': 'text/css',
  '.txt': 'text/plain',
};
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/exchange') {
      let size = 0;
      const buffers = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 150000) return res.writeHead(413).end();
        buffers.push(chunk);
      }
      const response = await exchange(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: req.method === 'POST' ? Buffer.concat(buffers) : undefined,
        }),
        db,
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(await response.text());
    }
    if (vite) return vite.middlewares(req, res);
    const file = resolve(
      root,
      '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)),
    );
    const type = types[extname(file)];
    if (!type || !file.startsWith(root + sep)) return res.writeHead(404).end();
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(bytes);
  } catch (e) {
    if (e.code === 'ENOENT' || e instanceof URIError) return res.writeHead(404).end();
    console.error('Request failed', e.code || e.name);
    res.writeHead(500).end('Request failed');
  }
});
server.listen(port, process.env.HOST || (dev ? '127.0.0.1' : '0.0.0.0'), () =>
  console.log('SpareGrid listening on port ' + port),
);
