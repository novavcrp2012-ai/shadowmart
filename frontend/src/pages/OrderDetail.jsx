import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/api';
import { useSocket } from '../context/SocketContext';
import { usePolling } from '../hooks/usePolling';
import QRDisplay from '../components/QRDisplay';

export default function OrderDetail() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const socket = useSocket();

  const loadOrder = useCallback(async () => {
    try {
      const res = await api.get(`/orders/${orderId}`);
      setOrder(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Order not found');
    }
  }, [orderId]);

  useEffect(() => { loadOrder(); }, [loadOrder]);

  // Baseline refresh (works on Vercel too) — stop polling once PAID, nothing more to wait for
  usePolling(loadOrder, 4000, order?.status === 'PENDING');

  // Bonus low-latency refresh via Socket.IO for self-hosted deployments
  useEffect(() => {
    if (!socket) return;
    const onUpdate = (updated) => {
      if (updated.order_id === orderId) setOrder(updated);
    };
    socket.on('order:updated', onUpdate);
    return () => socket.off('order:updated', onUpdate);
  }, [socket, orderId]);

  if (error) return <p className="error-text">{error}</p>;
  if (!order) return <p>Loading...</p>;

  return (
    <div>
      <div className="topbar">
        <h1>Order {order.order_id}</h1>
        <span className={`badge ${order.status}`}>{order.status}</span>
      </div>

      <div className="card" style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <p><strong>Amount:</strong> ₹{Number(order.amount).toFixed(2)}</p>
          <p><strong>Payment Method:</strong> {order.payment_method}</p>
          <p><strong>Customer:</strong> {order.customer_name || '—'}</p>
          <p><strong>Created:</strong> {new Date(order.created_at).toLocaleString()}</p>
          {order.paid_at && <p><strong>Paid At:</strong> {new Date(order.paid_at).toLocaleString()}</p>}
        </div>

        {order.status === 'PENDING' && (
          <div style={{ flex: 1, minWidth: 260 }}>
            <QRDisplay qrCodeBase64={order.qr_code_base64} upiLink={order.upi_link} />
          </div>
        )}

        {order.status === 'PAID' && (
          <div style={{ flex: 1, minWidth: 260, textAlign: 'center' }}>
            <h2 style={{ color: '#16a34a' }}>✅ Payment Received</h2>
          </div>
        )}
      </div>
    </div>
  );
}
