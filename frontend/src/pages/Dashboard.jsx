import React, { useEffect, useState, useCallback } from 'react';
import api from '../api/api';
import { useSocket } from '../context/SocketContext';
import { usePolling } from '../hooks/usePolling';
import StatsCards from '../components/StatsCards';
import OrdersTable from '../components/OrdersTable';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [utrQuery, setUtrQuery] = useState('');
  const [utrResults, setUtrResults] = useState(null);
  const socket = useSocket();

  const loadData = useCallback(async () => {
    const [statsRes, ordersRes] = await Promise.all([
      api.get('/orders/stats/summary'),
      api.get('/orders', { params: { status: statusFilter || undefined, search: search || undefined } }),
    ]);
    setStats(statsRes.data.data);
    setOrders(ordersRes.data.data);
  }, [statusFilter, search]);

  useEffect(() => { loadData(); }, [loadData]);

  // Baseline refresh — works everywhere, including Vercel (see usePolling.js)
  usePolling(loadData, 5000, true);

  // Bonus low-latency refresh via Socket.IO — only fires if the backend is
  // self-hosted with a persistent process; harmless no-op on Vercel.
  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadData();
    socket.on('order:updated', refresh);
    socket.on('payment:success', refresh);
    return () => {
      socket.off('order:updated', refresh);
      socket.off('payment:success', refresh);
    };
  }, [socket, loadData]);

  async function handleUtrSearch(e) {
    e.preventDefault();
    if (!utrQuery) { setUtrResults(null); return; }
    const res = await api.get('/payment/search', { params: { utr: utrQuery } });
    setUtrResults(res.data.data);
  }

  return (
    <div>
      <div className="topbar">
        <h1>Merchant Dashboard</h1>
      </div>

      <StatsCards stats={stats} />

      <div className="card">
        <form onSubmit={handleUtrSearch} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <input
            placeholder="Search by UTR..."
            value={utrQuery}
            onChange={(e) => setUtrQuery(e.target.value)}
          />
          <button className="btn" type="submit">Search</button>
        </form>

        {utrResults && (
          <table>
            <thead>
              <tr><th>UTR</th><th>Order</th><th>Amount</th><th>Sender</th><th>Date</th></tr>
            </thead>
            <tbody>
              {utrResults.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: '#999' }}>No matching transactions</td></tr>
              )}
              {utrResults.map((t) => (
                <tr key={t.id}>
                  <td>{t.utr || '—'}</td>
                  <td>{t.order_id}</td>
                  <td>₹{Number(t.amount).toFixed(2)}</td>
                  <td>{t.sender_name || '—'}</td>
                  <td>{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <input placeholder="Search orders by ID / customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div style={{ width: 200 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>
      </div>

      <h3 style={{ marginBottom: 12 }}>Recent Orders</h3>
      <OrdersTable orders={orders} />
    </div>
  );
}
