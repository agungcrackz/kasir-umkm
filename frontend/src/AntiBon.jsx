// ─────────────────────────────────────────────────────────────
// AntiBon.jsx — Panel manajemen hutang pelanggan
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Trash2, UserPlus, CreditCard, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const fmt = (v) => Number(v || 0).toLocaleString('id-ID');

function AntiBon({ onClose }) {
  const [tab, setTab] = useState('hutang'); // 'hutang' | 'pelanggan'
  const [pelanggan, setPelanggan] = useState([]);
  const [hutang, setHutang] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('belum_lunas');

  // Form tambah pelanggan
  const [showFormPel, setShowFormPel] = useState(false);
  const [formPel, setFormPel] = useState({ nama: '', telepon: '' });
  const [savingPel, setSavingPel] = useState(false);
  const [errPel, setErrPel] = useState('');

  // Modal bayar hutang
  const [bayarModal, setBayarModal] = useState(null); // objek hutang
  const [bayarJumlah, setBayarJumlah] = useState('');
  const [bayarCatatan, setBayarCatatan] = useState('');
  const [savingBayar, setSavingBayar] = useState(false);
  const [errBayar, setErrBayar] = useState('');

  // Expand detail hutang
  const [expandedId, setExpandedId] = useState(null);
  const [riwayatBayar, setRiwayatBayar] = useState({});

  useEffect(() => { loadAll(); }, [filterStatus]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [resPel, resHutang] = await Promise.all([
        axios.get(`${API_URL}/bon/pelanggan`),
        axios.get(`${API_URL}/bon/hutang`, { params: { status: filterStatus || undefined } })
      ]);
      setPelanggan(resPel.data);
      setHutang(resHutang.data);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  // Tambah pelanggan baru
  const handleAddPelanggan = async (e) => {
    e.preventDefault();
    setErrPel('');
    setSavingPel(true);
    try {
      await axios.post(`${API_URL}/bon/pelanggan`, formPel);
      setFormPel({ nama: '', telepon: '' });
      setShowFormPel(false);
      loadAll();
    } catch (err) { setErrPel(err?.response?.data?.error || 'Gagal.'); }
    setSavingPel(false);
  };

  // Hapus pelanggan
  const handleDeletePelanggan = async (id, nama) => {
    if (!window.confirm(`Hapus pelanggan "${nama}"? Semua data hutangnya ikut terhapus.`)) return;
    try { await axios.delete(`${API_URL}/bon/pelanggan/${id}`); loadAll(); }
    catch (err) { alert(err?.response?.data?.error || 'Gagal hapus.'); }
  };

  // Bayar hutang
  const handleBayar = async (e) => {
    e.preventDefault();
    setErrBayar('');
    const jumlah = parseFloat(bayarJumlah.replace(/\./g, ''));
    if (!jumlah || jumlah <= 0) return setErrBayar('Masukkan jumlah yang valid.');
    setSavingBayar(true);
    try {
      const res = await axios.post(`${API_URL}/bon/hutang/${bayarModal.id}/bayar`, {
        jumlah, catatan: bayarCatatan
      });
      alert(res.data.message);
      setBayarModal(null);
      setBayarJumlah('');
      setBayarCatatan('');
      loadAll();
    } catch (err) { setErrBayar(err?.response?.data?.error || 'Gagal.'); }
    setSavingBayar(false);
  };

  // Load riwayat pembayaran hutang
  const toggleExpand = async (id) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (!riwayatBayar[id]) {
      try {
        const res = await axios.get(`${API_URL}/bon/hutang/${id}/riwayat`);
        setRiwayatBayar(prev => ({ ...prev, [id]: res.data }));
      } catch (e) { console.error(e); }
    }
  };

  // Format input ribuan
  const fmtInput = (v) => v.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // Total hutang belum lunas
  const totalBelumLunas = hutang
    .filter(h => h.status === 'belum_lunas')
    .reduce((s, h) => s + parseFloat(h.sisa_hutang), 0);

  return (
    <div className="modal-backdrop">
      <div className="antibon-box">
        {/* HEADER */}
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>📋 Anti-Bon (Hutang Pelanggan)</h3>
          <button className="modal-close" onClick={onClose} style={{ minWidth: 36, minHeight: 36 }}>
            <X size={22} color="#666" />
          </button>
        </div>

        {/* TABS */}
        <div className="admin-tabs">
          <button className={`admin-tab-btn${tab === 'hutang' ? ' active' : ''}`} onClick={() => setTab('hutang')}>
            Daftar Hutang
          </button>
          <button className={`admin-tab-btn${tab === 'pelanggan' ? ' active' : ''}`} onClick={() => setTab('pelanggan')}>
            Pelanggan
          </button>
        </div>

        <div style={{ padding: 20, overflowY: 'auto', flex: 1 }}>

          {/* ── TAB HUTANG ─────────────────────────────────── */}
          {tab === 'hutang' && (
            <>
              {/* Ringkasan */}
              <div style={{ background: '#fef3c7', borderRadius: 8, padding: '12px 16px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: '#92400e' }}>Total Hutang Belum Lunas</span>
                <span style={{ fontWeight: 700, fontSize: 18, color: '#b45309' }}>Rp {fmt(totalBelumLunas)}</span>
              </div>

              {/* Filter status */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                {['belum_lunas', 'lunas', ''].map((s, i) => (
                  <button key={i}
                    onClick={() => setFilterStatus(s)}
                    style={{
                      padding: '6px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                      background: filterStatus === s ? '#4F46E5' : '#f3f4f6',
                      color: filterStatus === s ? 'white' : '#555'
                    }}>
                    {s === 'belum_lunas' ? 'Belum Lunas' : s === 'lunas' ? 'Lunas' : 'Semua'}
                  </button>
                ))}
              </div>

              {loading ? <p style={{ textAlign: 'center', color: '#999' }}>Memuat...</p> :
                hutang.length === 0 ? <p style={{ textAlign: 'center', color: '#999', padding: 20 }}>Tidak ada data hutang.</p> :
                hutang.map(h => (
                  <div key={h.id} style={{
                    border: '1px solid #eee', borderRadius: 8, marginBottom: 10, overflow: 'hidden',
                    opacity: h.status === 'lunas' ? 0.65 : 1
                  }}>
                    {/* Baris utama hutang */}
                    <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{h.nama_pelanggan}</div>
                        <div style={{ fontSize: 11, color: '#888' }}>{h.invoice_number} · {new Date(h.tgl_transaksi).toLocaleDateString('id-ID')}</div>
                        {h.telepon && <div style={{ fontSize: 11, color: '#888' }}>📱 {h.telepon}</div>}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 12, color: '#888' }}>Total: Rp {fmt(h.total_hutang)}</div>
                        <div style={{ fontWeight: 700, color: h.status === 'lunas' ? '#059669' : '#EF4444', fontSize: 15 }}>
                          {h.status === 'lunas' ? '✅ Lunas' : `Sisa: Rp ${fmt(h.sisa_hutang)}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {h.status === 'belum_lunas' && (
                          <button className="btn-beli" style={{ fontSize: 12, padding: '6px 10px', minHeight: 36 }}
                            onClick={() => { setBayarModal(h); setBayarJumlah(String(h.sisa_hutang)); setErrBayar(''); }}>
                            <CreditCard size={13} /> Bayar
                          </button>
                        )}
                        <button onClick={() => toggleExpand(h.id)} style={{ background: '#f3f4f6', border: 'none', borderRadius: 5, padding: '6px 8px', cursor: 'pointer', minHeight: 36 }}>
                          {expandedId === h.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    </div>
                    {/* Riwayat pembayaran */}
                    {expandedId === h.id && (
                      <div style={{ background: '#f9fafb', padding: '10px 14px', borderTop: '1px solid #eee', fontSize: 12 }}>
                        <strong>Riwayat Pembayaran:</strong>
                        {(riwayatBayar[h.id] || []).length === 0
                          ? <p style={{ color: '#aaa', marginTop: 4 }}>Belum ada pembayaran.</p>
                          : (riwayatBayar[h.id] || []).map(r => (
                            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                              <span>{new Date(r.created_at).toLocaleDateString('id-ID')} {r.catatan ? `· ${r.catatan}` : ''}</span>
                              <span style={{ color: '#059669', fontWeight: 600 }}>+Rp {fmt(r.jumlah)}</span>
                            </div>
                          ))
                        }
                      </div>
                    )}
                  </div>
                ))
              }
            </>
          )}

          {/* ── TAB PELANGGAN ──────────────────────────────── */}
          {tab === 'pelanggan' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                <button className="btn-simpan" onClick={() => { setShowFormPel(!showFormPel); setErrPel(''); }}>
                  <UserPlus size={14} style={{ marginRight: 6 }} />
                  {showFormPel ? 'Batal' : 'Tambah Pelanggan'}
                </button>
              </div>
              {showFormPel && (
                <form onSubmit={handleAddPelanggan} className="admin-form" style={{ marginBottom: 14 }}>
                  <div className="admin-form-grid">
                    <div className="login-field">
                      <label>Nama Pelanggan</label>
                      <input placeholder="Nama lengkap..." value={formPel.nama}
                        onChange={e => setFormPel({ ...formPel, nama: e.target.value })} required />
                    </div>
                    <div className="login-field">
                      <label>No. Telepon (opsional)</label>
                      <input placeholder="08xx..." value={formPel.telepon}
                        onChange={e => setFormPel({ ...formPel, telepon: e.target.value })} />
                    </div>
                  </div>
                  {errPel && <div className="login-error">{errPel}</div>}
                  <button type="submit" className="btn-simpan" disabled={savingPel}>
                    {savingPel ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </form>
              )}
              <div style={{ overflowX: 'auto' }}>
                <table className="stock-table">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Telepon</th>
                      <th style={{ textAlign: 'center' }}>Hutang Aktif</th>
                      <th>Total Sisa</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pelanggan.length === 0
                      ? <tr><td colSpan="5" style={{ textAlign: 'center', padding: 20, color: '#999' }}>Belum ada pelanggan.</td></tr>
                      : pelanggan.map(p => (
                        <tr key={p.id}>
                          <td><strong>{p.nama}</strong></td>
                          <td style={{ fontSize: 12, color: '#888' }}>{p.telepon || '-'}</td>
                          <td style={{ textAlign: 'center' }}>
                            {p.jumlah_hutang > 0
                              ? <span className="role-badge badge-inactive">{p.jumlah_hutang} bon</span>
                              : <span className="role-badge badge-active">Bersih</span>}
                          </td>
                          <td style={{ fontWeight: 600, color: p.total_hutang > 0 ? '#EF4444' : '#059669' }}>
                            {p.total_hutang > 0 ? `Rp ${fmt(p.total_hutang)}` : '-'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button className="btn-delete" onClick={() => handleDeletePelanggan(p.id, p.nama)}
                              style={{ minWidth: 36, minHeight: 36 }}>
                              <Trash2 size={15} color="#EF4444" />
                            </button>
                          </td>
                        </tr>
                      ))
                    }
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* MODAL BAYAR HUTANG */}
      {bayarModal && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }}>
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>💳 Bayar Hutang</h3>
              <button className="modal-close" onClick={() => setBayarModal(null)} style={{ minWidth: 36, minHeight: 36 }}>
                <X size={20} color="#666" />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 4, fontSize: 13 }}>
                <strong>{bayarModal.nama_pelanggan}</strong> · {bayarModal.invoice_number}
              </p>
              <p style={{ marginBottom: 14, fontSize: 13, color: '#EF4444', fontWeight: 700 }}>
                Sisa hutang: Rp {fmt(bayarModal.sisa_hutang)}
              </p>
              <form onSubmit={handleBayar}>
                <div className="login-field">
                  <label>Jumlah Bayar</label>
                  <input type="text" inputMode="numeric" className="modal-input"
                    placeholder="Masukkan jumlah..."
                    value={bayarJumlah}
                    onChange={e => setBayarJumlah(fmtInput(e.target.value))} required />
                </div>
                <div className="login-field">
                  <label>Catatan (opsional)</label>
                  <input className="modal-input" placeholder="Contoh: DP pertama..."
                    value={bayarCatatan} onChange={e => setBayarCatatan(e.target.value)} />
                </div>
                {errBayar && <div className="login-error">{errBayar}</div>}
                <div className="modal-actions">
                  <button type="submit" className="btn-stock-set" disabled={savingBayar}>
                    {savingBayar ? 'Memproses...' : <><CheckCircle size={14} /> Konfirmasi Bayar</>}
                  </button>
                  <button type="button" className="btn-stock-add" style={{ background: '#6B7280' }}
                    onClick={() => setBayarModal(null)}>Batal</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AntiBon;
