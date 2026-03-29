// ─────────────────────────────────────────────────────────────
// Root.jsx — Entry point aplikasi
// Cek token di localStorage:
//   - Tidak ada token → tampilkan Login
//   - Token ada, role super_admin → tampilkan SuperAdminPanel
//   - Token ada, role lain → tampilkan App (kasir)
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import App from './App.jsx';
import Login from './Login.jsx';
import SuperAdminPanel from './SuperAdminPanel.jsx';

// Decode payload JWT tanpa library tambahan
function parseToken(token) {
  try { return JSON.parse(atob(token.split('.')[1])); } catch { return null; }
}

function Root() {
  const [token, setToken] = useState(() => localStorage.getItem('pos_token') || '');

  const handleLogin = (t) => setToken(t);

  const handleLogout = () => {
    localStorage.removeItem('pos_token');
    localStorage.removeItem('pos_tenant');
    setToken('');
  };

  if (!token) return <Login onLogin={handleLogin} />;

  const user = parseToken(token);
  const tenant = JSON.parse(localStorage.getItem('pos_tenant') || 'null');

  // Ubah title tab browser sesuai nama toko
  document.title = tenant?.name ? `${tenant.name} — Kasir` : 'Kasir UMKM';

  if (user?.role === 'super_admin') {
    return <SuperAdminPanel onLogout={handleLogout} user={user} />;
  }

  return <App onLogout={handleLogout} user={user} tenant={tenant} />;
}

export default Root;
