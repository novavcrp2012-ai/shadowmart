const pool = require('../config/db');

const ProductModel = {
  async create({ categoryId, name, slug, description, price, imageUrl }) {
    const [result] = await pool.query(
      `INSERT INTO products (category_id, name, slug, description, price, image_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [categoryId || null, name, slug, description || null, price, imageUrl || null]
    );
    return result.insertId;
  },

  async findAll({ categoryId, activeOnly = false, search } = {}) {
    let query = `
      SELECT p.*, c.name AS category_name,
        (SELECT COUNT(*) FROM product_stock s WHERE s.product_id = p.id AND s.status = 'AVAILABLE') AS stock_count
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE 1=1
    `;
    const params = [];

    if (categoryId) {
      query += ' AND p.category_id = ?';
      params.push(categoryId);
    }
    if (activeOnly) {
      query += ' AND p.is_active = TRUE';
    }
    if (search) {
      query += ' AND p.name LIKE ?';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY p.created_at DESC';
    const [rows] = await pool.query(query, params);
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name,
        (SELECT COUNT(*) FROM product_stock s WHERE s.product_id = p.id AND s.status = 'AVAILABLE') AS stock_count
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async findBySlug(slug) {
    const [rows] = await pool.query('SELECT * FROM products WHERE slug = ?', [slug]);
    return rows[0] || null;
  },

  async update(id, { categoryId, name, description, price, imageUrl, isActive }) {
    await pool.query(
      `UPDATE products SET
        category_id = COALESCE(?, category_id),
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        price = COALESCE(?, price),
        image_url = COALESCE(?, image_url),
        is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [categoryId, name, description, price, imageUrl, isActive, id]
    );
  },

  async remove(id) {
    await pool.query('DELETE FROM products WHERE id = ?', [id]);
  },
};

module.exports = ProductModel;
