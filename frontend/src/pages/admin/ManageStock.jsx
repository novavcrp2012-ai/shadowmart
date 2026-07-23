import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/api';

export default function ManageStock() {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [stock, setStock] = useState([]);
  const [lines, setLines] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function load() {
    const [allProductsRes, stockRes] = await Promise.all([
      api.get('/store/admin/products'),
      api.get(`/store/admin/products/${productId}/stock`, { params: { status: statusFilter || undefined } }),
    ]);
    const found = allProductsRes.data.data.find((p) => String(p.id) === String(productId));
    setProduct(found || null);
    setStock(stockRes.data.data);
  }

  useEffect(() => { load(); }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleAddStock(e) {
    e.preventDefault();
    setError(''); setMessage('');
    const entries = lines.split('\n').map((l) => l.trim()).filter(Boolean);
    if (entries.length === 0) { setError('Enter at least one code/key per line'); return; }

    setLoading(true);
    try {
      const res = await api.post(`/store/admin/products/${productId}/stock`, { lines: entries });
      setMessage(`✅ ${res.data.data.added} stock unit(s) added. Available: ${res.data.data.available}`);
      setLines('');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add stock');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteStock(id) {
    if (!window.confirm('Remove this unsold stock unit?')) return;
    await api.delete(`/store/admin/stock/${id}`);
    load();
  }

  return (
    <div>
      <div className="topbar">
        <h1>Manage Stock {product && `— ${product.name}`}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/admin/products')}>← Back to Products</button>
      </div>

      <div className="card" style={{ maxWidth: 560 }}>
        <form onSubmit={handleAddStock}>
          <div className="form-group">
            <label>Add Stock (one code/key/link per line)</label>
            <textarea
              rows={6}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', fontFamily: 'monospace' }}
              placeholder={'CODE-ABC-123\nCODE-DEF-456\nCODE-GHI-789'}
              value={lines}
              onChange={(e) => setLines(e.target.value)}
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          {message && <p style={{ color: '#16a34a', fontSize: 13 }}>{message}</p>}
          <button className="btn" disabled={loading}>{loading ? 'Adding...' : 'Add Stock'}</button>
        </form>
      </div>

      <div className="card">
        <div style={{ marginBottom: 12 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 200 }}>
            <option value="">All stock</option>
            <option value="AVAILABLE">Available only</option>
            <option value="SOLD">Sold only</option>
          </select>
        </div>
        <table>
          <thead>
            <tr><th>Code / Key</th><th>Status</th><th>Order ID</th><th>Added</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {stock.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: '#999' }}>No stock added yet</td></tr>
            )}
            {stock.map((s) => (
              <tr key={s.id}>
                <td style={{ fontFamily: 'monospace' }}>{s.status === 'SOLD' ? s.content.slice(0, 6) + '••••' : s.content}</td>
                <td><span className={`badge ${s.status === 'AVAILABLE' ? 'PENDING' : 'PAID'}`}>{s.status}</span></td>
                <td>{s.order_id || '—'}</td>
                <td>{new Date(s.created_at).toLocaleString()}</td>
                <td>
                  {s.status === 'AVAILABLE' && (
                    <button className="btn-link" onClick={() => handleDeleteStock(s.id)}>Remove</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
