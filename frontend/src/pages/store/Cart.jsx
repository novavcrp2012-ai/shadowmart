import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useCart } from '../../context/CartContext';
import { resolveImageUrl } from '../../constants';

export default function Cart() {
  const { items, updateQuantity, removeItem, total, clearCart } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI_QR');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleCheckout() {
    setError('');
    if (items.length === 0) return;
    setLoading(true);
    try {
      const res = await api.post('/store/checkout', {
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        customerName,
        customerEmail,
        paymentMethod,
      });
      clearCart();
      navigate(`/store/orders/${res.data.data.order_id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="storefront">
      <div className="storefront-topbar">
        <h1>🛒 Your Cart</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/store')}>← Continue Shopping</button>
      </div>

      <div className="card">
        {items.length === 0 && <p style={{ color: '#999' }}>Your cart is empty.</p>}
        {items.map(({ product, quantity }) => (
          <div key={product.id} className="cart-row">
            {product.image_url && <img src={resolveImageUrl(product.image_url)} alt={product.name} />}
            <div style={{ flex: 1 }}>
              <strong>{product.name}</strong>
              <div style={{ color: '#666', fontSize: 13 }}>₹{Number(product.price).toFixed(2)} each</div>
            </div>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => updateQuantity(product.id, Number(e.target.value))}
              style={{ width: 70 }}
            />
            <strong style={{ width: 90, textAlign: 'right' }}>₹{(product.price * quantity).toFixed(2)}</strong>
            <button className="btn-link" onClick={() => removeItem(product.id)}>Remove</button>
          </div>
        ))}

        {items.length > 0 && (
          <div style={{ textAlign: 'right', marginTop: 16, fontSize: 18 }}>
            <strong>Total: ₹{total.toFixed(2)}</strong>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="card" style={{ maxWidth: 480 }}>
          <h3>Checkout Details</h3>
          <div className="form-group">
            <label>Name (optional)</label>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Email (optional)</label>
            <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Payment Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="UPI_QR">UPI QR Code</option>
              <option value="UPI_LINK">UPI Deep Link</option>
              <option value="FAMPAY">FamPay</option>
            </select>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn" disabled={loading} onClick={handleCheckout}>
            {loading ? 'Placing order...' : 'Proceed to Pay'}
          </button>
        </div>
      )}
    </div>
  );
}
