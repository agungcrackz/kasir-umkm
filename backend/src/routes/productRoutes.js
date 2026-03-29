const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');

// Semua query difilter berdasarkan tenant_id dari JWT
router.get('/', async (req, res) => {
  try {
    // Ambil produk beserta satuan-satuannya sekaligus
    const [rows] = await db.query('SELECT * FROM products WHERE tenant_id = ? ORDER BY id DESC', [req.user.tenant_id]);
    const [units] = await db.query('SELECT * FROM product_units WHERE tenant_id = ? ORDER BY is_default DESC, id ASC', [req.user.tenant_id]);
    // Gabungkan satuan ke masing-masing produk
    const result = rows.map(p => ({
      ...p,
      units: units.filter(u => u.product_id === p.id)
    }));
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/tambah', requireRole('admin', 'super_admin'), async (req, res) => {
  const { name, sell_price, stock, harga_beli } = req.body;
  try {
    await db.query('INSERT INTO products (tenant_id, name, sell_price, stock) VALUES (?, ?, ?, ?)',
      [req.user.tenant_id, name, sell_price, stock]);

    // Jika harga beli diisi dan stok > 0, otomatis catat ke modal usaha
    if (harga_beli && parseFloat(harga_beli) > 0 && parseInt(stock) > 0) {
      await db.query(
        'INSERT INTO modal_usaha (tenant_id, nama_barang, harga_beli, jumlah, tanggal, keterangan) VALUES (?, ?, ?, ?, ?, ?)',
        [
          req.user.tenant_id,
          name,
          parseFloat(harga_beli),
          parseInt(stock),
          new Date().toISOString().split('T')[0],
          'Produk baru'
        ]
      );
    }

    res.json({ message: 'Berhasil' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id/stock', requireRole('admin', 'super_admin'), async (req, res) => {
  const { id } = req.params;
  const { jumlah, tipe, harga_beli, tanggal } = req.body;
  if (!jumlah || isNaN(jumlah)) return res.status(400).json({ error: 'Jumlah tidak valid' });
  try {
    let jumlahTambah = parseInt(jumlah); // berapa stok yang ditambahkan (untuk modal)

    if (tipe === 'set') {
      // Hitung selisih untuk modal (set 20, stok lama 5 → tambah 15)
      const [[prod]] = await db.query('SELECT stock FROM products WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
      jumlahTambah = Math.max(0, parseInt(jumlah) - (prod?.stock || 0));
      await db.query('UPDATE products SET stock = ? WHERE id = ? AND tenant_id = ?', [parseInt(jumlah), id, req.user.tenant_id]);
    } else {
      await db.query('UPDATE products SET stock = stock + ? WHERE id = ? AND tenant_id = ?', [parseInt(jumlah), id, req.user.tenant_id]);
    }

    // Jika harga beli diisi dan ada penambahan stok, catat ke modal_usaha
    if (harga_beli && jumlahTambah > 0) {
      const [[product]] = await db.query('SELECT name FROM products WHERE id = ?', [id]);
      await db.query(
        'INSERT INTO modal_usaha (tenant_id, nama_barang, harga_beli, jumlah, tanggal, keterangan) VALUES (?, ?, ?, ?, ?, ?)',
        [
          req.user.tenant_id,
          product.name,
          parseFloat(harga_beli),
          jumlahTambah,
          tanggal || new Date().toISOString().split('T')[0],
          'Restok otomatis'
        ]
      );
    }

    const [[updatedProduct]] = await db.query('SELECT * FROM products WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
    res.json({ message: 'Stok berhasil diupdate', product: updatedProduct });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', requireRole('admin', 'super_admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT DISTINCT transaction_id FROM transaction_details WHERE product_id = ?', [id]);
    if (rows.length > 0) {
      const tIds = rows.map(r => r.transaction_id);
      await db.query('DELETE FROM transaction_details WHERE product_id = ?', [id]);
      await db.query('DELETE FROM transactions WHERE id IN (?) AND tenant_id = ?', [tIds, req.user.tenant_id]);
    }
    await db.query('DELETE FROM products WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
    res.json({ message: 'Ludes Terhapus!' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── SATUAN PRODUK ─────────────────────────────────────────────

// GET satuan milik satu produk
router.get('/:id/units', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM product_units WHERE product_id = ? AND tenant_id = ? ORDER BY is_default DESC, id ASC',
      [req.params.id, req.user.tenant_id]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST tambah satuan ke produk (admin only)
router.post('/:id/units', requireRole('admin'), async (req, res) => {
  const { nama_satuan, isi, harga, is_default } = req.body;
  if (!nama_satuan || !harga) return res.status(400).json({ error: 'Nama satuan dan harga wajib diisi.' });
  try {
    // Kalau is_default, reset satuan lain dulu
    if (is_default) {
      await db.query('UPDATE product_units SET is_default = 0 WHERE product_id = ? AND tenant_id = ?',
        [req.params.id, req.user.tenant_id]);
    }
    await db.query(
      'INSERT INTO product_units (product_id, tenant_id, nama_satuan, isi, harga, is_default) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.id, req.user.tenant_id, nama_satuan, parseInt(isi) || 1, parseFloat(harga), is_default ? 1 : 0]
    );
    res.json({ message: 'Satuan ditambahkan.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE hapus satuan
router.delete('/:id/units/:unitId', requireRole('admin'), async (req, res) => {
  try {
    await db.query('DELETE FROM product_units WHERE id = ? AND tenant_id = ?',
      [req.params.unitId, req.user.tenant_id]);
    res.json({ message: 'Satuan dihapus.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
