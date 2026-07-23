const pool = require('../config/db');

const TransactionModel = {
  async create(txn) {
    const {
      orderId, utr, transactionId, amount, senderName,
      source, rawEmailSnippet, status = 'SUCCESS', paidAt = null,
    } = txn;

    const [result] = await pool.query(
      `INSERT INTO transactions
        (order_id, utr, transaction_id, amount, sender_name, source, raw_email_snippet, status, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderId, utr || null, transactionId || null, amount, senderName || null,
       source, rawEmailSnippet || null, status, paidAt]
    );
    return result.insertId;
  },

  async findByUtr(utr) {
    const [rows] = await pool.query('SELECT * FROM transactions WHERE utr = ?', [utr]);
    return rows[0] || null;
  },

  async findByTransactionId(transactionId) {
    const [rows] = await pool.query('SELECT * FROM transactions WHERE transaction_id = ?', [transactionId]);
    return rows[0] || null;
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query(
      'SELECT * FROM transactions WHERE order_id = ? ORDER BY created_at DESC',
      [orderId]
    );
    return rows;
  },

  async searchByUtr(userId, utrQuery, limit = 20) {
    const [rows] = await pool.query(
      `SELECT t.*, o.user_id, o.status AS order_status
       FROM transactions t
       JOIN orders o ON o.order_id = t.order_id
       WHERE o.user_id = ? AND t.utr LIKE ?
       ORDER BY t.created_at DESC LIMIT ?`,
      [userId, `%${utrQuery}%`, Number(limit)]
    );
    return rows;
  },

  async recentByUser(userId, limit = 10) {
    const [rows] = await pool.query(
      `SELECT t.*
       FROM transactions t
       JOIN orders o ON o.order_id = t.order_id
       WHERE o.user_id = ?
       ORDER BY t.created_at DESC LIMIT ?`,
      [userId, Number(limit)]
    );
    return rows;
  },
};

module.exports = TransactionModel;
