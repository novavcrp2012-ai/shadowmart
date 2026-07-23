/**
 * app.js
 * ------------------------------------------------------------------
 * The Express app itself, with NO side effects that don't work in a
 * serverless environment (no app.listen, no setInterval loops, no
 * Socket.IO server attached to a raw http.Server).
 *
 * - Local / self-hosted / Docker: `server.js` requires this file, wraps
 *   it in an http.Server, attaches Socket.IO, calls .listen(), and
 *   starts the IMAP setInterval watcher.
 * - Vercel: `api/index.js` requires this file and exports it directly
 *   as the serverless function handler. No .listen(), no Socket.IO
 *   (see README "Deploying to Vercel" for why + the polling fallback),
 *   and the IMAP watcher runs via a Vercel Cron Job hitting
 *   /api/cron/check-email instead of a setInterval loop.
 * ------------------------------------------------------------------
 */
require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { apiLimiter } = require('./middleware/rateLimiter');

const authRoutes = require('./routes/authRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const storeRoutes = require('./routes/storeRoutes');
const cronRoutes = require('./routes/cronRoutes');

const app = express();

// ------------------------------------------------------------------
// Security & core middleware
// ------------------------------------------------------------------
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
app.use(apiLimiter); // global rate limit; stricter limiters applied per-route too

// Serve uploaded product images from local disk (self-hosted only — on
// Vercel this folder is ephemeral/read-only, so image uploads there use
// Vercel Blob instead; see middleware/upload.js).
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ------------------------------------------------------------------
// Routes
// ------------------------------------------------------------------
app.get('/health', (req, res) => res.json({ success: true, message: 'UPI Payment System is running' }));

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/cron', cronRoutes);

// ------------------------------------------------------------------
// 404 + error handlers
// ------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

module.exports = app;
