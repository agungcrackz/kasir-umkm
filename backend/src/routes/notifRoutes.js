// ─────────────────────────────────────────────────────────────
// notifRoutes.js — Pengaturan notifikasi WA per toko
// ─────────────────────────────────────────────────────────────
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const { kirimWA } = require('../services/waNotif');

// Hanya admin yang bisa atur notifikasi
router.use(requireRole('admin'));

// GET pengaturan notif toko ini
router.get('/', async (req, res) => {
  try {
    const [[tenant]] = await db.query(
      'SELECT wa_token, wa_notif_number, stok_min_notif FROM tenants WHERE id = ?',
      [req.user.tenant_id]
    );
    res.json(tenant);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT simpan pengaturan notif
router.put('/', async (req, res) => {
  const { wa_token, wa_notif_number, stok_min_notif } = req.body;
  try {
    await db.query(
      'UPDATE tenants SET wa_token = ?, wa_notif_number = ?, stok_min_notif = ? WHERE id = ?',
      [wa_token || null, wa_notif_number || null, parseInt(stok_min_notif) || 5, req.user.tenant_id]
    );
    res.json({ message: 'Pengaturan notifikasi disimpan.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST test kirim WA
router.post('/test', async (req, res) => {
  try {
    const [[tenant]] = await db.query(
      'SELECT wa_token, wa_notif_number, name FROM tenants WHERE id = ?',
      [req.user.tenant_id]
    );
    if (!tenant.wa_token || !tenant.wa_notif_number)
      return res.status(400).json({ error: 'Token dan nomor WA belum diisi.' });

    const result = await kirimWA(
      tenant.wa_token,
      tenant.wa_notif_number,
      `✅ Halo Bos! Notifikasi WA untuk toko *${tenant.name}* sudah aktif. Kamu akan dapat pesan otomatis saat stok menipis.`
    );
    res.json({ message: 'Pesan test terkirim!', result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
