const pool = require('../config/db');

const WebhookModel = {
  async log({ orderId, event, targetUrl, payload }) {
    const [result] = await pool.query(
      `INSERT INTO webhooks (order_id, event, target_url, payload)
       VALUES (?, ?, ?, ?)`,
      [orderId, event, targetUrl, JSON.stringify(payload)]
    );
    return result.insertId;
  },

  async updateDeliveryResult(id, { statusCode, responseBody, delivered }) {
    await pool.query(
      `UPDATE webhooks
       SET status_code = ?, response_body = ?, delivered = ?, attempt_count = attempt_count + 1
       WHERE id = ?`,
      [statusCode, responseBody, delivered, id]
    );
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query(
      'SELECT * FROM webhooks WHERE order_id = ? ORDER BY created_at DESC',
      [orderId]
    );
    return rows;
  },
};

module.exports = WebhookModel;
