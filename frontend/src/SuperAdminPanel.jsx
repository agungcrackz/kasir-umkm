import { useState, useEffect } from 'react';
import axios from 'axios';
import { Trash2, PlusCircle, Store, Users, ShoppingBag, ToggleLeft, ToggleRight, KeyRound, Pencil } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('pos_token');
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  config.headers['ngrok-skip-browser-warning'] = 'true';
  return config;
});

function SuperAdminPanel({ onLogout, user }) {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', owner_name: '', admin_username: '', admin_password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showChangePass, setShowChangePass] = useState(false);
  const [passForm, setPassForm] = useState({ password_lama: '', password_baru: '', konfirmasi: '' });
  const [passLoading, setPassLoading] = useState(false);
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');
  const [editTenant, setEditTenant] = useState(null); // { id, name, slogan }
  const [editSaving, setEditSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/tenants`);
      setTenants(res.data);
    } catch { /* interceptor handles 401 */ }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setSaving(true);
    try {
      const res = await axios.post(`${API_URL}/tenants`, form);
      setSuccess(res.data.message);
      setForm({ name: '', slug: '', owner_name: '', admin_username: '', admin_password: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err?.response?.data?.error || 'Gagal membuat toko.');
    }
    setSaving(false);
  };

  const handleEditInfo = async (e) => {
    e.preventDefault();
    setEditSaving(true);
    try {
      const res = await axios.patch(`${API_URL}/tenants/${editTenant.id}/info`, {
        name: editTenant.name,
        slogan: editTenant.slogan
      });
      setTenants(tenants.map(t => t.id === editTenant.id ? { ...t, name: res.data.tenant.name, slogan: res.data.tenant.slogan } : t));
      setEditTenant(null);
    } catch (err) {
      alert(err?.response?.data?.error || 'Gagal update info toko.');
    }
    setEditSaving(false);
  };

  const handleToggle = async (id, name, isActive) => {
    const action = isActive ? 'nonaktifkan' : 'aktifkan';
    if (!window.confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} toko "${name}"?`)) return;
    try {
      const res = await axios.patch(`${API_URL}/tenants/${id}/toggle`);
      setTenants(tenants.map(t => t.id === id ? { ...t, is_active: res.data.is_active } : t));
    } catch (err) {
      alert(err?.response?.data?.error || 'Gagal mengubah status toko.');
    }
  };

  const handleChangePass = async (e) => {
    e.preventDefault();
    setPassError(''); setPassSuccess('');
    if (passForm.password_baru !== passForm.konfirmasi) return setPassError('Konfirmasi password tidak cocok.');
    setPassLoading(true);
    try {
      const res = await axios.put(`${API_URL}/auth/change-password`, {
        password_lama: passForm.password_lama,
        password_baru: passForm.password_baru,
      });
      setPassSuccess(res.data.message);
      setPassForm({ password_lama: '', password_baru: '', konfirmasi: '' });
    } catch (err) {
      setPassError(err?.response?.data?.error || 'Gagal mengganti password.');
    }
    setPassLoading(false);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Hapus toko "${name}" beserta SEMUA data (user, produk, transaksi)?`)) return;
    try {
      await axios.delete(`${API_URL}/tenants/${id}`);
      load();
    } catch (err) {
      alert(err?.response?.data?.error || 'Gagal menghapus toko.');
    }
  };

  return (
    <div className="app-wrapper">
      <div className="app-header">
        <h1 className="app-title">⚡ Super Admin Panel</h1>
        <div className="app-header-actions">
          <span className="user-greeting">👋 {user?.name}</span>
          <button onClick={() => { setShowChangePass(true); setPassError(''); setPassSuccess(''); }} className="btn-admin">
            <KeyRound size={15} /> Ganti Password
          </button>
          <button onClick={onLogout} className="btn-logout">Keluar</button>
        </div>
      </div>

      {/* MODAL GANTI PASSWORD */}
      {showChangePass && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}><KeyRound size={16} /> Ganti Password</h3>
              <button className="modal-close" onClick={() => setShowChangePass(false)}>
                <KeyRound size={0} />
                <span style={{ fontSize: 20, lineHeight: 1, color: '#666' }}>×</span>
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleChangePass}>
                <div className="login-field">
                  <label>Password Lama</label>
                  <input type="password" placeholder="Masukkan password lama..." className="modal-input"
                    value={passForm.password_lama} onChange={e => setPassForm({ ...passForm, password_lama: e.target.value })} required />
                </div>
                <div className="login-field">
                  <label>Password Baru</label>
                  <input type="password" placeholder="Min. 6 karakter..." className="modal-input"
                    value={passForm.password_baru} onChange={e => setPassForm({ ...passForm, password_baru: e.target.value })} required />
                </div>
                <div className="login-field">
                  <label>Konfirmasi Password Baru</label>
                  <input type="password" placeholder="Ulangi password baru..." className="modal-input"
                    value={passForm.konfirmasi} onChange={e => setPassForm({ ...passForm, konfirmasi: e.target.value })} required />
                </div>
                {passError && <div className="login-error">{passError}</div>}
                {passSuccess && <div className="login-success">{passSuccess}</div>}
                <div className="modal-actions">
                  <button type="submit" className="btn-stock-set" disabled={passLoading}>
                    {passLoading ? 'Menyimpan...' : 'Simpan'}
                  </button>
                  <button type="button" className="btn-stock-add" style={{ background: '#6B7280' }}
                    onClick={() => setShowChangePass(false)}>Batal</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT INFO TOKO */}
      {editTenant && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>✏️ Edit Info Toko</h3>
              <button className="modal-close" onClick={() => setEditTenant(null)}>
                <span style={{ fontSize: 20, color: '#666' }}>×</span>
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleEditInfo}>
                <div className="login-field">
                  <label>Nama Toko</label>
                  <input className="modal-input" placeholder="Nama toko..." value={editTenant.name}
                    onChange={e => setEditTenant({ ...editTenant, name: e.target.value })} required />
                </div>
                <div className="login-field">
                  <label>Slogan Toko</label>
                  <input className="modal-input" placeholder="Contoh: Murah, Lengkap, Terpercaya"
                    value={editTenant.slogan || ''}
                    onChange={e => setEditTenant({ ...editTenant, slogan: e.target.value })} />
                </div>
                <div className="modal-actions">
                  <button type="submit" className="btn-stock-set" disabled={editSaving}>
                    {editSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>
                  <button type="button" className="btn-stock-add" style={{ background: '#6B7280' }}
                    onClick={() => setEditTenant(null)}>Batal</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* STATS */}
      <div className="dashboard-grid" style={{ marginBottom: '24px', marginTop: 0 }}>
        <div className="dashboard-card">
          <div className="dashboard-label"><Store size={16} /> Total Toko</div>
          <div className="dashboard-amount" style={{ color: '#4F46E5' }}>{tenants.length}</div>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-label"><Users size={16} /> Total User</div>
          <div className="dashboard-amount" style={{ color: '#059669' }}>
            {tenants.reduce((a, t) => a + (t.total_users || 0), 0)}
          </div>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-label"><ShoppingBag size={16} /> Total Transaksi</div>
          <div className="dashboard-amount" style={{ color: '#F59E0B' }}>
            {tenants.reduce((a, t) => a + (t.total_transaksi || 0), 0)}
          </div>
        </div>
      </div>

      {/* DAFTAR TOKO */}
      <div className="card">
        <div className="admin-section-header">
          <h3 className="card-title" style={{ margin: 0 }}><Store size={18} /> Daftar Toko</h3>
          <button className="btn-simpan" onClick={() => { setShowForm(!showForm); setError(''); setSuccess(''); }}>
            <PlusCircle size={15} style={{ marginRight: 6 }} />
            {showForm ? 'Batal' : 'Buat Toko Baru'}
          </button>
        </div>

        {success && <div className="login-success">{success}</div>}

        {showForm && (
          <form onSubmit={handleAdd} className="admin-form">
            <div className="admin-form-grid">
              <div className="login-field">
                <label>Nama Toko</label>
                <input placeholder="Contoh: Warung Bu Sari" value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="login-field">
                <label>Kode Toko (slug)</label>
                <input placeholder="Contoh: warung-bu-sari" value={form.slug}
                  onChange={e => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/\s/g, '-') })} required />
                <small style={{ color: '#888', fontSize: '11px' }}>Huruf kecil, angka, tanda hubung</small>
              </div>
              <div className="login-field">
                <label>Nama Pemilik</label>
                <input placeholder="Nama pemilik toko..." value={form.owner_name}
                  onChange={e => setForm({ ...form, owner_name: e.target.value })} />
              </div>
              <div className="login-field">
                <label>Username Admin Toko</label>
                <input placeholder="Username untuk login..." value={form.admin_username}
                  onChange={e => setForm({ ...form, admin_username: e.target.value })} required />
              </div>
              <div className="login-field">
                <label>Password Admin Toko</label>
                <input type="password" placeholder="Min. 6 karakter..." value={form.admin_password}
                  onChange={e => setForm({ ...form, admin_password: e.target.value })} required />
              </div>
            </div>
            {error && <div className="login-error">{error}</div>}
            <button type="submit" className="btn-simpan" disabled={saving}>
              {saving ? 'Membuat...' : 'Buat Toko'}
            </button>
          </form>
        )}

        {loading ? (
          <p style={{ textAlign: 'center', color: '#999', padding: '30px' }}>Memuat data toko...</p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: '16px' }}>
            <table className="stock-table">
              <thead>
                <tr>
                  <th>Nama Toko</th>
                  <th>Kode (Slug)</th>
                  <th>Pemilik</th>
                  <th style={{ textAlign: 'center' }}>User</th>
                  <th style={{ textAlign: 'center' }}>Produk</th>
                  <th style={{ textAlign: 'center' }}>Transaksi</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th>Dibuat</th>
                  <th style={{ textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tenants.length === 0 && (
                  <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#999' }}>
                    Belum ada toko. Buat toko pertama!
                  </td></tr>
                )}
                {tenants.map(t => (
                  <tr key={t.id} style={{ opacity: t.is_active ? 1 : 0.55 }}>
                    <td><strong>{t.name}</strong></td>
                    <td><span className="role-badge role-kasir">{t.slug}</span></td>
                    <td>{t.owner_name || '-'}</td>
                    <td style={{ textAlign: 'center' }}>{t.total_users}</td>
                    <td style={{ textAlign: 'center' }}>{t.total_products}</td>
                    <td style={{ textAlign: 'center' }}>{t.total_transaksi}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`role-badge ${t.is_active ? 'badge-active' : 'badge-inactive'}`}>
                        {t.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px', color: '#888' }}>
                      {new Date(t.created_at).toLocaleDateString('id-ID')}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="action-cell">
                        <button
                          onClick={() => setEditTenant({ id: t.id, name: t.name, slogan: t.slogan || '' })}
                          className="btn-icon" title="Edit nama & slogan">
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleToggle(t.id, t.name, t.is_active)}
                          className={`btn-toggle ${t.is_active ? 'btn-toggle-off' : 'btn-toggle-on'}`}
                          title={t.is_active ? 'Nonaktifkan toko' : 'Aktifkan toko'}
                        >
                          {t.is_active
                            ? <><ToggleRight size={15} /> Nonaktifkan</>
                            : <><ToggleLeft size={15} /> Aktifkan</>
                          }
                        </button>
                        <button className="btn-delete" onClick={() => handleDelete(t.id, t.name)} title="Hapus toko">
                          <Trash2 size={16} color="#EF4444" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SuperAdminPanel;
