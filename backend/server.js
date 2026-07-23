/**
 * server.js - Local / self-hosted entry point (NOT used on Vercel)
 * -------------------------------------------------------------------
 * Run this with `npm run dev` / `npm start` when self-hosting (your own
 * VM, Docker, Railway, Render, etc). It wraps the serverless-safe
 * `app.js` with the three things that need a persistent process and
 * therefore do NOT work on Vercel's serverless functions:
 *
 *   1. Socket.IO attached to a real http.Server (needs a persistent
 *      WebSocket connection — see config/socket.js)
 *   2. app.listen() (Vercel provides its own request handler instead)
 *   3. The Gmail IMAP setInterval polling loop (Vercel functions don't
 *      stay alive between invocations — on Vercel this is replaced by
 *      a Cron Job hitting /api/cron/check-email instead; see
 *      routes/cronRoutes.js and vercel.json)
 *
 * If you're deploying to Vercel, see api/index.js instead.
 * -------------------------------------------------------------------
 */
require('dotenv').config();
const http = require('http');
const app = require('./app');
const { initSocket } = require('./config/socket');
const { startImapWatcher } = require('./services/imapService');

const server = http.createServer(app);

// Real-time dashboard/storefront updates via Socket.IO (self-hosted only)
initSocket(server, process.env.CLIENT_URL);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  startImapWatcher(); // begins polling Gmail every IMAP_POLL_INTERVAL_MS
});
