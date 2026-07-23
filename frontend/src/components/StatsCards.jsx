import React from 'react';

export default function StatsCards({ stats }) {
  const items = [
    { key: 'total', label: 'Total Orders', className: '' },
    { key: 'paid', label: 'Paid Orders', className: 'paid' },
    { key: 'pending', label: 'Pending Orders', className: 'pending' },
    { key: 'failed', label: 'Failed Orders', className: 'failed' },
  ];

  return (
    <div className="stats-grid">
      {items.map((item) => (
        <div key={item.key} className={`stat-card ${item.className}`}>
          <div className="label">{item.label}</div>
          <div className="value">{stats?.[item.key] ?? 0}</div>
        </div>
      ))}
    </div>
  );
}
