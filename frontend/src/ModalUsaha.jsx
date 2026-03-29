// ─────────────────────────────────────────────────────────────
// ModalUsaha.jsx — Panel modal usaha (catat pengeluaran & lihat laba)
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Trash2, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const fmt = (val) => Number(val || 0).toLocaleString('id-ID');
const fmtInput = (val) => val.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function ModalUsaha({ onClose }) {
  const now = new Date();
  const [bulan, setBulan] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [tahun, setTahun] = useState(String(now.getFullYear()));
  const [data, setData] = useState([]);
  const [ringkasan, setRingkasan] = useState({ totalModal: 0, omzet: 0, labaBersih: 0, pendapatanBersih: 0 });
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    nama_barang: '', harga_beli: '', harga_jual: '', jumlah: '1',
    tanggal: new Date().toISOString().split('T')[0], keterangan: ''
  });
  const [showForm, setShowForm] = useState(false); // form tersembunyi by default
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { load(); }, [bulan, tahun]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/modal`, { params: { bulan, tahun } });
      setData(res.data.data);
      setRingkasan({ totalModal: res.data.totalModal, omzet: res.data.omzet, labaBersih: res.data.labaBersih, pendapatanBersih: res.data.pendapatanBersih || 0 });
    } catch (err) { console.error('Gagal load modal:', err); }
    setLoading(false);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await axios.post(`${API_URL}/modal`, {
        nama_barang: form.nama_barang,
        harga_beli: parseFloat(form.harga_beli.replace(/\./g, '')),
        harga_jual: form.harga_jual ? parseFloat(form.harga_jual.replace(/\./g, '')) : null,
        jumlah: parseInt(form.jumlah || 1),
        tanggal: form.tanggal,
        keterangan: form.keterangan
      });
      alert(res.data.message);
      setForm({ nama_barang: '', harga_beli: '', harga_jual: '', jumlah: '1', tanggal: new Date().toISOString().split('T')[0], keterangan: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err?.response?.data?.error || 'Gagal menyimpan.');
    }
    setSaving(false);
  };

  const handleDelete = async (id, nama) => {
    if (!window.confirm(`Hapus "${nama}" dari catatan modal?`)) return;
    try { await axios.delete(`${API_URL}/modal/${id}`); load(); }
    catch (err) { alert(err?.response?.data?.error || 'Gagal hapus.'); }
  };

  const namaBulan = ['Januari','Februari','Maret','April','Mei','Juni',
    'Juli','Agustus','September','Oktober','November','Desember'];

  return (
    <div className="modal-backdrop">
      <div className="modal-usaha-box">
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>💰 Modal Usaha</h3>
          <button className="modal-close" onClick={onClose} style={{ minWidth: 36, minHeight: 36 }}>
            <X size={22} color="#666" />
          </button>
        </div>

        <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>

          {/* Filter periode */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <select value={bulan} onChange={e => setBulan(e.target.value)} className="admin-select" style={{ flex: 1, minWidth: 120 }}>
              {namaBulan.map((n, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{n}</option>)}
            </select>
            <select value={tahun} onChange={e => setTahun(e.target.value)} className="admin-select" style={{ flex: 1, minWidth: 90 }}>
              {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {/* Ringkasan keuangan */}
          <div className="modal-usaha-summary" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <div className="summary-card summary-modal">
              <div className="summary-icon"><TrendingDown size={20} /></div>
              <div>
                <div className="summary-label">Total Modal</div>
                <div className="summary-value">Rp {fmt(ringkasan.totalModal)}</div>
              </div>
            </div>
            <div className="summary-card summary-omzet">
              <div className="summary-icon"><DollarSign size={20} /></div>
              <div>
                <div className="summary-label">Pendapatan Kotor</div>
                <div className="summary-value">Rp {fmt(ringkasan.omzet)}</div>
              </div>
            </div>
            <div className={`summary-card ${ringkasan.pendapatanBersih >= 0 ? 'summary-laba' : 'summary-rugi'}`}>
              <div className="summary-icon"><TrendingUp size={20} /></div>
              <div>
                <div className="summary-label">Pendapatan Bersih Saat Ini</div>
                <div className="summary-value">
                  {ringkasan.pendapatanBersih < 0 ? '-' : ''}Rp {fmt(Math.abs(ringkasan.pendapatanBersih))}
                </div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>Pendapatan − HPP barang terjual</div>
              </div>
            </div>
            <div className={`summary-card ${ringkasan.labaBersih >= 0 ? 'summary-laba' : 'summary-rugi'}`} style={{ opacity: 0.8 }}>
              <div className="summary-icon"><TrendingUp size={20} /></div>
              <div>
                <div className="summary-label">Laba Bersih (vs Total Modal)</div>
                <div className="summary-value">
                  {ringkasan.labaBersih < 0 ? '-' : ''}Rp {fmt(Math.abs(ringkasan.labaBersih))}
                </div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>Pendapatan − semua modal periode ini</div>
              </div>
            </div>
          </div>

          {/* Tombol toggle form + form tambah modal */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '16px 0 10px' }}>
            <button className="btn-simpan" onClick={() => { setShowForm(!showForm); setError(''); }}>
              {showForm ? 'Batal' : '+ Tambah Modal'}
            </button>
          </div>

          {showForm && (
            <form onSubmit={handleAdd} className="admin-form" style={{ margin: '0 0 16px' }}>
            <div className="admin-form-grid">
              <div className="login-field">
                <label>Nama Barang / Pengeluaran</label>
                <input placeholder="Contoh: Beli Mie Instan 1 dus"
                  value={form.nama_barang}
                  onChange={e => setForm({ ...form, nama_barang: e.target.value })} required />
              </div>
              <div className="login-field">
                <label>Harga Beli (per item)</label>
                <input type="text" inputMode="numeric" placeholder="Contoh: 50.000"
                  value={form.harga_beli}
                  onChange={e => setForm({ ...form, harga_beli: fmtInput(e.target.value) })} required />
              </div>
              <div className="login-field">
                <label>Harga Jual (per item, opsional)</label>
                <input type="text" inputMode="numeric" placeholder="Contoh: 65.000"
                  value={form.harga_jual}
                  onChange={e => setForm({ ...form, harga_jual: fmtInput(e.target.value) })} />
              </div>
              <div className="login-field">
                <label>Jumlah</label>
                <input type="number" min="1" placeholder="1"
                  value={form.jumlah}
                  onChange={e => setForm({ ...form, jumlah: e.target.value })} />
              </div>
              <div className="login-field">
                <label>Tanggal</label>
                <input type="date" value={form.tanggal}
                  onChange={e => setForm({ ...form, tanggal: e.target.value })} required />
              </div>
              <div className="login-field" style={{ gridColumn: '1 / -1' }}>
                <label>Keterangan (opsional)</label>
                <input placeholder="Catatan tambahan..."
                  value={form.keterangan}
                  onChange={e => setForm({ ...form, keterangan: e.target.value })} />
              </div>
            </div>
            {form.harga_beli && form.jumlah && (
              <p style={{ fontSize: 13, color: '#EF4444', fontWeight: 600, marginBottom: 10 }}>
                Total modal: Rp {fmt(parseFloat(form.harga_beli.replace(/\./g, '')) * parseInt(form.jumlah || 0))}
              </p>
            )}
            {error && <div className="login-error">{error}</div>}
            <button type="submit" className="btn-simpan" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </form>
          )}

          {/* Tabel daftar modal */}
          {loading ? (
            <p style={{ textAlign: 'center', color: '#999', padding: 20 }}>Memuat...</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="stock-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Nama Barang</th>
                    <th style={{ textAlign: 'center' }}>Qty</th>
                    <th>Harga Beli</th>
                    <th>Subtotal Modal</th>
                    <th style={{ textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: 20, color: '#999' }}>
                      Belum ada catatan modal bulan ini.
                    </td></tr>
                  ) : data.map(item => (
                    <tr key={item.id}>
                      <td style={{ fontSize: 12, color: '#888', whiteSpace: 'nowrap' }}>
                        {new Date(item.tanggal).toLocaleDateString('id-ID')}
                      </td>
                      <td>
                        <div>{item.nama_barang}</div>
                        {item.keterangan && <div style={{ fontSize: 11, color: '#aaa' }}>{item.keterangan}</div>}
                      </td>
                      <td style={{ textAlign: 'center' }}>{item.jumlah}</td>
                      <td>Rp {fmt(item.harga_beli)}</td>
                      <td style={{ fontWeight: 600, color: '#EF4444' }}>
                        Rp {fmt(parseFloat(item.harga_beli) * item.jumlah)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button className="btn-delete" onClick={() => handleDelete(item.id, item.nama_barang)}
                          style={{ minWidth: 36, minHeight: 36 }}>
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
      </div>
    </div>
  );
}

export default ModalUsaha;
