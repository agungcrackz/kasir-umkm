# 🏪 Kasir UMKM — Multi-Tenant SaaS POS

Aplikasi kasir digital berbasis web untuk UMKM. Mendukung banyak toko dalam satu sistem (Multi-Tenant), bisa diakses dari HP maupun PC.

---

## ✨ Fitur Utama

- **Multi-Tenant** — Setiap toko punya data produk, transaksi, dan user sendiri
- **3 Level Akses** — Super Admin, Admin Toko, Kasir
- **Kasir Digital** — Keranjang belanja, checkout tunai & piutang (Anti-Bon)
- **Manajemen Stok** — Tambah, update, multi-satuan (Pcs, Dus, Lusin, dll)
- **Modal Usaha** — Catat harga beli, hitung laba bersih & pendapatan
- **Anti-Bon** — Manajemen hutang pelanggan dengan riwayat cicilan
- **Dashboard** — Laporan pendapatan harian, mingguan, bulanan
- **Riwayat Transaksi** — Filter per tanggal, detail struk, cetak PDF
- **Notifikasi WA** — Kirim otomatis ke WhatsApp saat stok menipis (via Fonnte)
- **Responsive** — Tampilan optimal di HP, tablet, dan PC
- **Cetak Struk** — Format thermal 80mm

---

## 🛠️ Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Frontend | React 19 + Vite |
| Backend | Node.js + Express v5 |
| Database | MySQL |
| Auth | JWT + bcrypt |
| HTTP Client | Axios |
| Icons | Lucide React |
| WA Notif | Fonnte API |

---

## 🚀 Cara Menjalankan

### 1. Prasyarat
- Node.js v18+
- MySQL 5.7+
- npm

### 2. Clone & Install

```bash
# Install dependencies backend
cd backend && npm install

# Install dependencies frontend
cd frontend && npm install
```

### 3. Konfigurasi Environment

Buat file `.env` di root project:

```env
DB_HOST=localhost
DB_USER=root
DB_PASS=your_password
DB_NAME=pos
JWT_SECRET=rahasia_kamu
PORT=3000
```

### 4. Setup Database

Jalankan script berikut **satu kali** secara berurutan:

```bash
node backend/src/config/migrate.js      # Buat tabel & struktur multi-tenant
node backend/src/config/seed.js         # Buat akun super_admin
node backend/src/config/add_columns.js  # Kolom metode_bayar & pelanggan_id
node backend/src/config/add_wa_columns.js # Kolom notif WA
node backend/src/config/add_units.js    # Tabel multi-satuan produk
node backend/src/config/add_indexes.js  # Index untuk performa
```

### 5. Jalankan Aplikasi

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

Buka di browser: **http://localhost:5173**

---

## 📱 Akses dari HP (1 Jaringan WiFi)

Pastikan HP dan PC terhubung ke WiFi yang sama, lalu buka:

```
http://192.168.x.x:5173
```

Ganti IP sesuai IP PC kamu (cek dengan `hostname -I`).

---

## 🌐 Akses via Internet (ngrok)

Cukup **1 tunnel** ngrok karena frontend di-serve oleh backend:

```bash
# 1. Build frontend
cd frontend && npm run build

# 2. Jalankan backend
cd backend && npm run dev

# 3. Jalankan ngrok
ngrok http 3000
```

Update `frontend/.env` dengan URL ngrok:

```env
VITE_API_URL=https://xxx.ngrok-free.app/api
```

Lalu build ulang frontend dan buka URL ngrok di HP.

---

## 🔐 Login

### Super Admin
Klik **"Login sebagai Super Admin"** di halaman login.

```
Username : superadmin
Password : superadmin123
```

> Segera ganti password setelah login pertama!

### Admin / Kasir Toko
Masukkan **Kode Toko** (slug) yang dibuat oleh Super Admin, lalu username dan password.

---

## 🗄️ Struktur Database

| Tabel | Keterangan |
|-------|-----------|
| `tenants` | Data toko (nama, slug, notif WA) |
| `users` | User per toko (super_admin / admin / kasir) |
| `products` | Produk per toko |
| `product_units` | Satuan produk (Pcs, Dus, dll) |
| `transactions` | Transaksi penjualan |
| `transaction_details` | Detail item per transaksi |
| `pelanggan` | Data pelanggan (untuk piutang) |
| `hutang` | Catatan hutang pelanggan |
| `pembayaran_hutang` | Riwayat cicilan hutang |
| `modal_usaha` | Catatan harga beli & pengeluaran |

---

## 📡 API Endpoints

```
POST   /api/auth/login
GET    /api/products
POST   /api/transaksi/checkout
GET    /api/transaksi/riwayat
GET    /api/tenants              (super_admin)
POST   /api/modal
GET    /api/bon/pelanggan
POST   /api/bon/hutang/:id/bayar
GET    /api/notif
```

Lihat `struktur.txt` untuk daftar lengkap.

---

## 📲 Notifikasi WhatsApp

1. Daftar di [fonnte.com](https://fonnte.com) (gratis)
2. Hubungkan nomor WA di dashboard Fonnte
3. Masuk ke **Admin → Notif WA**, isi token & nomor penerima
4. Klik **Test Kirim WA** untuk verifikasi

Notif otomatis terkirim saat stok produk mencapai batas minimum setelah transaksi.

---

## 📁 Struktur Folder

```
point-of-sell/
├── backend/src/
│   ├── config/       # DB, migrasi, seed
│   ├── middleware/   # Auth, logger, rate limiter
│   ├── routes/       # Semua API endpoint
│   └── services/     # WA notifikasi
└── frontend/src/
    ├── App.jsx           # Dashboard utama
    ├── AdminPanel.jsx    # Panel admin toko
    ├── SuperAdminPanel.jsx
    ├── AntiBon.jsx       # Manajemen hutang
    └── ModalUsaha.jsx    # Modal usaha & laba
```

---

## 📄 Lisensi

MIT — bebas digunakan dan dimodifikasi.
