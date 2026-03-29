// ─────────────────────────────────────────────────────────────
// App.jsx — Halaman utama kasir (produk, keranjang, dashboard)
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import axios from 'axios';
import { ShoppingCart, Package, PlusCircle, Trash2, BarChart3, Printer, X, RefreshCw, Settings, History, Menu } from 'lucide-react';
import AdminPanel from './AdminPanel.jsx';
import ModalUsaha from './ModalUsaha.jsx';
import AntiBon from './AntiBon.jsx';

// URL backend — bisa diubah di file frontend/.env (VITE_API_URL)
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// ── Helper: cetak struk — bangun HTML bersih dari data, bukan dari DOM ──
const printStruk = (data, tenantName = '', tenantSlogan = '') => {
  if (!data) return;

  const itemRows = data.items.map(item => `
    <tr>
      <td class="td-nama">${item.name}</td>
      <td class="td-qty">${item.qty}</td>
      <td class="td-harga">Rp ${(parseFloat(item.price) * item.qty).toLocaleString('id-ID')}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Struk</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 11px;
      line-height: 1.6;
      color: #000;
      background: #fff;
      display: flex;
      justify-content: center;
    }
    /* Wrapper struk — lebar 80mm, center di halaman */
    .struk {
      width: 80mm;
      max-width: 80mm;
    }
    .header { text-align: center; margin-bottom: 4px; }
    .header h2 { font-size: 14px; font-weight: bold; }
    .header p  { font-size: 10px; }
    .invoice { text-align: center; margin: 4px 0; font-size: 10px; }
    table { width: 100%; border-collapse: collapse; margin: 4px 0; }
    th { font-size: 10px; border-bottom: 1px solid #000; padding: 2px 0; }
    .th-nama  { text-align: left; }
    .th-qty   { text-align: center; width: 18%; }
    .th-harga { text-align: right;  width: 32%; }
    .td-nama  { text-align: left;   padding: 1px 0; }
    .td-qty   { text-align: center; }
    .td-harga { text-align: right;  }
    .summary { margin-top: 4px; }
    .summary-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      padding: 1px 0;
    }
    .summary-row.total {
      font-weight: bold;
      font-size: 12px;
      border-top: 1px solid #000;
      margin-top: 3px;
      padding-top: 3px;
    }
    .summary-row.kembalian { font-weight: bold; }
    hr { border: none; border-top: 1px dashed #000; margin: 5px 0; }
    .footer { text-align: center; font-size: 10px; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="struk">
    <div class="header">
      <h2>🏪 ${tenantName || 'KASIR UMKM'}</h2>
      ${tenantSlogan ? `<p>${tenantSlogan}</p>` : ''}
    </div>
    <hr/>
    <div class="invoice">
      <div><strong>No. Invoice:</strong> ${data.invoice_number}</div>
      <div>${new Date(data.created_at).toLocaleString('id-ID')}</div>
    </div>
    <hr/>
    <table>
      <thead>
        <tr>
          <th class="th-nama">Barang</th>
          <th class="th-qty">Qty</th>
          <th class="th-harga">Harga</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <hr/>
    <div class="summary">
      <div class="summary-row total">
        <span>Total</span>
        <span>Rp ${Number(data.total_amount).toLocaleString('id-ID')}</span>
      </div>
      <div class="summary-row">
        <span>Pembayaran</span>
        <span>Rp ${Number(data.pay_amount).toLocaleString('id-ID')}</span>
      </div>
      <div class="summary-row kembalian">
        <span>Kembalian</span>
        <span>Rp ${Number(data.change_amount).toLocaleString('id-ID')}</span>
      </div>
    </div>
    <hr/>
    <div class="footer">Terima kasih telah berbelanja!</div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=500,height=700');
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); win.close(); }, 400);
};

// ── Helper: format angka jadi ribuan (10000 → "10.000") ──────
const formatRibuan = (val) => {
  const num = val.toString().replace(/\D/g, '');
  return num.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

// ── Helper: hapus titik ribuan ("10.000" → "10000") ──────────
const parseRibuan = (val) => val.toString().replace(/\./g, '');

// ── Axios interceptor: otomatis sisipkan token di setiap request
// Header ngrok-skip-browser-warning diperlukan agar ngrok free tidak blokir request
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('pos_token');
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  config.headers['ngrok-skip-browser-warning'] = 'true';
  return config;
});

// ── Axios interceptor: auto logout jika token expired/invalid
axios.interceptors.response.use(
  res => res,
  err => {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      localStorage.removeItem('pos_token');
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

function App({ onLogout, user, tenant }) {
  // ── State produk & form tambah produk ──────────────────────
  const [products, setProducts] = useState([]);
  const [formInput, setFormInput] = useState({ name: '', sell_price: '', stock: '', harga_beli: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // ── State keranjang belanja ─────────────────────────────────
  const [cart, setCart] = useState([]);
  const [payAmount, setPayAmount] = useState('');
  const [showCart, setShowCart] = useState(false); // drawer mobile

  // ── State dashboard omzet ──────────────────────────────────
  const [laporan, setLaporan] = useState({ omzet: 0, total_transaksi: 0 });
  const [laporanMinggu, setLaporanMinggu] = useState({ omzet: 0, total_transaksi: 0 });
  const [laporanBulan, setLaporanBulan] = useState({ omzet: 0, total_transaksi: 0 });

  // ── State modal struk & riwayat ────────────────────────────
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [riwayat, setRiwayat] = useState([]);
  const [riwayatPage, setRiwayatPage] = useState(1);
  const [riwayatTotal, setRiwayatTotal] = useState(0);
  const [riwayatTotalPages, setRiwayatTotalPages] = useState(1);
  const [riwayatTanggal, setRiwayatTanggal] = useState('');
  const [riwayatLoading, setRiwayatLoading] = useState(false);
  const [detailStruk, setDetailStruk] = useState(null);

  // ── State modal update stok ────────────────────────────────
  const [stockModal, setStockModal] = useState(null); // objek produk yang sedang diedit
  const [stockInput, setStockInput] = useState('');
  const [stockHargaBeli, setStockHargaBeli] = useState(''); // harga beli untuk dicatat ke modal usaha

  // ── State panel admin ──────────────────────────────────────
  const [showAdmin, setShowAdmin] = useState(false);
  const [showModalUsaha, setShowModalUsaha] = useState(false);
  const [showAntiBon, setShowAntiBon] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false); // hamburger menu mobile
  // Modal input jumlah beli sebelum masuk keranjang
  const [beliModal, setBeliModal] = useState(null); // objek produk yang dipilih
  const [beliQty, setBeliQty] = useState('1');
  const [beliUnit, setBeliUnit] = useState(null); // satuan terpilih {id, nama_satuan, isi, harga}

  // State untuk fitur Anti-Bon (hutang)
  const [metodeBayar, setMetodeBayar] = useState('tunai'); // 'tunai' | 'piutang'
  const [pelangganList, setPelangganList] = useState([]);
  const [selectedPelanggan, setSelectedPelanggan] = useState('');
  const [hutangPelanggan, setHutangPelanggan] = useState(null); // info hutang aktif pelanggan terpilih

  // ── Load data saat pertama kali buka ──────────────────────
  useEffect(() => {
    loadData();
    loadDashboard();
    loadRiwayat(1, '');
    loadPelanggan();
  }, []);

  // Load daftar pelanggan untuk dropdown piutang
  const loadPelanggan = async () => {
    try {
      const res = await axios.get(`${API_URL}/bon/pelanggan`);
      setPelangganList(res.data);
    } catch (e) { /* tidak kritis */ }
  };

  // Cek hutang aktif saat pelanggan dipilih
  const cekHutangPelanggan = async (pelId) => {
    if (!pelId) { setHutangPelanggan(null); return; }
    try {
      const res = await axios.get(`${API_URL}/bon/hutang`, {
        params: { pelanggan_id: pelId, status: 'belum_lunas' }
      });
      const total = res.data.reduce((s, h) => s + parseFloat(h.sisa_hutang), 0);
      setHutangPelanggan(total > 0 ? { total, items: res.data } : null);
    } catch (e) { setHutangPelanggan(null); }
  };

  // Ambil semua produk milik toko ini
  const loadData = async () => {
    try {
      const res = await axios.get(`${API_URL}/products/`);
      setProducts(res.data);
    } catch (err) { console.error("Gagal ambil produk:", err); }
  };

  // Ambil data omzet harian, mingguan, bulanan
  const loadDashboard = async () => {
    try {
      const [resL, resLMinggu, resLBulan] = await Promise.all([
        axios.get(`${API_URL}/transaksi/laporan`),
        axios.get(`${API_URL}/transaksi/laporan-minggu`),
        axios.get(`${API_URL}/transaksi/laporan-bulan`),
      ]);
      setLaporan(resL.data);
      setLaporanMinggu(resLMinggu.data);
      setLaporanBulan(resLBulan.data);
    } catch (error) { console.error("Gagal ambil dashboard:", error); }
  };

  // Ambil riwayat transaksi dengan pagination & filter tanggal
  const loadRiwayat = async (page = 1, tanggal = riwayatTanggal) => {
    setRiwayatLoading(true);
    try {
      const params = { page, limit: 10 };
      if (tanggal) params.tanggal = tanggal;
      const res = await axios.get(`${API_URL}/transaksi/riwayat`, { params });
      setRiwayat(res.data.data);
      setRiwayatTotal(res.data.total);
      setRiwayatTotalPages(res.data.totalPages);
      setRiwayatPage(page);
    } catch (err) { console.error('Gagal load riwayat:', err); }
    setRiwayatLoading(false);
  };

  // Ambil detail struk berdasarkan nomor invoice
  const loadDetailStruk = async (invoice_number) => {
    try {
      const res = await axios.get(`${API_URL}/transaksi/struk/${invoice_number}`);
      setDetailStruk(res.data);
    } catch { alert('Gagal ambil detail struk.'); }
  };

  // Tambah produk baru (hanya admin)
  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!formInput.name || !formInput.sell_price) return alert("Isi data dulu Bos!");
    try {
      await axios.post(`${API_URL}/products/tambah`, {
        ...formInput,
        sell_price: parseInt(parseRibuan(formInput.sell_price)),
        harga_beli: formInput.harga_beli ? parseFloat(parseRibuan(formInput.harga_beli)) : null,
        stock: parseInt(formInput.stock || 0)
      });
      setFormInput({ name: '', sell_price: '', stock: '', harga_beli: '' });
      loadData();
      alert("Produk Berhasil Ditambah!");
    } catch { alert("Gagal Tambah Produk"); }
  };

  // Tambah produk ke keranjang, cek stok
  const addToCart = (p) => {
    if (p.stock <= 0) return alert("Stok Habis!");
    const exist = cart.find(item => item.id === p.id);
    if (exist) {
      if (exist.qty >= p.stock) return alert("Stok tidak mencukupi!");
      setCart(cart.map(item => item.id === p.id ? { ...exist, qty: exist.qty + 1 } : item));
    } else {
      setCart([...cart, { ...p, qty: 1 }]);
    }
  };

  // Konfirmasi beli dari modal input qty
  const konfirmasiBeli = () => {
    const qty = parseInt(beliQty);
    if (!qty || qty < 1) return alert("Jumlah minimal 1.");

    // Hitung berapa unit eceran yang dibutuhkan
    const isi = beliUnit?.isi || 1;
    const totalEceran = qty * isi;
    if (totalEceran > beliModal.stock) return alert(`Stok hanya ${beliModal.stock} (butuh ${totalEceran}).`);

    // Harga pakai satuan terpilih, atau harga default produk
    const hargaSatuan = beliUnit ? parseFloat(beliUnit.harga) : beliModal.sell_price;
    const namaSatuan = beliUnit ? beliUnit.nama_satuan : 'Pcs';
    const cartKey = `${beliModal.id}_${beliUnit?.id || 'default'}`;

    const exist = cart.find(item => item.cartKey === cartKey);
    if (exist) {
      const totalQtyBaru = exist.qty + qty;
      if (totalQtyBaru * isi > beliModal.stock) return alert(`Total melebihi stok.`);
      setCart(cart.map(item => item.cartKey === cartKey ? { ...exist, qty: totalQtyBaru } : item));
    } else {
      setCart([...cart, {
        ...beliModal,
        cartKey,           // key unik per produk+satuan
        qty,
        sell_price: hargaSatuan,
        nama_satuan: namaSatuan,
        isi_satuan: isi,   // untuk hitung pengurangan stok
      }]);
    }
    setBeliModal(null);
    setBeliQty('1');
    setBeliUnit(null);
  };

  // Proses checkout — kirim ke backend, tampilkan struk
  const handleCheckout = async () => {
    const total = cart.reduce((acc, item) => acc + (item.sell_price * item.qty), 0);
    if (cart.length === 0) return alert("Keranjang kosong!");
    if (metodeBayar === 'piutang' && !selectedPelanggan) return alert("Pilih pelanggan untuk transaksi piutang!");
    if (metodeBayar === 'tunai' && (!payAmount || parseInt(parseRibuan(payAmount)) < total)) return alert("Uang Kurang Bos!");
    try {
      const response = await axios.post(`${API_URL}/transaksi/checkout`, {
        items: cart.map(item => ({
          id: item.id,
          name: item.name,
          sell_price: item.sell_price,
          qty: item.qty,
          isi_satuan: item.isi_satuan || 1,  // untuk hitung pengurangan stok
          nama_satuan: item.nama_satuan || 'Pcs'
        })),
        pay_amount: parseFloat(parseRibuan(payAmount)),
        metode_bayar: metodeBayar,
        pelanggan_id: metodeBayar === 'piutang' ? parseInt(selectedPelanggan) : undefined
      });
      const strukRes = await axios.get(`${API_URL}/transaksi/struk/${response.data.invoice_number}`);
      setReceiptData(strukRes.data);
      setShowReceipt(true);
      setShowCart(false);
      setCart([]);
      setPayAmount('');
      setMetodeBayar('tunai');
      setSelectedPelanggan('');
      setHutangPelanggan(null);
      loadData();
      loadDashboard();
      loadRiwayat(1, riwayatTanggal);
    } catch (err) {
      alert(`Transaksi Gagal: ${err?.response?.data?.error || err.message}`);
    }
  };

  // Hapus produk (hanya admin)
  const deleteProduct = async (id) => {
    if (!window.confirm("Yakin hapus produk ini?")) return;
    try {
      await axios.delete(`${API_URL}/products/${id}`);
      loadData();
      loadDashboard();
    } catch { alert("Gagal Hapus!"); }
  };

  // Update stok produk (tambah atau set langsung)
  // Jika harga beli diisi, otomatis catat ke modal usaha
  const handleUpdateStock = async (tipe) => {
    if (!stockInput || isNaN(stockInput) || parseInt(stockInput) < 0)
      return alert("Masukkan jumlah yang valid!");
    try {
      await axios.put(`${API_URL}/products/${stockModal.id}/stock`, {
        jumlah: parseInt(stockInput),
        tipe,
        harga_beli: stockHargaBeli ? parseFloat(parseRibuan(stockHargaBeli)) : null,
        tanggal: new Date().toISOString().split('T')[0]
      });
      setStockModal(null);
      setStockInput('');
      setStockHargaBeli('');
      loadData();
    } catch (error) {
      alert("Gagal update stok: " + (error?.response?.data?.error || error.message));
    }
  };

  // ── State modal kelola satuan produk ──────────────────────
  const [satuanModal, setSatuanModal] = useState(null); // produk yang sedang dikelola satuannya
  const [satuanForm, setSatuanForm] = useState({ nama_satuan: '', isi: '1', harga: '', is_default: false });
  const [satuanSaving, setSatuanSaving] = useState(false);
  const [satuanErr, setSatuanErr] = useState('');

  const loadSatuan = async (productId) => {
    const res = await axios.get(`${API_URL}/products/${productId}/units`);
    // Update units di produk yang bersangkutan
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, units: res.data } : p));
    setSatuanModal(prev => prev ? { ...prev, units: res.data } : null);
  };

  const handleAddSatuan = async (e) => {
    e.preventDefault();
    setSatuanErr('');
    setSatuanSaving(true);
    try {
      await axios.post(`${API_URL}/products/${satuanModal.id}/units`, {
        ...satuanForm,
        harga: parseFloat(satuanForm.harga.replace(/\./g, '')),
        isi: parseInt(satuanForm.isi) || 1
      });
      setSatuanForm({ nama_satuan: '', isi: '1', harga: '', is_default: false });
      loadSatuan(satuanModal.id);
    } catch (err) { setSatuanErr(err?.response?.data?.error || 'Gagal.'); }
    setSatuanSaving(false);
  };

  const handleDeleteSatuan = async (productId, unitId) => {
    try {
      await axios.delete(`${API_URL}/products/${productId}/units/${unitId}`);
      loadSatuan(productId);
    } catch (err) { alert('Gagal hapus satuan.'); }
  };
  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // ── JSX keranjang (dipakai di desktop & mobile drawer) ─────
  // Dibuat sebagai variabel JSX bukan komponen agar input tidak
  // di-remount setiap render (mencegah bug ketik 1-1)
  const cartJSX = (
    <>
      {/* Daftar item di keranjang */}
      <div className="cart-items">
        {cart.length === 0 && <p className="cart-empty">Keranjang kosong</p>}
        {cart.map(item => (
          <div key={item.cartKey || item.id} className="cart-item">
            <span>{item.name} {item.nama_satuan && item.nama_satuan !== 'Pcs' ? `(${item.nama_satuan})` : ''} x{item.qty}</span>
            <div className="cart-item-right">
              <span>Rp {(item.sell_price * item.qty).toLocaleString()}</span>
              {/* Tombol hapus satu item */}
              <button
                className="btn-delete"
                onClick={() => setCart(cart.filter(c => (c.cartKey || c.id) !== (item.cartKey || item.id)))}
                title="Hapus item"
                style={{ minWidth: 36, minHeight: 36 }}
              >
                <X size={15} color="#EF4444" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <hr style={{ border: '0.5px solid #eee' }} />

      {/* Total belanja */}
      <div className="cart-total">
        <span>Total:</span>
        <span className="cart-total-amount">
          Rp {cart.reduce((a, b) => a + (b.sell_price * b.qty), 0).toLocaleString()}
        </span>
      </div>

      {/* Pilihan metode bayar */}
      <div style={{ display: 'flex', gap: 8, margin: '10px 0 8px' }}>
        <button
          onClick={() => setMetodeBayar('tunai')}
          style={{
            flex: 1, padding: '8px', borderRadius: 6, border: '2px solid',
            borderColor: metodeBayar === 'tunai' ? '#059669' : '#ddd',
            background: metodeBayar === 'tunai' ? '#d1fae5' : 'white',
            color: metodeBayar === 'tunai' ? '#065f46' : '#555',
            fontWeight: 700, cursor: 'pointer', fontSize: 13
          }}>
          💵 Tunai
        </button>
        <button
          onClick={() => {
            setMetodeBayar('piutang');
            // Reload pelanggan saat pilih piutang agar selalu fresh
            loadPelanggan();
          }}
          style={{
            flex: 1, padding: '8px', borderRadius: 6, border: '2px solid',
            borderColor: metodeBayar === 'piutang' ? '#8B5CF6' : '#ddd',
            background: metodeBayar === 'piutang' ? '#ede9fe' : 'white',
            color: metodeBayar === 'piutang' ? '#5b21b6' : '#555',
            fontWeight: 700, cursor: 'pointer', fontSize: 13
          }}>
          📋 Piutang
        </button>
      </div>

      {/* Dropdown pelanggan — hanya muncul jika piutang */}
      {metodeBayar === 'piutang' && (
        <div style={{ marginBottom: 10 }}>
          <label className="cart-label">Pilih Pelanggan:</label>
          <select
            value={selectedPelanggan}
            onChange={e => {
              setSelectedPelanggan(e.target.value);
              cekHutangPelanggan(e.target.value);
            }}
            className="admin-select"
            style={{ width: '100%', marginBottom: 6 }}
          >
            <option value="">-- Pilih pelanggan --</option>
            {pelangganList.map(p => (
              <option key={p.id} value={p.id}>{p.nama}</option>
            ))}
          </select>
          {/* Notifikasi hutang aktif */}
          {hutangPelanggan && (
            <div style={{
              background: '#fef3c7', border: '1px solid #fcd34d',
              borderRadius: 6, padding: '8px 12px', fontSize: 12, color: '#92400e', fontWeight: 600
            }}>
              ⚠️ Pelanggan ini punya hutang aktif: Rp {Number(hutangPelanggan.total).toLocaleString('id-ID')}
            </div>
          )}
        </div>
      )}

      {/* Input uang bayar — hanya untuk tunai */}
      {metodeBayar === 'tunai' && (
        <>
          <label className="cart-label">Uang Bayar:</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="0"
            value={payAmount}
            onChange={e => setPayAmount(formatRibuan(e.target.value))}
            className="cart-pay-input"
          />
        </>
      )}

      {/* Tombol konfirmasi bayar */}
      <button onClick={handleCheckout} className="btn-checkout">
        KONFIRMASI BAYAR
      </button>

      {/* Tombol batalkan transaksi — hanya muncul jika ada item */}
      {cart.length > 0 && (
        <button
          className="btn-cancel"
          onClick={() => {
            if (window.confirm("Batalkan semua item?")) {
              setCart([]);
              setPayAmount('');
              setShowCart(false);
            }
          }}
        >
          BATALKAN TRANSAKSI
        </button>
      )}
    </>
  );

  return (
    <div className="app-wrapper">

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div className="app-header">
        <h1 className="app-title">🏪 {tenant?.name || 'KASIR UMKM'}</h1>
        <div className="app-header-actions">
          {user?.name && <span className="user-greeting">👋 {user.name}</span>}
          {/* Tombol modal usaha — hanya admin, desktop */}
          {user?.role === 'admin' && (
            <button onClick={() => setShowModalUsaha(true)} className="btn-admin hide-on-mobile" style={{ background: '#F59E0B' }}>
              💰 Modal Usaha
            </button>
          )}
          {user?.role === 'admin' && (
            <button onClick={() => setShowAntiBon(true)} className="btn-admin hide-on-mobile" style={{ background: '#8B5CF6' }}>
              📋 Anti-Bon
            </button>
          )}
          {/* Tombol admin/pengaturan — desktop */}
          <button onClick={() => setShowAdmin(true)} className="btn-admin hide-on-mobile">
            <Settings size={16} />
            {user?.role === 'admin' ? 'Admin' : 'Pengaturan'}
          </button>
          <button onClick={onLogout} className="btn-logout hide-on-mobile">Keluar</button>

          {/* Hamburger menu — mobile only */}
          <button
            className="btn-hamburger"
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            aria-label="Menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </div>

      {/* ── DROPDOWN MOBILE MENU ────────────────────────────── */}
      {showMobileMenu && (
        <>
          <div className="mobile-menu-overlay" onClick={() => setShowMobileMenu(false)} />
          <div className="mobile-menu-dropdown">
            {user?.name && (
              <div className="mobile-menu-user">👋 {user.name}</div>
            )}
            {user?.role === 'admin' && (
              <button className="mobile-menu-item" onClick={() => { setShowModalUsaha(true); setShowMobileMenu(false); }}>
                💰 Modal Usaha
              </button>
            )}
            {user?.role === 'admin' && (
              <button className="mobile-menu-item" onClick={() => { setShowAntiBon(true); setShowMobileMenu(false); }}>
                📋 Anti-Bon
              </button>
            )}
            <button className="mobile-menu-item" onClick={() => { setShowAdmin(true); setShowMobileMenu(false); }}>
              <Settings size={15} style={{ marginRight: 6 }} />
              {user?.role === 'admin' ? 'Admin' : 'Pengaturan'}
            </button>
            <button className="mobile-menu-item mobile-menu-logout" onClick={onLogout}>
              Keluar
            </button>
          </div>
        </>
      )}

      {/* ── PANEL ADMIN (modal) ─────────────────────────────── */}
      {showAdmin && (
        <AdminPanel onClose={() => setShowAdmin(false)} user={user} />
      )}

      {/* ── MODAL USAHA (modal) ─────────────────────────────── */}
      {showModalUsaha && (
        <ModalUsaha onClose={() => { setShowModalUsaha(false); loadData(); }} />
      )}

      {/* ── ANTI-BON ────────────────────────────────────────── */}
      {showAntiBon && (
        <AntiBon onClose={() => setShowAntiBon(false)} />
      )}

      {/* ── MODAL INPUT JUMLAH BELI ─────────────────────────── */}
      {beliModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>🛒 {beliModal.name}</h3>
              <button className="modal-close" onClick={() => { setBeliModal(null); setBeliQty('1'); setBeliUnit(null); }}
                style={{ minWidth: 36, minHeight: 36 }}>
                <X size={22} color="#666" />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 12px 0', color: '#555', fontSize: '14px' }}>
                Stok tersedia: <strong>{beliModal.stock}</strong>
              </p>

              {/* Pilihan satuan — tampil jika produk punya satuan */}
              {beliModal.units && beliModal.units.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <label className="cart-label">Pilih Satuan:</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {/* Opsi eceran default (harga produk) */}
                    <button
                      onClick={() => setBeliUnit(null)}
                      style={{
                        padding: '7px 14px', borderRadius: 6, border: '2px solid',
                        borderColor: !beliUnit ? '#10B981' : '#ddd',
                        background: !beliUnit ? '#d1fae5' : 'white',
                        color: !beliUnit ? '#065f46' : '#555',
                        fontWeight: 600, cursor: 'pointer', fontSize: 13
                      }}>
                      Eceran · Rp {beliModal.sell_price.toLocaleString()}
                    </button>
                    {/* Satuan tambahan */}
                    {beliModal.units.map(u => (
                      <button key={u.id}
                        onClick={() => setBeliUnit(u)}
                        style={{
                          padding: '7px 14px', borderRadius: 6, border: '2px solid',
                          borderColor: beliUnit?.id === u.id ? '#10B981' : '#ddd',
                          background: beliUnit?.id === u.id ? '#d1fae5' : 'white',
                          color: beliUnit?.id === u.id ? '#065f46' : '#555',
                          fontWeight: 600, cursor: 'pointer', fontSize: 13
                        }}>
                        {u.nama_satuan} (isi {u.isi}) · Rp {Number(u.harga).toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Harga aktif */}
              <p style={{ margin: '0 0 12px 0', fontSize: 14, color: '#555' }}>
                Harga: <strong>Rp {(beliUnit ? Number(beliUnit.harga) : beliModal.sell_price).toLocaleString()}</strong>
                {beliUnit && <span style={{ color: '#888', fontSize: 12 }}> / {beliUnit.nama_satuan}</span>}
              </p>

              {/* Tombol +/- dan input qty */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <button
                  onClick={() => setBeliQty(q => String(Math.max(1, parseInt(q || 1) - 1)))}
                  style={{ width: 40, height: 40, borderRadius: 6, border: '1px solid #ddd', fontSize: 20, cursor: 'pointer', background: '#f3f4f6', fontWeight: 700 }}>
                  −
                </button>
                <input
                  type="number" min="1"
                  value={beliQty}
                  onChange={e => setBeliQty(e.target.value)}
                  onFocus={e => e.target.select()}
                  className="modal-input"
                  style={{ textAlign: 'center', fontSize: 18, fontWeight: 700, margin: 0, flex: 1 }}
                />
                <button
                  onClick={() => setBeliQty(q => String(parseInt(q || 1) + 1))}
                  style={{ width: 40, height: 40, borderRadius: 6, border: '1px solid #ddd', fontSize: 20, cursor: 'pointer', background: '#f3f4f6', fontWeight: 700 }}>
                  +
                </button>
              </div>

              {/* Subtotal */}
              <div style={{ textAlign: 'center', fontSize: 15, fontWeight: 700, color: '#059669', marginBottom: 16 }}>
                Subtotal: Rp {((parseInt(beliQty) || 0) * (beliUnit ? Number(beliUnit.harga) : beliModal.sell_price)).toLocaleString()}
              </div>

              <div className="modal-actions">
                <button onClick={konfirmasiBeli} className="btn-stock-set" style={{ background: '#10B981' }}>
                  + Masuk Keranjang
                </button>
                <button onClick={() => { setBeliModal(null); setBeliQty('1'); setBeliUnit(null); }}
                  className="btn-stock-add" style={{ background: '#6B7280' }}>
                  Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KELOLA SATUAN PRODUK ──────────────────────── */}
      {satuanModal && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>📦 Satuan: {satuanModal.name}</h3>
              <button className="modal-close" onClick={() => setSatuanModal(null)} style={{ minWidth: 36, minHeight: 36 }}>
                <X size={22} color="#666" />
              </button>
            </div>
            <div className="modal-body">
              {/* Daftar satuan yang sudah ada */}
              {satuanModal.units?.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  {satuanModal.units.map(u => (
                    <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f0f0f0' }}>
                      <span style={{ fontSize: 13 }}>
                        <strong>{u.nama_satuan}</strong> (isi {u.isi}) · Rp {Number(u.harga).toLocaleString()}
                        {u.is_default ? <span style={{ marginLeft: 6, fontSize: 10, background: '#d1fae5', color: '#065f46', padding: '1px 6px', borderRadius: 10 }}>default</span> : ''}
                      </span>
                      <button className="btn-delete" onClick={() => handleDeleteSatuan(satuanModal.id, u.id)} style={{ minWidth: 32, minHeight: 32 }}>
                        <Trash2 size={14} color="#EF4444" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {/* Form tambah satuan baru */}
              <form onSubmit={handleAddSatuan}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                  <div className="login-field">
                    <label>Nama Satuan</label>
                    <input placeholder="Pcs / Dus / Lusin / Kg" className="modal-input"
                      value={satuanForm.nama_satuan}
                      onChange={e => setSatuanForm({ ...satuanForm, nama_satuan: e.target.value })} required />
                  </div>
                  <div className="login-field">
                    <label>Isi (berapa eceran)</label>
                    <input type="number" min="1" placeholder="1" className="modal-input"
                      value={satuanForm.isi}
                      onChange={e => setSatuanForm({ ...satuanForm, isi: e.target.value })} />
                  </div>
                  <div className="login-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Harga Jual Satuan Ini</label>
                    <input type="text" inputMode="numeric" placeholder="Contoh: 55.000" className="modal-input"
                      value={satuanForm.harga}
                      onChange={e => setSatuanForm({ ...satuanForm, harga: formatRibuan(e.target.value) })} required />
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={satuanForm.is_default}
                    onChange={e => setSatuanForm({ ...satuanForm, is_default: e.target.checked })} />
                  Jadikan satuan default
                </label>
                {satuanErr && <div className="login-error">{satuanErr}</div>}
                <div className="modal-actions">
                  <button type="submit" className="btn-stock-set" disabled={satuanSaving}>
                    {satuanSaving ? 'Menyimpan...' : '+ Tambah Satuan'}
                  </button>
                  <button type="button" className="btn-stock-add" style={{ background: '#6B7280' }}
                    onClick={() => setSatuanModal(null)}>Tutup</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL UPDATE STOK ───────────────────────────────── */}
      {stockModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3>Update Stok: {stockModal.name}</h3>
              <button
                className="modal-close"
                onClick={() => { setStockModal(null); setStockInput(''); setStockHargaBeli(''); }}
                style={{ minWidth: 36, minHeight: 36 }}
              >
                <X size={22} color="#666" />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 12px 0', color: '#555', fontSize: '14px' }}>
                Stok saat ini: <strong>{stockModal.stock}</strong>
              </p>
              {/* Jumlah stok */}
              <div className="login-field">
                <label style={{ fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6, display: 'block' }}>Jumlah Stok</label>
                <input
                  type="number"
                  min="0"
                  placeholder="Masukkan jumlah..."
                  value={stockInput}
                  onChange={e => setStockInput(e.target.value)}
                  className="modal-input"
                />
              </div>
              {/* Harga beli — opsional, untuk catat modal usaha */}
              <div className="login-field">
                <label style={{ fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6, display: 'block' }}>
                  Harga Beli per Item <span style={{ color: '#aaa', fontWeight: 400 }}>(opsional — otomatis catat ke Modal Usaha)</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Contoh: 4.500"
                  value={stockHargaBeli}
                  onChange={e => setStockHargaBeli(formatRibuan(e.target.value))}
                  className="modal-input"
                />
                {stockHargaBeli && stockInput && (
                  <p style={{ fontSize: 12, color: '#059669', marginTop: 4 }}>
                    Total modal: Rp {(parseFloat(parseRibuan(stockHargaBeli)) * parseInt(stockInput || 0)).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="modal-actions">
                {/* Tambah ke stok yang ada */}
                <button onClick={() => handleUpdateStock('tambah')} className="btn-stock-add">
                  + Tambah Stok
                </button>
                {/* Set stok ke angka tertentu */}
                <button onClick={() => handleUpdateStock('set')} className="btn-stock-set">
                  Set Stok
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL STRUK CHECKOUT ────────────────────────────── */}
      {showReceipt && receiptData && (
        <div className="modal-backdrop">
          <div className="receipt-box" id="receipt-content">
            <div className="receipt-header">
              <h2>Struk Pembelian</h2>
              <button
                className="modal-close"
                onClick={() => setShowReceipt(false)}
                style={{ minWidth: 36, minHeight: 36 }}
              >
                <X size={24} color="#666" />
              </button>
            </div>
            <div className="receipt-body" id="print-area">
              {/* Nama & slogan toko dari data login */}
              <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>
                🏪 {tenant?.name || 'KASIR UMKM'}
              </h3>
              {tenant?.slogan && (
                <p style={{ fontSize: '11px', color: '#666', margin: '0 0 14px 0' }}>
                  {tenant.slogan}
                </p>
              )}
              <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
              <p style={{ margin: '5px 0', fontSize: '12px' }}>
                <strong>No. Invoice:</strong> {receiptData.invoice_number}
              </p>
              <p style={{ margin: '5px 0', fontSize: '12px', color: '#666' }}>
                {new Date(receiptData.created_at).toLocaleString('id-ID')}
              </p>
              <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
              {/* Daftar barang */}
              <div style={{ textAlign: 'left', margin: '14px 0' }}>
                <div className="receipt-grid" style={{ fontWeight: 'bold', marginBottom: '8px' }}>
                  <div>Barang</div>
                  <div style={{ textAlign: 'center' }}>Qty</div>
                  <div style={{ textAlign: 'right' }}>Harga</div>
                </div>
                {receiptData.items.map((item, idx) => (
                  <div key={idx} className="receipt-grid">
                    <div><strong>{item.name}</strong></div>
                    <div style={{ textAlign: 'center' }}>{item.qty}</div>
                    <div style={{ textAlign: 'right' }}>
                      Rp {(parseFloat(item.price) * item.qty).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
              <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
              {/* Ringkasan pembayaran */}
              <div style={{ textAlign: 'right', fontSize: '13px' }}>
                <div style={{ marginBottom: '6px' }}>
                  <strong>Total:</strong> Rp {Number(receiptData.total_amount).toLocaleString()}
                </div>
                <div style={{ marginBottom: '6px' }}>
                  <strong>Pembayaran:</strong> Rp {Number(receiptData.pay_amount).toLocaleString()}
                </div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#059669' }}>
                  <strong>Kembalian:</strong> Rp {Number(receiptData.change_amount).toLocaleString()}
                </div>
              </div>
              <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
              <p style={{ fontSize: '11px', color: '#999', marginTop: '10px' }}>
                Terima kasih telah berbelanja.
              </p>
            </div>
            <div className="receipt-footer">
              <button onClick={() => printStruk(receiptData, tenant?.name, tenant?.slogan)} className="btn-print">
                <Printer size={18} /> Cetak Struk
              </button>
              <button onClick={() => setShowReceipt(false)} className="btn-close-modal">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN GRID (produk + keranjang desktop) ──────────── */}
      <div className="main-grid">
        <div>
          {/* Form tambah produk — hanya tampil untuk admin */}
          {user?.role === 'admin' && (
            <div className="card">
              <h3 className="card-title"><PlusCircle size={18} /> Tambah Produk Baru</h3>
              <div className="form-row">
                <input
                  placeholder="Nama Barang"
                  value={formInput.name}
                  onChange={e => setFormInput({ ...formInput, name: e.target.value })}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Harga Beli"
                  value={formInput.harga_beli}
                  onChange={e => setFormInput({ ...formInput, harga_beli: formatRibuan(e.target.value) })}
                  title="Harga beli per item (untuk modal usaha)"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Harga Jual"
                  value={formInput.sell_price}
                  onChange={e => setFormInput({ ...formInput, sell_price: formatRibuan(e.target.value) })}
                />
                <input
                  type="number"
                  placeholder="Stok"
                  value={formInput.stock}
                  onChange={e => setFormInput({ ...formInput, stock: e.target.value })}
                />
                <button onClick={handleAddProduct} className="btn-simpan">SIMPAN</button>
              </div>
            </div>
          )}

          {/* Tabel stok barang */}
          <div className="card">
            <div className="table-header">
              <h3 className="card-title" style={{ margin: 0 }}>
                <Package size={18} /> Stok Barang
              </h3>
              {/* Input pencarian produk */}
              <input
                type="text"
                placeholder="Cari barang..."
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="search-input"
              />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="stock-table">
                <thead>
                  <tr>
                    <th>Nama Produk</th>
                    <th>Harga</th>
                    <th>Stok</th>
                    <th style={{ textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.length > 0 ? paginated.map(p => (
                    <tr key={p.id} style={{ opacity: p.stock <= 0 ? 0.6 : 1 }}>
                      <td>
                        {p.name}
                        {/* Badge HABIS jika stok 0 */}
                        {p.stock <= 0 && (
                          <span style={{
                            marginLeft: 6, fontSize: 10, fontWeight: 700,
                            background: '#fee2e2', color: '#991b1b',
                            padding: '2px 6px', borderRadius: 10
                          }}>HABIS</span>
                        )}
                      </td>
                      <td>Rp {p.sell_price.toLocaleString()}</td>
                      <td>
                        {/* Warna merah jika habis, kuning jika hampir habis */}
                        <span className={
                          p.stock <= 0 ? 'stock-low' : p.stock <= 5 ? 'stock-warn' : ''
                        }>
                          {p.stock}
                        </span>
                      </td>
                      <td>
                        <div className="action-cell">
                          {/* Tombol beli — buka modal input jumlah */}
                          <button
                            onClick={() => { setBeliModal(p); setBeliQty('1'); }}
                            className="btn-beli"
                            disabled={p.stock <= 0}
                            style={{ opacity: p.stock <= 0 ? 0.4 : 1, cursor: p.stock <= 0 ? 'not-allowed' : 'pointer' }}
                          >
                            Beli
                          </button>
                          {/* Tombol update stok — hanya admin */}
                          {user?.role === 'admin' && (
                            <button
                              onClick={() => { setStockModal(p); setStockInput(''); }}
                              className="btn-icon"
                              title="Update Stok"
                            >
                              <RefreshCw size={14} />
                            </button>
                          )}
                          {/* Tombol kelola satuan — hanya admin */}
                          {user?.role === 'admin' && (
                            <button
                              onClick={() => setSatuanModal(p)}
                              className="btn-icon"
                              title="Kelola Satuan"
                              style={{ background: '#8B5CF6' }}
                            >
                              <Package size={14} />
                            </button>
                          )}
                          {/* Tombol hapus produk — hanya admin */}
                          {user?.role === 'admin' && (
                            <button
                              onClick={() => deleteProduct(p.id)}
                              className="btn-delete"
                              style={{ minWidth: 36, minHeight: 36 }}
                            >
                              <Trash2 size={17} color="#EF4444" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="4" style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                        {searchQuery
                          ? `Barang "${searchQuery}" tidak ditemukan.`
                          : 'Belum ada produk.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination produk */}
            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="page-btn"
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                >&laquo;</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    className={`page-btn${currentPage === page ? ' active' : ''}`}
                    onClick={() => setCurrentPage(page)}
                  >{page}</button>
                ))}
                <button
                  className="page-btn"
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >&raquo;</button>
                <span className="page-info">{filtered.length} barang</span>
              </div>
            )}
          </div>
        </div>

        {/* Keranjang belanja — hanya tampil di desktop (>900px) */}
        <div className="cart-card">
          <h3 className="card-title"><ShoppingCart size={18} /> Keranjang Belanja</h3>
          {cartJSX}
        </div>
      </div>

      {/* ── FAB KERANJANG (mobile) ──────────────────────────── */}
      {/* Tombol floating di pojok kanan bawah, muncul di layar <900px */}
      <button className="cart-fab" onClick={() => { setShowCart(true); loadPelanggan(); }}>
        <ShoppingCart size={20} />
        Keranjang
        {cart.length > 0 && (
          <span className="cart-fab-badge">{cart.length}</span>
        )}
      </button>

      {/* ── DRAWER KERANJANG (mobile) ───────────────────────── */}
      {showCart && (
        <>
          {/* Overlay gelap — klik untuk tutup drawer */}
          <div
            className="cart-overlay"
            style={{ display: 'block' }}
            onClick={() => setShowCart(false)}
          />
          <div className="cart-drawer">
            <div className="cart-drawer-handle" />
            <h3 className="card-title"><ShoppingCart size={18} /> Keranjang Belanja</h3>
            {cartJSX}
          </div>
        </>
      )}

      {/* ── DASHBOARD OMZET — hanya tampil untuk admin ─────── */}
      {user?.role === 'admin' && (
      <div className="dashboard-grid">
        <div className="dashboard-card">
          <div className="dashboard-label"><BarChart3 size={16} /> Pendapatan Hari Ini</div>
          <div className="dashboard-amount" style={{ color: '#059669' }}>
            Rp {Number(laporan.omzet || 0).toLocaleString()}
          </div>
          <div className="dashboard-sub">
            {laporan.total_transaksi || 0} transaksi
            {laporan.total_piutang > 0 && ` · Piutang Rp ${Number(laporan.total_piutang).toLocaleString()}`}
          </div>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-label"><BarChart3 size={16} /> Pendapatan Minggu Ini</div>
          <div className="dashboard-amount" style={{ color: '#3b82f6' }}>
            Rp {Number(laporanMinggu.omzet || 0).toLocaleString()}
          </div>
          <div className="dashboard-sub">
            {laporanMinggu.total_transaksi || 0} transaksi
            {laporanMinggu.total_piutang > 0 && ` · Piutang Rp ${Number(laporanMinggu.total_piutang).toLocaleString()}`}
          </div>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-label"><BarChart3 size={16} /> Pendapatan Bulan Ini</div>
          <div className="dashboard-amount" style={{ color: '#8b5cf6' }}>
            Rp {Number(laporanBulan.omzet || 0).toLocaleString()}
          </div>
          <div className="dashboard-sub">
            {laporanBulan.total_transaksi || 0} transaksi
            {laporanBulan.total_piutang > 0 && ` · Piutang Rp ${Number(laporanBulan.total_piutang).toLocaleString()}`}
          </div>
        </div>
      </div>
      )}

      {/* ── RIWAYAT TRANSAKSI — semua role bisa lihat, kasir hanya miliknya ── */}
      <div className="card" style={{ marginTop: '24px' }}>
        <div className="table-header">
          <h3 className="card-title" style={{ margin: 0 }}>
            <History size={18} /> Riwayat Transaksi
          </h3>
          {/* Filter berdasarkan tanggal */}
          <input
            type="date"
            value={riwayatTanggal}
            onChange={e => {
              setRiwayatTanggal(e.target.value);
              loadRiwayat(1, e.target.value);
            }}
            className="search-input"
            style={{ width: 'auto' }}
          />
        </div>

        {/* Modal detail struk dari riwayat */}
        {detailStruk && (
          <div className="modal-backdrop">
            <div className="receipt-box" id="receipt-content">
              <div className="receipt-header">
                <h2>Detail Transaksi</h2>
                <button
                  className="modal-close"
                  onClick={() => setDetailStruk(null)}
                  style={{ minWidth: 36, minHeight: 36 }}
                >
                  <X size={22} color="#666" />
                </button>
              </div>
              <div className="receipt-body" id="print-area">
                <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>
                  🏪 {tenant?.name || 'KASIR UMKM'}
                </h3>
                {tenant?.slogan && (
                  <p style={{ fontSize: '11px', color: '#666', margin: '0 0 10px 0' }}>
                    {tenant.slogan}
                  </p>
                )}
                <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
                <p style={{ margin: '5px 0', fontSize: '12px' }}>
                  <strong>No. Invoice:</strong> {detailStruk.invoice_number}
                </p>
                <p style={{ margin: '5px 0', fontSize: '12px', color: '#666' }}>
                  {new Date(detailStruk.created_at).toLocaleString('id-ID')}
                </p>
                <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
                <div style={{ textAlign: 'left', margin: '14px 0' }}>
                  <div className="receipt-grid" style={{ fontWeight: 'bold', marginBottom: '8px', fontSize: '12px' }}>
                    <div>Barang</div>
                    <div style={{ textAlign: 'center' }}>Qty</div>
                    <div style={{ textAlign: 'right' }}>Harga</div>
                  </div>
                  {detailStruk.items.map((item, idx) => (
                    <div key={idx} className="receipt-grid">
                      <div><strong>{item.name}</strong></div>
                      <div style={{ textAlign: 'center' }}>{item.qty}</div>
                      <div style={{ textAlign: 'right' }}>
                        Rp {(parseFloat(item.price) * item.qty).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
                <hr style={{ border: '0.5px solid #ddd', margin: '10px 0' }} />
                <div style={{ textAlign: 'right', fontSize: '13px' }}>
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Total:</strong> Rp {Number(detailStruk.total_amount).toLocaleString()}
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Bayar:</strong> Rp {Number(detailStruk.pay_amount).toLocaleString()}
                  </div>
                  <div style={{ fontWeight: 'bold', color: '#059669' }}>
                    <strong>Kembalian:</strong> Rp {Number(detailStruk.change_amount).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="receipt-footer">
                <button onClick={() => printStruk(detailStruk, tenant?.name, tenant?.slogan)} className="btn-print">
                  <Printer size={18} /> Cetak
                </button>
                <button onClick={() => setDetailStruk(null)} className="btn-close-modal">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tabel riwayat — kolom Bayar & Kembalian disembunyikan di mobile via CSS */}
        <div style={{ overflowX: 'auto' }}>
          <table className="stock-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Total</th>
                {/* Kolom kasir hanya tampil untuk admin */}
                {user?.role === 'admin' && <th className="hide-mobile">Kasir</th>}
                <th className="hide-mobile">Bayar</th>
                <th className="hide-mobile">Kembalian</th>
                <th className="hide-mobile">Waktu</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {riwayatLoading ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                  Memuat...
                </td></tr>
              ) : riwayat.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                  Belum ada transaksi.
                </td></tr>
              ) : riwayat.map(t => (
                <tr key={t.id}>
                  <td style={{ fontSize: '11px', color: '#555' }}>{t.invoice_number}</td>
                  <td style={{ color: '#059669', fontWeight: 600 }}>
                    Rp {Number(t.total_amount).toLocaleString()}
                  </td>
                  {user?.role === 'admin' && (
                    <td className="hide-mobile" style={{ fontSize: '12px' }}>
                      {t.cashier_name || '-'}
                    </td>
                  )}
                  <td className="hide-mobile">Rp {Number(t.pay_amount).toLocaleString()}</td>
                  <td className="hide-mobile">Rp {Number(t.change_amount).toLocaleString()}</td>
                  <td className="hide-mobile" style={{ fontSize: '12px', color: '#888' }}>
                    {new Date(t.created_at).toLocaleString('id-ID')}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      className="btn-beli"
                      style={{ fontSize: '12px', padding: '6px 12px', minHeight: 36 }}
                      onClick={() => loadDetailStruk(t.invoice_number)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination riwayat */}
        {riwayatTotalPages > 1 && (
          <div className="pagination">
            <button
              className="page-btn"
              onClick={() => loadRiwayat(riwayatPage - 1)}
              disabled={riwayatPage === 1}
            >&laquo;</button>
            {Array.from({ length: riwayatTotalPages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                className={`page-btn${riwayatPage === p ? ' active' : ''}`}
                onClick={() => loadRiwayat(p)}
              >{p}</button>
            ))}
            <button
              className="page-btn"
              onClick={() => loadRiwayat(riwayatPage + 1)}
              disabled={riwayatPage === riwayatTotalPages}
            >&raquo;</button>
            <span className="page-info">{riwayatTotal} transaksi</span>
          </div>
        )}
      </div>

    </div>
  );
}

export default App;
