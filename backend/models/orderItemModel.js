const pool = require('../config/db');

const OrderItemModel = {
  async create({ orderId, productId, productName, unitPrice, quantity }) {
    const [result] = await pool.query(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, productId, productName, unitPrice, quantity]
    );
    return result.insertId;
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    return rows;
  },
};

module.exports = OrderItemModel;
