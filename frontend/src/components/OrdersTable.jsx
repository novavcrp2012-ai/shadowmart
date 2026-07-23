import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function OrdersTable({ orders }) {
  const navigate = useNavigate();

  return (
    <div className="card">
      <table>
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Amount</th>
            <th>Method</th>
            <th>Customer</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 && (
            <tr><td colSpan={6} style={{ textAlign: 'center', color: '#999', padding: 20 }}>No orders yet</td></tr>
          )}
          {orders.map((o) => (
            <tr
              key={o.order_id}
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/orders/${o.order_id}`)}
            >
              <td>{o.order_id}</td>
              <td>₹{Number(o.amount).toFixed(2)}</td>
              <td>{o.payment_method}</td>
              <td>{o.customer_name || '—'}</td>
              <td><span className={`badge ${o.status}`}>{o.status}</span></td>
              <td>{new Date(o.created_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
