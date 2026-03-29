const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');

const logger = require('./middleware/logger');
const { apiLimiter, loginLimiter } = require('./middleware/rateLimiter');
const { verifyToken } = require('./middleware/auth');

const app = express();

app.use(cors());
app.use(express.json());
app.use(logger);
app.use(apiLimiter);

// Serve file statis hasil build frontend
app.use(express.static(path.join(__dirname, '../../frontend/dist')));

app.get('/test-koneksi', async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 'Koneksi Aman, Bos!' AS status");
    res.json({ message: rows[0].status });
  } catch (err) {
    res.status(500).json({ error: "Gagal konek: " + err.message });
  }
});

const authRoutes       = require('./routes/authRoutes');
const productRoutes    = require('./routes/productRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const tenantRoutes     = require('./routes/tenantRoutes');
const modalRoutes      = require('./routes/modalRoutes');
const hutangRoutes     = require('./routes/hutangRoutes');
const notifRoutes      = require('./routes/notifRoutes');

app.use('/api/auth',     loginLimiter, authRoutes);
app.use('/api/products', verifyToken, productRoutes);
app.use('/api/transaksi', verifyToken, transactionRoutes);
app.use('/api/tenants',  tenantRoutes);
app.use('/api/modal',    verifyToken, modalRoutes);
app.use('/api/bon',      verifyToken, hutangRoutes);
app.use('/api/notif',    verifyToken, notifRoutes); // verifyToken + requireRole ada di dalam

// Semua route selain /api → kembalikan index.html (untuk SPA React)
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../../frontend/dist/index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`=========================================`);
  console.log(`🚀 Server POS Multi-Tenant di Port: ${PORT}`);
  console.log(`🌐 Akses lokal  : http://localhost:${PORT}`);
  console.log(`📱 Akses HP/LAN : http://192.168.0.106:${PORT}`);
  console.log(`🏪 Multi-Tenant : Shared DB + tenant_id`);
  console.log(`🔒 Auth         : JWT + Role Middleware`);
  console.log(`=========================================`);
});
