/**
 * MySQL connection pool (mysql2/promise).
 *
 * On a self-hosted long-running server, ONE pool of e.g. 10 connections
 * is shared across all requests for the app's lifetime — fine as-is.
 *
 * On Vercel, every concurrent serverless invocation can spin up its own
 * instance of this module (and therefore its own pool), so the *real*
 * number of open connections to your database is (concurrent invocations
 * × connectionLimit). Keep DB_CONNECTION_LIMIT small (1-2) on Vercel, and
 * strongly prefer a serverless-friendly MySQL host/proxy (e.g. PlanetScale,
 * or RDS Proxy) that's built to absorb many small connection pools rather
 * than a handful of large ones.
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

const isServerless = !!process.env.VERCEL;

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'upi_payments',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || (isServerless ? 2 : 10),
  queueLimit: 0,
  dateStrings: true,
});

// Simple startup check so failures are obvious immediately
pool.getConnection()
  .then((conn) => {
    console.log('✅ MySQL connected');
    conn.release();
  })
  .catch((err) => {
    console.error('❌ MySQL connection failed:', err.message);
  });

module.exports = pool;
