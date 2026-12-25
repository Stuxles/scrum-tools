/**
 * Scrum Poker server entrypoint
 *
 * Responsibilities:
 *   - Start Express app (static files, JSON body, API routes)
 *   - Initialize Socket.IO server
 *   - Start HTTP server and log IP addresses
 *
 * All other logic is in src/, and docs/wiki/file-structure.md lists every file.
 */

import express    from 'express';
import http       from 'http';
import { Server } from 'socket.io';
import path       from 'path';
import { fileURLToPath } from 'url';

import { PORT, PUBLIC_URL, CORS_ORIGIN, APP_NAME, TRUST_PROXY } from './src/config.js';
import { originGuard } from './src/utils/requestOrigin.js';
import { gzipStatic }                    from './src/utils/gzipStatic.js';
import { initBroadcast }                 from './src/utils/broadcast.js';
import apiRouter                         from './src/routes/api.js';
import { initSocketHandlers }            from './src/socket/index.js';
import { info }                          from './src/utils/logger.js';

// Express
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app       = express();
const server    = http.createServer(app);

app.disable('x-powered-by');

// Off by default. See TRUST_PROXY in src/config.js before enabling.
if (TRUST_PROXY) app.set('trust proxy', TRUST_PROXY);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const publicDir = path.join(__dirname, 'public');
app.use(gzipStatic(publicDir));
// Fonts never change, so a browser may keep them without asking again.
app.use('/fonts', express.static(path.join(publicDir, 'fonts'), { maxAge: '30d' }));
app.use(express.static(publicDir));
app.use('/api', apiRouter);

// Health check (delegates to apiRouter)
app.get('/health', (req, res, next) => { req.url = '/health'; apiRouter(req, res, next); });

// 404 catch-all
app.use((req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
    return res.status(404).json({ error: 'Route not found' });
  }
  res.redirect('/');
});

// Socket.IO, for our own pages (and CORS_ORIGIN) only.
// See src/utils/requestOrigin.js for why the real check is `allowRequest` and
// not the `cors` option.
const io = new Server(server, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST'] },
  allowRequest: originGuard({ allowed: CORS_ORIGIN, publicUrl: PUBLIC_URL, trustProxy: Boolean(TRUST_PROXY) }),
});

initBroadcast(io);
initSocketHandlers(io);

// Node is PID 1 in the container, where an unhandled SIGTERM is ignored and
// `docker stop` waits out its 10s. Rooms live in memory, so there is nothing to flush.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    info('server', `Shutting down (${signal})`);
    process.exit(0);
  });
}

// Start
server.listen(PORT, '0.0.0.0', () => {
  // With `trust proxy` off behind a reverse proxy, every client shares the
  // proxy's IP and so one REST rate limit. Nothing else shows that, so say it here.
  const proxyState = TRUST_PROXY
    ? `on (${TRUST_PROXY}) — req.ip comes from X-Forwarded-For`
    : 'off — req.ip is the direct connection (behind a proxy: the proxy IP)';

  console.log(`\n🃏  ${APP_NAME}`);
  console.log(`    Local  :  http://localhost:${PORT}`);
  console.log(`    Network:  ${PUBLIC_URL}`);
  console.log(`    Proxy  :  ${proxyState}`);
  console.log(`    (Tip: set PUBLIC_URL via an env variable for reverse proxies or a Docker bridge)\n`);
});
