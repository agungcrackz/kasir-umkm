// ─────────────────────────────────────────────────────────────
// hutangRoutes.js — Manajemen hutang pelanggan (Anti-Bon)
// ─────────────────────────────────────────────────────────────
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// ── PELANGGAN ─────────────────────────────────────────────────

// GET semua pelanggan toko ini
router.get('/pelanggan', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*,
        IFNULL(SUM(h.sisa_hutang),0) as total_hutang,
        COUNT(CASE WHEN h.status='belum_lunas' THEN 1 END) as jumlah_hutang
       FROM pelanggan p
       LEFT JOIN hutang h ON h.pelanggan_id = p.id
       WHERE p.tenant_id = ?
       GROUP BY p.id ORDER BY p.nama ASC`,
      [req.user.tenant_id]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST tambah pelanggan baru
router.post('/pelanggan', async (req, res) => {
  const { nama, telepon } = req.body;
  if (!nama) return res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
  try {
    const [exist] = await db.query(
      'SELECT id FROM pelanggan WHERE nama = ? AND tenant_id = ?',
      [nama, req.user.tenant_id]
    );
    if (exist.length) return res.status(409).json({ error: 'Nama pelanggan sudah ada.' });
    const [r] = await db.query(
      'INSERT INTO pelanggan (tenant_id, nama, telepon) VALUES (?, ?, ?)',
      [req.user.tenant_id, nama, telepon || null]
    );
    const [[pel]] = await db.query('SELECT * FROM pelanggan WHERE id = ?', [r.insertId]);
    res.json({ message: 'Pelanggan ditambahkan.', pelanggan: pel });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE hapus pelanggan
router.delete('/pelanggan/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM pelanggan WHERE id = ? AND tenant_id = ?',
      [req.params.id, req.user.tenant_id]);
    res.json({ message: 'Pelanggan dihapus.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── HUTANG ────────────────────────────────────────────────────

// GET daftar hutang (bisa filter per pelanggan)
router.get('/hutang', async (req, res) => {
  const { pelanggan_id, status } = req.query;
  try {
    let where = 'WHERE h.tenant_id = ?';
    const params = [req.user.tenant_id];
    if (pelanggan_id) { where += ' AND h.pelanggan_id = ?'; params.push(pelanggan_id); }
    if (status) { where += ' AND h.status = ?'; params.push(status); }
    const [rows] = await db.query(
      `SELECT h.*, p.nama as nama_pelanggan, p.telepon,
        t.invoice_number, t.total_amount, t.created_at as tgl_transaksi
       FROM hutang h
       JOIN pelanggan p ON p.id = h.pelanggan_id
       JOIN transactions t ON t.id = h.transaction_id
       ${where}
       ORDER BY h.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST bayar hutang (lunas atau cicilan)
router.post('/hutang/:id/bayar', async (req, res) => {
  const { jumlah, catatan } = req.body;
  if (!jumlah || parseFloat(jumlah) <= 0)
    return res.status(400).json({ error: 'Jumlah bayar tidak valid.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[hutang]] = await conn.query(
      'SELECT * FROM hutang WHERE id = ? AND tenant_id = ?',
      [req.params.id, req.user.tenant_id]
    );
    if (!hutang) { await conn.rollback(); return res.status(404).json({ error: 'Hutang tidak ditemukan.' }); }
    if (hutang.status === 'lunas') { await conn.rollback(); return res.status(400).json({ error: 'Hutang sudah lunas.' }); }

    const bayar = Math.min(parseFloat(jumlah), parseFloat(hutang.sisa_hutang));
    const sisaBaru = parseFloat(hutang.sisa_hutang) - bayar;
    const statusBaru = sisaBaru <= 0 ? 'lunas' : 'belum_lunas';

    await conn.query(
      'INSERT INTO pembayaran_hutang (hutang_id, jumlah, catatan) VALUES (?, ?, ?)',
      [hutang.id, bayar, catatan || null]
    );
    await conn.query(
      'UPDATE hutang SET sisa_hutang = ?, status = ? WHERE id = ?',
      [sisaBaru, statusBaru, hutang.id]
    );
    await conn.commit();
    res.json({ message: statusBaru === 'lunas' ? 'Hutang lunas!' : 'Pembayaran dicatat.', sisa: sisaBaru, status: statusBaru });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: e.message });
  } finally { conn.release(); }
});

// GET riwayat pembayaran hutang
router.get('/hutang/:id/riwayat', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM pembayaran_hutang WHERE hutang_id = ? ORDER BY created_at DESC',
      [req.params.id]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
