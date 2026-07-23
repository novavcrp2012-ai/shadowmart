const pool = require('../config/db');

const UserModel = {
  async findByEmail(email) {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async findByApiKey(apiKey) {
    const [rows] = await pool.query('SELECT * FROM users WHERE api_key = ?', [apiKey]);
    return rows[0] || null;
  },

  async create({ name, email, passwordHash, apiKey, webhookUrl = null, role = 'merchant' }) {
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, api_key, role, webhook_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, passwordHash, apiKey, role, webhookUrl]
    );
    return result.insertId;
  },

  async updateWebhookUrl(userId, webhookUrl) {
    await pool.query('UPDATE users SET webhook_url = ? WHERE id = ?', [webhookUrl, userId]);
  },
};

module.exports = UserModel;
