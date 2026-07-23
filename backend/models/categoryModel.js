const pool = require('../config/db');

const CategoryModel = {
  async create({ name, slug, description }) {
    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
      [name, slug, description || null]
    );
    return result.insertId;
  },

  async findAll({ activeOnly = false } = {}) {
    let query = 'SELECT * FROM categories';
    if (activeOnly) query += ' WHERE is_active = TRUE';
    query += ' ORDER BY name ASC';
    const [rows] = await pool.query(query);
    return rows;
  },

  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async findBySlug(slug) {
    const [rows] = await pool.query('SELECT * FROM categories WHERE slug = ?', [slug]);
    return rows[0] || null;
  },

  async update(id, { name, description, isActive }) {
    await pool.query(
      'UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description), is_active = COALESCE(?, is_active) WHERE id = ?',
      [name, description, isActive, id]
    );
  },

  async remove(id) {
    await pool.query('DELETE FROM categories WHERE id = ?', [id]);
  },
};

module.exports = CategoryModel;
