/**
 * Seed script - creates a default admin/merchant user so you can log in
 * and get an API key immediately after setup.
 *
 * Run with: npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');

async function seed() {
  const name = 'Default Merchant';
  const email = 'admin@example.com';
  const plainPassword = 'Admin@123'; // change after first login
  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const apiKey = crypto.randomBytes(24).toString('hex');

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      console.log('Seed user already exists:', email);
      process.exit(0);
    }

    await pool.query(
      `INSERT INTO users (name, email, password_hash, api_key, role, webhook_url)
       VALUES (?, ?, ?, ?, 'admin', ?)`,
      [name, email, passwordHash, apiKey, process.env.MERCHANT_WEBHOOK_URL || null]
    );

    console.log('✅ Seed user created:');
    console.log('   Email:    ', email);
    console.log('   Password: ', plainPassword);
    console.log('   API Key:  ', apiKey);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();
