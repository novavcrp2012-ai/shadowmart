const express = require('express');
const router = express.Router();
const { pollInboxOnce } = require('../services/imapService');

/**
 * Verifies the request came from Vercel's own Cron scheduler.
 * Vercel automatically sets CRON_SECRET as an env var and sends it as
 * `Authorization: Bearer <CRON_SECRET>` on every cron invocation.
 * https://vercel.com/docs/cron-jobs/manage-cron-jobs
 *
 * If CRON_SECRET isn't set (e.g. local dev, or you're using an external
 * scheduler instead of Vercel Cron), this check is skipped — set
 * CRON_SECRET yourself in that case and have your external scheduler
 * send the same bearer token, or lock this down further for production.
 */
function verifyCronRequest(req, res, next) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return next(); // no secret configured — allow (dev/local only!)

  const authHeader = req.headers.authorization;
  if (authHeader !== `Bearer ${secret}`) {
    return res.status(401).json({ success: false, message: 'Unauthorized cron request' });
  }
  next();
}

/**
 * GET /api/cron/check-email
 * Runs ONE Gmail IMAP poll cycle (parses unseen emails, auto-matches
 * + marks pending orders PAID) and returns immediately. Designed to be
 * called repeatedly by a scheduler instead of a long-running setInterval
 * loop, since serverless functions don't stay alive between requests.
 *
 * Wire this up in vercel.json under "crons" (see project root). Vercel
 * Cron always sends GET requests.
 */
router.get('/check-email', verifyCronRequest, async (req, res) => {
  try {
    const result = await pollInboxOnce();
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error('Cron check-email error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
