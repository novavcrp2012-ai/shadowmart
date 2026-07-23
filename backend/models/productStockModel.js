const pool = require('../config/db');

const ProductStockModel = {
  /**
   * Bulk-add stock units to a product. `lines` is an array of strings,
   * each one being a single redeemable unit (e.g. a license key, gift
   * code, or redeem link) that will be handed to exactly one buyer.
   */
  async bulkAdd(productId, lines) {
    if (!lines || lines.length === 0) return 0;
    const values = lines.map((content) => [productId, content]);
    const [result] = await pool.query(
      'INSERT INTO product_stock (product_id, content) VALUES ?',
      [values]
    );
    return result.affectedRows;
  },

  async countAvailable(productId) {
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS count FROM product_stock WHERE product_id = ? AND status = 'AVAILABLE'`,
      [productId]
    );
    return rows[0].count;
  },

  async listByProduct(productId, { status } = {}) {
    let query = 'SELECT * FROM product_stock WHERE product_id = ?';
    const params = [productId];
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    query += ' ORDER BY created_at DESC';
    const [rows] = await pool.query(query, params);
    return rows;
  },

  /**
   * Atomically claims `quantity` AVAILABLE stock rows for a product and
   * marks them SOLD + linked to orderId, using a row lock (FOR UPDATE)
   * inside a transaction so concurrent purchases can never grab the
   * same stock unit twice.
   *
   * Returns the claimed rows (each containing the delivered `content`),
   * or throws if there isn't enough stock available.
   */
  async claimStockForOrder(productId, quantity, orderId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        `SELECT id, content FROM product_stock
         WHERE product_id = ? AND status = 'AVAILABLE'
         ORDER BY id ASC
         LIMIT ? FOR UPDATE`,
        [productId, quantity]
      );

      if (rows.length < quantity) {
        await conn.rollback();
        throw new Error(`Insufficient stock for product ${productId} (need ${quantity}, have ${rows.length})`);
      }

      const ids = rows.map((r) => r.id);
      await conn.query(
        `UPDATE product_stock SET status = 'SOLD', order_id = ?, sold_at = NOW() WHERE id IN (?)`,
        [orderId, ids]
      );

      await conn.commit();
      return rows; // [{ id, content }, ...]
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query(
      `SELECT s.*, p.name AS product_name FROM product_stock s
       JOIN products p ON p.id = s.product_id
       WHERE s.order_id = ?`,
      [orderId]
    );
    return rows;
  },

  async remove(id) {
    await pool.query('DELETE FROM product_stock WHERE id = ? AND status = "AVAILABLE"', [id]);
  },
};

module.exports = ProductStockModel;
