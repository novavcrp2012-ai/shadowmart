import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useSocket } from '../../context/SocketContext';
import { usePolling } from '../../hooks/usePolling';

export default function StoreOrderStatus() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const socket = useSocket();
  const navigate = useNavigate();

  const loadOrder = useCallback(async () => {
    try {
      const res = await api.get(`/store/orders/${orderId}`);
      setOrder(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Order not found');
    }
  }, [orderId]);

  useEffect(() => { loadOrder(); }, [loadOrder]);

  // Baseline refresh (works on Vercel too) — stop once paid + codes are delivered
  const stillWaiting = !order || order.status === 'PENDING' || (order.status === 'PAID' && order.delivered_codes.length === 0);
  usePolling(loadOrder, 3000, stillWaiting);

  // Bonus low-latency refresh via Socket.IO for self-hosted deployments
  useEffect(() => {
    if (!socket) return;
    const onUpdate = (updated) => { if (updated.order_id === orderId) loadOrder(); };
    const onDelivered = (payload) => { if (payload.order_id === orderId) loadOrder(); };
    socket.on('order:updated', onUpdate);
    socket.on('order:delivered', onDelivered);
    return () => {
      socket.off('order:updated', onUpdate);
      socket.off('order:delivered', onDelivered);
    };
  }, [socket, orderId, loadOrder]);

  if (error) return <div className="storefront"><p className="error-text">{error}</p></div>;
  if (!order) return <div className="storefront"><p>Loading...</p></div>;

  return (
    <div className="storefront">
      <div className="storefront-topbar">
        <h1>Order {order.order_id}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/store')}>← Back to Store</button>
      </div>

      <div className="card">
        <p><strong>Amount:</strong> ₹{Number(order.amount).toFixed(2)}</p>
        <p><strong>Status:</strong> <span className={`badge ${order.status}`}>{order.status}</span></p>

        <h4 style={{ marginTop: 16 }}>Items</h4>
        <ul>
          {order.items.map((it) => (
            <li key={it.id}>{it.quantity} × {it.product_name} — ₹{Number(it.unit_price).toFixed(2)} each</li>
          ))}
        </ul>
      </div>

      {order.status === 'PENDING' && (
        <div className="card qr-box">
          <img src={order.qr_code_base64} alt="UPI QR Code" />
          <p style={{ fontSize: 13, wordBreak: 'break-all', color: '#555' }}>{order.upi_link}</p>
          <a className="btn" href={order.upi_link} style={{ textDecoration: 'none' }}>Open in UPI App</a>
          <p style={{ marginTop: 12, color: '#777', fontSize: 13 }}>
            This page updates automatically once your payment is confirmed.
          </p>
        </div>
      )}

      {order.status === 'PAID' && (
        <div className="card">
          <h3 style={{ color: '#16a34a' }}>✅ Payment Received — Here's your product:</h3>
          {order.delivered_codes.length === 0 && (
            <p style={{ color: '#d97706' }}>Delivery in progress — refresh in a few seconds. If this persists, contact support with your order ID.</p>
          )}
          {order.delivered_codes.map((d, idx) => (
            <div key={idx} className="delivered-code-box">
              <strong>{d.product_name}</strong>
              <pre>{d.content}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
