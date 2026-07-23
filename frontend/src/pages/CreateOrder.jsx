import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/api';

export default function CreateOrder() {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI_QR');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/orders/create', {
        amount: Number(amount),
        paymentMethod,
        customerName,
        customerEmail,
        note,
      });
      navigate(`/orders/${res.data.data.order_id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create order');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="topbar"><h1>Create Payment Order</h1></div>

      <div className="card" style={{ maxWidth: 480 }}>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Amount (INR)</label>
            <input type="number" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Payment Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="UPI_QR">UPI QR Code</option>
              <option value="UPI_LINK">UPI Deep Link</option>
              <option value="FAMPAY">FamPay</option>
            </select>
          </div>

          <div className="form-group">
            <label>Customer Name (optional)</label>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Customer Email (optional)</label>
            <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          {error && <p className="error-text">{error}</p>}

          <button className="btn" disabled={loading}>
            {loading ? 'Creating...' : 'Create Order'}
          </button>
        </form>
      </div>
    </div>
  );
}
