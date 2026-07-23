import React, { useEffect, useState } from 'react';
import api from '../../api/api';

export default function ManageCategories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    const res = await api.get('/store/admin/categories');
    setCategories(res.data.data);
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/store/admin/categories', { name, description });
      setName('');
      setDescription('');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create category');
    } finally {
      setLoading(false);
    }
  }

  async function toggleActive(cat) {
    await api.put(`/store/admin/categories/${cat.id}`, { isActive: !cat.is_active });
    load();
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this category? Products in it will become uncategorized.')) return;
    await api.delete(`/store/admin/categories/${id}`);
    load();
  }

  return (
    <div>
      <div className="topbar"><h1>Manage Categories</h1></div>

      <div className="card" style={{ maxWidth: 480 }}>
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label>Category Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Description (optional)</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn" disabled={loading}>{loading ? 'Creating...' : 'Create Category'}</button>
        </form>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>Name</th><th>Description</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {categories.length === 0 && (
              <tr><td colSpan={4} style={{ textAlign: 'center', color: '#999' }}>No categories yet</td></tr>
            )}
            {categories.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.description || '—'}</td>
                <td><span className={`badge ${c.is_active ? 'PAID' : 'FAILED'}`}>{c.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <button className="btn-link" onClick={() => toggleActive(c)}>
                    {c.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  {' | '}
                  <button className="btn-link" onClick={() => handleDelete(c.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
