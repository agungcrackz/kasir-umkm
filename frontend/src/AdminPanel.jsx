// ─────────────────────────────────────────────────────────────
// AdminPanel.jsx — Modal panel admin toko (kelola user & ganti password)
// Hanya bisa dibuka oleh user dengan role 'admin' atau 'kasir'
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Trash2, UserPlus, KeyRound, Users, Bell } from 'lucide-react';

// URL backend — ikut env yang sama dengan App.jsx
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// ── TAB: DAFTAR USER ──────────────────────────────────────────
function UserList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', name: '', role: 'kasir' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/auth/users`);
      setUsers(res.data);
    } catch { /* handled by interceptor */ }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await axios.post(`${API_URL}/auth/users`, form);
      setForm({ username: '', password: '', name: '', role: 'kasir' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err?.response?.data?.error || 'Gagal menambahkan user.');
    }
    setSaving(false);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Hapus user "${name}"?`)) return;
    try {
      await axios.delete(`${API_URL}/auth/users/${id}`);
      load();
    } catch (err) {
      alert(err?.response?.data?.error || 'Gagal menghapus user.');
    }
  };

  return (
    <div>
      <div className="admin-section-header">
        <h3 className="card-title" style={{ margin: 0 }}><Users size={18} /> Daftar User</h3>
        <button className="btn-simpan" onClick={() => { setShowForm(!showForm); setError(''); }}>
          <UserPlus size={15} style={{ marginRight: 6 }} />
          {showForm ? 'Batal' : 'Tambah User'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="admin-form">
          <div className="admin-form-grid">
            <div className="login-field">
              <label>Nama Lengkap</label>
              <input placeholder="Nama lengkap..." value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="login-field">
              <label>Username</label>
              <input placeholder="Username..." value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required />
            </div>
            <div className="login-field">
              <label>Password</label>
              <input type="password" placeholder="Min. 6 karakter..." value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
            </div>
            <div className="login-field">
              <label>Role</label>
              <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} className="admin-select">
                <option value="kasir">Kasir</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          {error && <div className="login-error">{error}</div>}
          <button type="submit" className="btn-simpan" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan User'}
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ textAlign: 'center', color: '#999', padding: '20px' }}>Memuat...</p>
      ) : (
        <div style={{ overflowX: 'auto', marginTop: '16px' }}>
          <table className="stock-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Username</th>
                <th>Role</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td style={{ color: '#555' }}>{u.username}</td>
                  <td>
                    <span className={`role-badge role-${u.role}`}>{u.role}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="btn-delete" onClick={() => handleDelete(u.id, u.name)} title="Hapus user">
                      <Trash2 size={16} color="#EF4444" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── TAB: GANTI PASSWORD ───────────────────────────────────────
function ChangePassword() {
  const [form, setForm] = useState({ password_lama: '', password_baru: '', konfirmasi: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (form.password_baru !== form.konfirmasi) return setError('Konfirmasi password tidak cocok.');
    setLoading(true);
    try {
      const res = await axios.put(`${API_URL}/auth/change-password`, {
        password_lama: form.password_lama,
        password_baru: form.password_baru,
      });
      setSuccess(res.data.message);
      setForm({ password_lama: '', password_baru: '', konfirmasi: '' });
    } catch (err) {
      setError(err?.response?.data?.error || 'Gagal mengganti password.');
    }
    setLoading(false);
  };

  return (
    <div>
      <h3 className="card-title"><KeyRound size={18} /> Ganti Password</h3>
      <form onSubmit={handleSubmit} style={{ maxWidth: '400px' }}>
        <div className="login-field">
          <label>Password Lama</label>
          <input type="password" placeholder="Masukkan password lama..." value={form.password_lama}
            onChange={e => setForm({ ...form, password_lama: e.target.value })} required />
        </div>
        <div className="login-field">
          <label>Password Baru</label>
          <input type="password" placeholder="Min. 6 karakter..." value={form.password_baru}
            onChange={e => setForm({ ...form, password_baru: e.target.value })} required />
        </div>
        <div className="login-field">
          <label>Konfirmasi Password Baru</label>
          <input type="password" placeholder="Ulangi password baru..." value={form.konfirmasi}
            onChange={e => setForm({ ...form, konfirmasi: e.target.value })} required />
        </div>
        {error && <div className="login-error">{error}</div>}
        {success && <div className="login-success">{success}</div>}
        <button type="submit" className="btn-simpan" disabled={loading} style={{ marginTop: '4px' }}>
          {loading ? 'Menyimpan...' : 'Ganti Password'}
        </button>
      </form>
    </div>
  );
}

// ── TAB: NOTIFIKASI WA ───────────────────────────────────────
function NotifWA() {
  const [form, setForm] = useState({ wa_token: '', wa_notif_number: '', stok_min_notif: '5' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    axios.get(`${API_URL}/notif`).then(res => {
      setForm({
        wa_token: res.data.wa_token || '',
        wa_notif_number: res.data.wa_notif_number || '',
        stok_min_notif: String(res.data.stok_min_notif || 5)
      });
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setSaving(true);
    try {
      const res = await axios.put(`${API_URL}/notif`, form);
      setSuccess(res.data.message);
    } catch (err) { setError(err?.response?.data?.error || 'Gagal menyimpan.'); }
    setSaving(false);
  };

  const handleTest = async () => {
    setError(''); setSuccess('');
    setTesting(true);
    try {
      const res = await axios.post(`${API_URL}/notif/test`);
      setSuccess(res.data.message);
    } catch (err) { setError(err?.response?.data?.error || 'Gagal kirim test.'); }
    setTesting(false);
  };

  if (loading) return <p style={{ color: '#999', textAlign: 'center', padding: 20 }}>Memuat...</p>;

  return (
    <div>
      <h3 className="card-title"><Bell size={18} /> Notifikasi Stok via WhatsApp</h3>
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '12px 14px', marginBottom: 16, fontSize: 13 }}>
        <strong>Cara setup:</strong>
        <ol style={{ margin: '6px 0 0 16px', lineHeight: 1.8 }}>
          <li>Daftar di <a href="https://fonnte.com" target="_blank" rel="noreferrer" style={{ color: '#4F46E5' }}>fonnte.com</a> (gratis)</li>
          <li>Hubungkan nomor WA kamu di dashboard Fonnte</li>
          <li>Copy token dari dashboard Fonnte, paste di bawah</li>
          <li>Isi nomor WA penerima notif (format: 628xxx)</li>
          <li>Klik Simpan lalu Test Kirim</li>
        </ol>
      </div>
      <form onSubmit={handleSave} style={{ maxWidth: 420 }}>
        <div className="login-field">
          <label>Token Fonnte</label>
          <input placeholder="Paste token dari fonnte.com..." value={form.wa_token}
            onChange={e => setForm({ ...form, wa_token: e.target.value })} />
        </div>
        <div className="login-field">
          <label>Nomor WA Penerima Notif</label>
          <input placeholder="Contoh: 6281234567890" value={form.wa_notif_number}
            onChange={e => setForm({ ...form, wa_notif_number: e.target.value })} />
          <small style={{ color: '#888', fontSize: 11 }}>Gunakan format internasional tanpa + (628xxx)</small>
        </div>
        <div className="login-field">
          <label>Batas Stok Minimum (kirim notif jika stok ≤ angka ini)</label>
          <input type="number" min="1" placeholder="5" value={form.stok_min_notif}
            onChange={e => setForm({ ...form, stok_min_notif: e.target.value })} />
        </div>
        {error && <div className="login-error">{error}</div>}
        {success && <div className="login-success">{success}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button type="submit" className="btn-simpan" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button type="button" onClick={handleTest} disabled={testing}
            style={{ padding: '10px 16px', borderRadius: 6, border: '1px solid #ddd', background: 'white', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            {testing ? 'Mengirim...' : '📱 Test Kirim WA'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ── MAIN ADMIN PANEL MODAL ────────────────────────────────────
function AdminPanel({ onClose, user }) {
  const [tab, setTab] = useState(user?.role === 'admin' ? 'users' : 'password');

  const tabs = [
    ...(user?.role === 'admin' ? [{ key: 'users', label: 'Kelola User' }] : []),
    { key: 'password', label: 'Ganti Password' },
    ...(user?.role === 'admin' ? [{ key: 'notif', label: '🔔 Notif WA' }] : []),
  ];

  return (
    <div className="modal-backdrop">
      <div className="admin-panel-box">
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>⚙️ Panel Admin</h3>
          <button className="modal-close" onClick={onClose}><X size={22} color="#666" /></button>
        </div>

        {/* TABS */}
        <div className="admin-tabs">
          {tabs.map(t => (
            <button key={t.key} className={`admin-tab-btn${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="admin-panel-body">
          {tab === 'users' && <UserList />}
          {tab === 'password' && <ChangePassword />}
          {tab === 'notif' && <NotifWA />}
        </div>
      </div>
    </div>
  );
}

export default AdminPanel;
