/**
 * api/index.js - Vercel serverless entry point
 * -------------------------------------------------------------------
 * Vercel treats any exported (req, res) => ... handler — or, as here,
 * an Express app instance — under /api as a serverless function.
 * Every request to this backend on Vercel funnels through this single
 * function (see the catch-all rewrite in vercel.json).
 *
 * Deliberately does NOT:
 *   - call app.listen()      (Vercel calls the exported handler itself)
 *   - init Socket.IO         (see README "Deploying to Vercel")
 *   - start the IMAP watcher (replaced by Vercel Cron -> routes/cronRoutes.js)
 * -------------------------------------------------------------------
 */
const app = require('../app');

module.exports = app;
