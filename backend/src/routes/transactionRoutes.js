// ─────────────────────────────────────────────────────────────
// transactionRoutes.js — Route transaksi kasir
// ─────────────────────────────────────────────────────────────
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { cekDanKirimNotifStok } = require('../services/waNotif');

router.post('/checkout', async (req, res) => {
  const { items, pay_amount, metode_bayar = 'tunai', pelanggan_id } = req.body;
  const tenantId = req.user.tenant_id;
  if (!Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'Keranjang tidak boleh kosong' });

  // Validasi piutang wajib ada pelanggan
  if (metode_bayar === 'piutang' && !pelanggan_id)
    return res.status(400).json({ error: 'Pilih pelanggan untuk transaksi piutang.' });

  const total = items.reduce((acc, i) => acc + i.sell_price * i.qty, 0);
  // Piutang: uang bayar = 0, kembalian = 0
  const bayar = metode_bayar === 'piutang' ? 0 : Number(pay_amount);
  const change_amount = metode_bayar === 'piutang' ? 0 : bayar - total;
  if (metode_bayar === 'tunai' && change_amount < 0)
    return res.status(400).json({ error: 'Uang bayar kurang' });

  const invoice_number = `INV-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [resT] = await conn.query(
      'INSERT INTO transactions (tenant_id, cashier_id, invoice_number, total_amount, pay_amount, change_amount, metode_bayar, pelanggan_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [tenantId, req.user.id, invoice_number, total, bayar, change_amount, metode_bayar, pelanggan_id || null]
    );
    const tId = resT.insertId;
    for (const item of items) {
      const isiSatuan = parseInt(item.isi_satuan) || 1;
      const totalKurang = item.qty * isiSatuan; // total unit eceran yang dikurangi
      const [[prod]] = await conn.query('SELECT stock FROM products WHERE id = ? AND tenant_id = ?', [item.id, tenantId]);
      if (!prod || prod.stock < totalKurang) {
        await conn.rollback();
        return res.status(400).json({ error: `Stok "${item.name}" tidak mencukupi.` });
      }
      await conn.query('INSERT INTO transaction_details (transaction_id, product_id, qty, price) VALUES (?, ?, ?, ?)',
        [tId, item.id, item.qty, item.sell_price]);
      await conn.query('UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ? AND tenant_id = ?',
        [totalKurang, item.id, tenantId]);
    }
    // Buat record hutang jika piutang
    if (metode_bayar === 'piutang') {
      await conn.query(
        'INSERT INTO hutang (tenant_id, pelanggan_id, transaction_id, total_hutang, sisa_hutang) VALUES (?, ?, ?, ?, ?)',
        [tenantId, pelanggan_id, tId, total, total]
      );
    }
    await conn.commit();

    // Kirim notif WA jika ada stok menipis (async, tidak blokir response)
    cekDanKirimNotifStok(db, tenantId, items);

    res.json({ message: 'Sukses', invoice_number, change_amount, metode_bayar });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ error: error.message });
  } finally { conn.release(); }
});

router.get('/laporan', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        IFNULL(SUM(CASE WHEN metode_bayar='tunai' THEN total_amount ELSE 0 END),0) as omzet,
        COUNT(*) as total_transaksi,
        IFNULL(SUM(CASE WHEN metode_bayar='piutang' THEN total_amount ELSE 0 END),0) as total_piutang
       FROM transactions 
       WHERE tenant_id = ? AND DATE(created_at) = CURDATE()`,
      [req.user.tenant_id]
    );
    res.json(rows[0]);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

router.get('/laporan-minggu', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        IFNULL(SUM(CASE WHEN metode_bayar='tunai' THEN total_amount ELSE 0 END),0) as omzet,
        COUNT(*) as total_transaksi,
        IFNULL(SUM(CASE WHEN metode_bayar='piutang' THEN total_amount ELSE 0 END),0) as total_piutang
       FROM transactions 
       WHERE tenant_id = ? AND WEEK(created_at) = WEEK(NOW()) AND YEAR(created_at) = YEAR(NOW())`,
      [req.user.tenant_id]
    );
    res.json(rows[0]);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

router.get('/laporan-bulan', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        IFNULL(SUM(CASE WHEN metode_bayar='tunai' THEN total_amount ELSE 0 END),0) as omzet,
        COUNT(*) as total_transaksi,
        IFNULL(SUM(CASE WHEN metode_bayar='piutang' THEN total_amount ELSE 0 END),0) as total_piutang
       FROM transactions 
       WHERE tenant_id = ? AND MONTH(created_at) = MONTH(NOW()) AND YEAR(created_at) = YEAR(NOW())`,
      [req.user.tenant_id]
    );
    res.json(rows[0]);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

router.get('/grafik', async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT DATE_FORMAT(created_at,'%d %b') as tanggal, SUM(total_amount) as total FROM transactions WHERE tenant_id = ? GROUP BY DATE(created_at), tanggal ORDER BY DATE(created_at) ASC",
      [req.user.tenant_id]
    );
    res.json(rows);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

router.get('/riwayat', async (req, res) => {
  const { page = 1, limit = 10, tanggal } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const isAdmin = req.user.role === 'admin';
  try {
    // Admin: lihat semua transaksi toko
    // Kasir: hanya transaksi milik sendiri (cashier_id = user.id)
    let where = 'WHERE t.tenant_id = ?';
    const params = [req.user.tenant_id];

    if (!isAdmin) {
      where += ' AND t.cashier_id = ?';
      params.push(req.user.id);
    }
    if (tanggal) {
      where += ' AND DATE(t.created_at) = ?';
      params.push(tanggal);
    }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM transactions t ${where}`, params
    );
    const [rows] = await db.query(
      `SELECT t.id, t.invoice_number, t.total_amount, t.pay_amount, t.change_amount, t.created_at,
        u.name as cashier_name,
        GROUP_CONCAT(p.name ORDER BY p.name SEPARATOR ', ') as items_summary
       FROM transactions t
       LEFT JOIN users u ON u.id = t.cashier_id
       LEFT JOIN transaction_details td ON td.transaction_id = t.id
       LEFT JOIN products p ON p.id = td.product_id
       ${where}
       GROUP BY t.id ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    res.json({ data: rows, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

router.get('/struk/:invoice_number', async (req, res) => {
  const { invoice_number } = req.params;
  try {
    const [trans] = await db.query(
      'SELECT * FROM transactions WHERE invoice_number = ? AND tenant_id = ?',
      [invoice_number, req.user.tenant_id]
    );
    if (!trans.length) return res.status(404).json({ error: 'Invoice tidak ditemukan' });
    const transaction = trans[0];
    const [details] = await db.query(
      'SELECT td.*, p.name FROM transaction_details td JOIN products p ON td.product_id = p.id WHERE td.transaction_id = ?',
      [transaction.id]
    );
    res.json({
      invoice_number: transaction.invoice_number,
      total_amount: transaction.total_amount,
      pay_amount: transaction.pay_amount,
      change_amount: transaction.change_amount,
      created_at: transaction.created_at,
      items: details
    });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

module.exports = router;
