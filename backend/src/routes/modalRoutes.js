// ─────────────────────────────────────────────────────────────
// modalRoutes.js — CRUD modal usaha (harga beli barang)
// Hanya admin toko yang bisa akses
// ─────────────────────────────────────────────────────────────
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');

// Semua route hanya untuk admin
router.use(requireRole('admin'));

// ── GET: Daftar modal + ringkasan per periode ─────────────────
router.get('/', async (req, res) => {
  const { bulan, tahun } = req.query;
  const tenantId = req.user.tenant_id;
  try {
    let where = 'WHERE tenant_id = ?';
    const params = [tenantId];

    // Filter bulan & tahun jika dikirim
    if (bulan && tahun) {
      where += ' AND MONTH(tanggal) = ? AND YEAR(tanggal) = ?';
      params.push(parseInt(bulan), parseInt(tahun));
    } else if (tahun) {
      where += ' AND YEAR(tanggal) = ?';
      params.push(parseInt(tahun));
    }

    const [rows] = await db.query(
      `SELECT * FROM modal_usaha ${where} ORDER BY tanggal DESC, id DESC`,
      params
    );

    // Hitung total modal yang dikeluarkan (semua pembelian periode ini)
    const totalModal = rows.reduce((sum, r) => sum + parseFloat(r.harga_beli) * r.jumlah, 0);

    // Ambil omzet (pendapatan kotor) periode yang sama — hanya transaksi tunai
    let whereOmzet = 'WHERE t.tenant_id = ?';
    const paramsOmzet = [tenantId];
    if (bulan && tahun) {
      whereOmzet += ' AND MONTH(t.created_at) = ? AND YEAR(t.created_at) = ?';
      paramsOmzet.push(parseInt(bulan), parseInt(tahun));
    } else if (tahun) {
      whereOmzet += ' AND YEAR(t.created_at) = ?';
      paramsOmzet.push(parseInt(tahun));
    }

    const [[omzetRow]] = await db.query(
      `SELECT IFNULL(SUM(CASE WHEN t.metode_bayar='tunai' THEN t.total_amount ELSE 0 END), 0) as omzet
       FROM transactions t ${whereOmzet}`,
      paramsOmzet
    );

    // Hitung HPP (Harga Pokok Penjualan) dari barang yang sudah terjual
    // Cocokkan nama produk terjual dengan harga beli rata-rata di modal_usaha
    const [hppRows] = await db.query(
      `SELECT 
        p.name,
        SUM(td.qty * m.avg_harga_beli) as hpp
       FROM transaction_details td
       JOIN transactions t ON t.id = td.transaction_id
       JOIN products p ON p.id = td.product_id
       JOIN (
         SELECT nama_barang, AVG(harga_beli) as avg_harga_beli
         FROM modal_usaha
         WHERE tenant_id = ?
         GROUP BY nama_barang
       ) m ON LOWER(m.nama_barang) = LOWER(p.name)
       ${whereOmzet}
       GROUP BY p.name`,
      [tenantId, ...paramsOmzet]
    );
    const totalHPP = hppRows.reduce((sum, r) => sum + parseFloat(r.hpp || 0), 0);

    const omzet = parseFloat(omzetRow.omzet);
    const labaKotor = omzet;
    const labaBersih = omzet - totalModal;        // laba bersih = omzet - semua modal periode ini
    const pendapatanBersih = omzet - totalHPP;    // pendapatan bersih = omzet - HPP barang yang sudah terjual

    res.json({ data: rows, totalModal, omzet: labaKotor, labaBersih, pendapatanBersih });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST tambah item modal — otomatis buat/update produk di stok barang
router.post('/', async (req, res) => {
  const { nama_barang, harga_beli, harga_jual, jumlah, tanggal, keterangan } = req.body;
  if (!nama_barang || !harga_beli || !tanggal)
    return res.status(400).json({ error: 'Nama barang, harga beli, dan tanggal wajib diisi.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Simpan ke modal_usaha
    await conn.query(
      'INSERT INTO modal_usaha (tenant_id, nama_barang, harga_beli, harga_jual, jumlah, tanggal, keterangan) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.tenant_id, nama_barang, parseFloat(harga_beli), harga_jual ? parseFloat(harga_jual) : null, parseInt(jumlah || 1), tanggal, keterangan || null]
    );

    // 2. Cek apakah produk dengan nama ini sudah ada di toko
    const [existing] = await conn.query(
      'SELECT id FROM products WHERE LOWER(name) = LOWER(?) AND tenant_id = ?',
      [nama_barang, req.user.tenant_id]
    );

    if (existing.length) {
      // Produk sudah ada → tambah stok + update harga jual jika diisi
      const updateFields = ['stock = stock + ?'];
      const updateParams = [parseInt(jumlah || 1)];
      if (harga_jual) { updateFields.push('sell_price = ?'); updateParams.push(parseFloat(harga_jual)); }
      updateParams.push(existing[0].id, req.user.tenant_id);
      await conn.query(
        `UPDATE products SET ${updateFields.join(', ')} WHERE id = ? AND tenant_id = ?`,
        updateParams
      );
    } else {
      // Produk belum ada → buat produk baru
      const hargaJual = harga_jual ? parseFloat(harga_jual) : parseFloat(harga_beli);
      await conn.query(
        'INSERT INTO products (tenant_id, name, sell_price, stock) VALUES (?, ?, ?, ?)',
        [req.user.tenant_id, nama_barang, hargaJual, parseInt(jumlah || 1)]
      );
    }

    await conn.commit();
    res.json({ message: 'Modal dicatat & stok barang diperbarui.' });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ error: error.message });
  } finally { conn.release(); }
});

// ── DELETE: Hapus item modal ──────────────────────────────────
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      'SELECT id FROM modal_usaha WHERE id = ? AND tenant_id = ?',
      [id, req.user.tenant_id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });
    await db.query('DELETE FROM modal_usaha WHERE id = ?', [id]);
    res.json({ message: 'Data modal dihapus.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
