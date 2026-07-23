import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useCart } from '../../context/CartContext';
import { LOGO_URL, resolveImageUrl } from '../../constants';

function ProductCard({ product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addItem(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <div className="product-card">
      <div className="product-image">
        {product.image_url ? (
          <img src={resolveImageUrl(product.image_url)} alt={product.name} />
        ) : (
          <div className="product-image-placeholder">No image</div>
        )}
      </div>
      <div className="product-body">
        <h3>{product.name}</h3>
        {product.description && <p className="product-desc">{product.description}</p>}
        <div className="product-footer">
          <span className="product-price">₹{Number(product.price).toFixed(2)}</span>
          {product.in_stock ? (
            <button className="btn" onClick={handleAdd}>{added ? 'Added ✓' : 'Add to Cart'}</button>
          ) : (
            <span className="badge FAILED">Out of stock</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Storefront() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeCategory, setActiveCategory] = useState('');
  const [search, setSearch] = useState('');
  const { count } = useCart();
  const navigate = useNavigate();

  const loadProducts = useCallback(async () => {
    const res = await api.get('/store/products', {
      params: { categoryId: activeCategory || undefined, search: search || undefined },
    });
    setProducts(res.data.data);
  }, [activeCategory, search]);

  useEffect(() => {
    api.get('/store/categories').then((res) => setCategories(res.data.data));
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  return (
    <div className="storefront">
      <div className="storefront-topbar">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={LOGO_URL} alt="Store logo" style={{ height: 36, width: 36, borderRadius: 8, objectFit: 'cover' }} />
          Digital Store
        </h1>
        <button className="btn" onClick={() => navigate('/store/cart')}>
          🛒 Cart {count > 0 && `(${count})`}
        </button>
      </div>

      <div className="storefront-controls">
        <input
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="product-grid">
        {products.length === 0 && <p style={{ color: '#999' }}>No products found.</p>}
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}
