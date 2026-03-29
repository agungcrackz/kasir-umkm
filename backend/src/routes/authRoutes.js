const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { verifyToken, requireRole } = require('../middleware/auth');

// LOGIN — super_admin tidak perlu slug toko
router.post('/login', async (req, res) => {
  const { username, password, slug } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  try {
    let user, tenant = null;

    if (slug) {
      // Login sebagai user toko tertentu
      const [tenants] = await db.query('SELECT * FROM tenants WHERE slug = ?', [slug]);
      if (!tenants.length) return res.status(404).json({ error: 'Kode toko tidak ditemukan.' });
      tenant = tenants[0];
      if (!tenant.is_active) return res.status(403).json({ error: 'Toko ini sedang nonaktif. Hubungi administrator.' });
      const [rows] = await db.query('SELECT * FROM users WHERE username = ? AND tenant_id = ?', [username, tenant.id]);      if (!rows.length) return res.status(401).json({ error: 'User tidak ditemukan di toko ini.' });
      user = rows[0];
    } else {
      // Login super_admin (tanpa slug)
      const [rows] = await db.query("SELECT * FROM users WHERE username = ? AND role = 'super_admin'", [username]);
      if (!rows.length) return res.status(401).json({ error: 'User tidak ditemukan.' });
      user = rows[0];
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return res.status(401).json({ error: 'Password salah.' });

    const token = jwt.sign(
      { id: user.id, tenant_id: user.tenant_id, role: user.role, name: user.name },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '8h' }
    );
    res.json({
      message: 'Login sukses',
      token,
      role: user.role,
      name: user.name,
      tenant: tenant ? { id: tenant.id, name: tenant.name, slug: tenant.slug, slogan: tenant.slogan } : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── USER MANAGEMENT (admin per toko) ─────────────────────────

// Daftar user dalam toko sendiri
router.get('/users', verifyToken, requireRole('admin', 'super_admin'), async (req, res) => {
  try {
    const tenantId = req.user.role === 'super_admin'
      ? req.query.tenant_id  // super_admin bisa query tenant mana saja
      : req.user.tenant_id;
    const [rows] = await db.query(
      'SELECT id, username, name, role, created_at FROM users WHERE tenant_id = ? ORDER BY id DESC',
      [tenantId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Tambah user ke toko sendiri
router.post('/users', verifyToken, requireRole('admin', 'super_admin'), async (req, res) => {
  const { username, password, name, role } = req.body;
  if (!username || !password || !name || !role) return res.status(400).json({ error: 'Semua field wajib diisi.' });
  if (!['admin', 'kasir'].includes(role)) return res.status(400).json({ error: 'Role tidak valid.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password minimal 6 karakter.' });
  const tenantId = req.user.tenant_id;
  try {
    const [exist] = await db.query('SELECT id FROM users WHERE username = ? AND tenant_id = ?', [username, tenantId]);
    if (exist.length) return res.status(409).json({ error: 'Username sudah digunakan di toko ini.' });
    const hashed = await bcrypt.hash(password, 10);
    await db.query('INSERT INTO users (tenant_id, username, password, name, role) VALUES (?, ?, ?, ?, ?)',
      [tenantId, username, hashed, name, role]);
    res.json({ message: `${role === 'admin' ? 'Admin' : 'Kasir'} berhasil ditambahkan.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Hapus user dari toko sendiri
router.delete('/users/:id', verifyToken, requireRole('admin', 'super_admin'), async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.user.id) return res.status(400).json({ error: 'Tidak bisa menghapus akun sendiri.' });
  try {
    const [rows] = await db.query('SELECT id FROM users WHERE id = ? AND tenant_id = ?', [id, req.user.tenant_id]);
    if (!rows.length) return res.status(404).json({ error: 'User tidak ditemukan.' });
    await db.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ message: 'User berhasil dihapus.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Ganti password (semua user)
router.put('/change-password', verifyToken, async (req, res) => {
  const { password_lama, password_baru } = req.body;
  if (!password_lama || !password_baru) return res.status(400).json({ error: 'Semua field wajib diisi.' });
  if (password_baru.length < 6) return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
  try {
    const [[user]] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const isValid = await bcrypt.compare(password_lama, user.password);
    if (!isValid) return res.status(401).json({ error: 'Password lama salah.' });
    const hashed = await bcrypt.hash(password_baru, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);
    res.json({ message: 'Password berhasil diubah.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
