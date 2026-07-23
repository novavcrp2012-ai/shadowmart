import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/api';
import { resolveImageUrl } from '../../constants';

export default function ManageProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    const [prodRes, catRes] = await Promise.all([
      api.get('/store/admin/products'),
      api.get('/store/admin/categories'),
    ]);
    setProducts(prodRes.data.data);
    setCategories(catRes.data.data);
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    if (!name || !price) { setError('Name and price are required'); return; }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('price', price);
      formData.append('description', description);
      if (categoryId) formData.append('categoryId', categoryId);
      if (imageFile) formData.append('image', imageFile);

      await api.post('/store/admin/products', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setName(''); setPrice(''); setDescription(''); setCategoryId(''); setImageFile(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  }

  async function toggleActive(p) {
    await api.put(`/store/admin/products/${p.id}`, { isActive: !p.is_active });
    load();
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this product? This also removes its stock.')) return;
    await api.delete(`/store/admin/products/${id}`);
    load();
  }

  return (
    <div>
      <div className="topbar"><h1>Manage Products</h1></div>

      <div className="card" style={{ maxWidth: 520 }}>
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label>Product Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Price (INR)</label>
            <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Category</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Uncategorized</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Product Image</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files[0])} />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn" disabled={loading}>{loading ? 'Creating...' : 'Create Product'}</button>
        </form>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', color: '#999' }}>No products yet</td></tr>
            )}
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.image_url ? (
                    <img src={resolveImageUrl(p.image_url)} alt={p.name} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6 }} />
                  ) : '—'}
                </td>
                <td>{p.name}</td>
                <td>{p.category_name || '—'}</td>
                <td>₹{Number(p.price).toFixed(2)}</td>
                <td>{p.stock_count}</td>
                <td><span className={`badge ${p.is_active ? 'PAID' : 'FAILED'}`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <Link className="btn-link" to={`/admin/products/${p.id}/stock`}>Manage Stock</Link>
                  {' | '}
                  <button className="btn-link" onClick={() => toggleActive(p)}>{p.is_active ? 'Deactivate' : 'Activate'}</button>
                  {' | '}
                  <button className="btn-link" onClick={() => handleDelete(p.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
