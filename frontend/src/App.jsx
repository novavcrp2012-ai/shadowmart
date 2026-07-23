import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { SocketProvider } from './context/SocketContext';
import { CartProvider } from './context/CartContext';
import { LOGO_URL } from './constants';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CreateOrder from './pages/CreateOrder';
import OrderDetail from './pages/OrderDetail';

import ManageCategories from './pages/admin/ManageCategories';
import ManageProducts from './pages/admin/ManageProducts';
import ManageStock from './pages/admin/ManageStock';

import Storefront from './pages/store/Storefront';
import Cart from './pages/store/Cart';
import StoreOrderStatus from './pages/store/StoreOrderStatus';

function isAuthenticated() {
  return !!localStorage.getItem('token');
}

function ProtectedRoute({ children }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />;
  return children;
}

function Sidebar() {
  return (
    <div className="sidebar">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <img src={LOGO_URL} alt="logo" style={{ height: 28, width: 28, borderRadius: 6, objectFit: 'cover' }} />
        UPI Collect
      </h2>
      <NavLink to="/" end>Dashboard</NavLink>
      <NavLink to="/create-order">Create Order</NavLink>

      <div style={{ margin: '16px 0 8px', fontSize: 11, textTransform: 'uppercase', color: '#7d81a0', letterSpacing: 0.5 }}>
        Digital Store
      </div>
      <NavLink to="/admin/categories">Categories</NavLink>
      <NavLink to="/admin/products">Products</NavLink>
      <a href="/store" target="_blank" rel="noreferrer">View Storefront ↗</a>

      <a
        href="#logout"
        onClick={(e) => {
          e.preventDefault();
          localStorage.removeItem('token');
          window.location.href = '/login';
        }}
        style={{ marginTop: 16 }}
      >
        Logout
      </a>
    </div>
  );
}

function Layout({ children }) {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-content">{children}</div>
    </div>
  );
}

export default function App() {
  return (
    <SocketProvider>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            {/* ---------- Auth ---------- */}
            <Route path="/login" element={<Login />} />

            {/* ---------- Merchant Dashboard (protected) ---------- */}
            <Route
              path="/"
              element={<ProtectedRoute><Layout><Dashboard /></Layout></ProtectedRoute>}
            />
            <Route
              path="/create-order"
              element={<ProtectedRoute><Layout><CreateOrder /></Layout></ProtectedRoute>}
            />
            <Route
              path="/orders/:orderId"
              element={<ProtectedRoute><Layout><OrderDetail /></Layout></ProtectedRoute>}
            />

            {/* ---------- Admin: Digital Store management (protected) ---------- */}
            <Route
              path="/admin/categories"
              element={<ProtectedRoute><Layout><ManageCategories /></Layout></ProtectedRoute>}
            />
            <Route
              path="/admin/products"
              element={<ProtectedRoute><Layout><ManageProducts /></Layout></ProtectedRoute>}
            />
            <Route
              path="/admin/products/:productId/stock"
              element={<ProtectedRoute><Layout><ManageStock /></Layout></ProtectedRoute>}
            />

            {/* ---------- Public Storefront (no login required) ---------- */}
            <Route path="/store" element={<Storefront />} />
            <Route path="/store/cart" element={<Cart />} />
            <Route path="/store/orders/:orderId" element={<StoreOrderStatus />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </SocketProvider>
  );
}
