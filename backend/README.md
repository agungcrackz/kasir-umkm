# POS Backend

Backend untuk aplikasi Point of Sale (POS) UMKM menggunakan Node.js, Express, dan MySQL.

## 🚀 Quick Start

```bash
cd backend
npm install
npm run dev
```

Server akan berjalan di `http://localhost:3000`

## 📡 API Endpoints

### Products
- `GET /api/products` - Ambil semua produk
- `POST /api/products/tambah` - Tambah produk baru
- `DELETE /api/products/:id` - Hapus produk

### Transactions
- `POST /api/transaksi/checkout` - Proses checkout
- `GET /api/transaksi/laporan` - Laporan omzet hari ini
- `GET /api/transaksi/grafik` - Data grafik 7 hari

### Auth
- `POST /api/auth/login` - Login user

## 🗄️ Database

Pastikan MySQL berjalan dan database `pos` sudah dibuat.

### Schema Tables
- `users` (id, username, password, name, role)
- `products` (id, name, sell_price, stock)
- `transactions` (id, invoice_number, total_amount, pay_amount, change_amount, created_at)
- `transaction_details` (id, transaction_id, product_id, qty, price)

## 🔧 Environment Variables

Buat file `.env` di root project:

```
DB_HOST=localhost
DB_USER=root
DB_PASS=your_password
DB_NAME=pos
JWT_SECRET=your_secret
PORT=3000
```

## 📦 Dependencies

- express
- mysql2
- cors
- dotenv
- bcrypt
- jsonwebtoken

## 🛠️ Development

- `npm run dev` - Jalankan dengan nodemon (auto-restart)
- `npm start` - Jalankan production mode