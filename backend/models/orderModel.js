const pool = require('../config/db');

const OrderModel = {
  async create(order) {
    const {
      orderId, userId, amount, currency, paymentMethod, orderType = 'PAYMENT_LINK',
      payeeVpa, payeeName, upiLink, qrCodeBase64,
      note, customerName, customerEmail, customerPhone, expiresAt,
    } = order;

    const [result] = await pool.query(
      `INSERT INTO orders
        (order_id, user_id, amount, currency, payment_method, order_type, payee_vpa, payee_name,
         upi_link, qr_code_base64, note, customer_name, customer_email, customer_phone, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderId, userId, amount, currency, paymentMethod, orderType, payeeVpa, payeeName,
       upiLink, qrCodeBase64, note, customerName, customerEmail, customerPhone, expiresAt]
    );
    return result.insertId;
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    return rows[0] || null;
  },

  async findPendingByAmount(amount, userId = null) {
    // Used as a fallback matcher during auto-verification when the order_id
    // can't be extracted from the payment note - matches on amount + PENDING.
    let query = 'SELECT * FROM orders WHERE status = "PENDING" AND amount = ?';
    const params = [amount];
    if (userId) {
      query += ' AND user_id = ?';
      params.push(userId);
    }
    query += ' ORDER BY created_at DESC LIMIT 5';
    const [rows] = await pool.query(query, params);
    return rows;
  },

  async listByUser(userId, { status, limit = 50, offset = 0, search } = {}) {
    let query = 'SELECT * FROM orders WHERE user_id = ?';
    const params = [userId];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    if (search) {
      query += ' AND (order_id LIKE ? OR customer_name LIKE ? OR customer_email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));

    const [rows] = await pool.query(query, params);
    return rows;
  },

  async updateStatus(orderId, status, paidAt = null) {
    await pool.query(
      'UPDATE orders SET status = ?, paid_at = ? WHERE order_id = ?',
      [status, paidAt, orderId]
    );
  },

  async getStats(userId) {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS paid,
         SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) AS failed,
         SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END) AS total_paid_amount
       FROM orders WHERE user_id = ?`,
      [userId]
    );
    return rows[0];
  },
};

module.exports = OrderModel;
