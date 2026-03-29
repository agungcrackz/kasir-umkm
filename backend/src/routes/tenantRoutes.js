const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcrypt');
const { verifyToken, requireRole } = require('../middleware/auth');

// Semua route ini hanya untuk super_admin
router.use(verifyToken, requireRole('super_admin'));

// Daftar semua tenant — exclude tenant 'system' (super admin)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT t.*, 
        COUNT(DISTINCT u.id) as total_users,
        COUNT(DISTINCT p.id) as total_products,
        COUNT(DISTINCT tr.id) as total_transaksi
      FROM tenants t
      LEFT JOIN users u ON u.tenant_id = t.id AND u.role != 'super_admin'
      LEFT JOIN products p ON p.tenant_id = t.id
      LEFT JOIN transactions tr ON tr.tenant_id = t.id
      WHERE t.slug != 'system'
      GROUP BY t.id ORDER BY t.id DESC
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Buat tenant baru + akun admin pertamanya
router.post('/', async (req, res) => {
  const { name, slug, owner_name, admin_username, admin_password } = req.body;
  if (!name || !slug || !admin_username || !admin_password)
    return res.status(400).json({ error: 'name, slug, admin_username, admin_password wajib diisi.' });
  if (admin_password.length < 6)
    return res.status(400).json({ error: 'Password admin minimal 6 karakter.' });
  if (!/^[a-z0-9-]+$/.test(slug))
    return res.status(400).json({ error: 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [exist] = await conn.query('SELECT id FROM tenants WHERE slug = ?', [slug]);
    if (exist.length) { await conn.rollback(); return res.status(409).json({ error: 'Slug sudah digunakan.' }); }

    const [tenantRes] = await conn.query(
      'INSERT INTO tenants (name, slug, owner_name) VALUES (?, ?, ?)',
      [name, slug, owner_name || admin_username]
    );
    const tenantId = tenantRes.insertId;
    const hashed = await bcrypt.hash(admin_password, 10);
    await conn.query(
      'INSERT INTO users (tenant_id, username, password, name, role) VALUES (?, ?, ?, ?, ?)',
      [tenantId, admin_username, hashed, owner_name || admin_username, 'admin']
    );
    await conn.commit();
    res.json({ message: `Toko "${name}" berhasil dibuat.`, tenant_id: tenantId, slug });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    conn.release();
  }
});

// Update info toko (nama & slogan)
router.patch('/:id/info', async (req, res) => {
  const { id } = req.params;
  const { name, slogan } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama toko wajib diisi.' });
  try {
    await db.query('UPDATE tenants SET name = ?, slogan = ? WHERE id = ?', [name, slogan || null, id]);
    const [[tenant]] = await db.query('SELECT * FROM tenants WHERE id = ?', [id]);
    res.json({ message: 'Info toko berhasil diupdate.', tenant });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle aktif/nonaktif tenant (data tetap aman)
router.patch('/:id/toggle', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM tenants WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Tenant tidak ditemukan.' });
    const tenant = rows[0];
    // Jangan nonaktifkan tenant system
    if (tenant.slug === 'system') return res.status(400).json({ error: 'Tenant system tidak bisa dinonaktifkan.' });
    const newStatus = tenant.is_active ? 0 : 1;
    await db.query('UPDATE tenants SET is_active = ? WHERE id = ?', [newStatus, id]);
    res.json({ message: `Toko "${tenant.name}" berhasil ${newStatus ? 'diaktifkan' : 'dinonaktifkan'}.`, is_active: newStatus });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Hapus tenant beserta semua datanya
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM tenants WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Tenant tidak ditemukan.' });
    // CASCADE akan hapus users, products, transactions otomatis
    await db.query('DELETE FROM tenants WHERE id = ?', [id]);
    res.json({ message: `Toko "${rows[0].name}" berhasil dihapus.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
