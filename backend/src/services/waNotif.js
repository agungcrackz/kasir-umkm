// ─────────────────────────────────────────────────────────────
// waNotif.js — Service kirim notifikasi WhatsApp via Fonnte API
// Fonnte: https://fonnte.com (daftar gratis, dapat token)
// ─────────────────────────────────────────────────────────────
const https = require('https');

/**
 * Kirim pesan WA via Fonnte
 * @param {string} token   - Token Fonnte milik toko
 * @param {string} target  - Nomor HP tujuan (format: 628xxx)
 * @param {string} message - Isi pesan
 */
const kirimWA = (token, target, message) => {
  return new Promise((resolve, reject) => {
    // Bersihkan nomor — hapus +, spasi, strip
    const nomor = target.replace(/[\s\-\+]/g, '');

    const body = JSON.stringify({ target: nomor, message });
    const options = {
      hostname: 'api.fonnte.com',
      path: '/send',
      method: 'POST',
      headers: {
        'Authorization': token,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve({ raw: data }); }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
};

/**
 * Cek stok produk setelah checkout & kirim notif WA jika ada yang menipis
 * @param {object} db        - Instance database
 * @param {number} tenantId  - ID toko
 * @param {Array}  items     - Item yang baru dibeli [{id, name, qty}]
 */
const cekDanKirimNotifStok = async (db, tenantId, items) => {
  try {
    // Ambil pengaturan notif toko
    const [[tenant]] = await db.query(
      'SELECT wa_token, wa_notif_number, stok_min_notif, name FROM tenants WHERE id = ?',
      [tenantId]
    );

    // Kalau belum setup WA, skip
    if (!tenant?.wa_token || !tenant?.wa_notif_number) return;

    const threshold = tenant.stok_min_notif || 5;

    // Ambil stok terkini produk yang baru dibeli
    const productIds = items.map(i => i.id);
    const [products] = await db.query(
      `SELECT id, name, stock FROM products WHERE id IN (?) AND tenant_id = ? AND stock <= ?`,
      [productIds, tenantId, threshold]
    );

    if (products.length === 0) return; // Tidak ada yang menipis

    // Susun pesan notifikasi
    const daftarStok = products
      .map(p => `• ${p.name}: *${p.stock} tersisa*`)
      .join('\n');

    const pesan =
      `🔔 *Notifikasi Stok Menipis*\n` +
      `Toko: ${tenant.name}\n\n` +
      `Produk berikut stoknya hampir habis:\n${daftarStok}\n\n` +
      `Segera lakukan restok ya Bos! 🛒`;

    await kirimWA(tenant.wa_token, tenant.wa_notif_number, pesan);
    console.log(`[WA Notif] Terkirim ke ${tenant.wa_notif_number} — ${products.length} produk menipis`);
  } catch (err) {
    // Jangan sampai error notif mengganggu transaksi
    console.error('[WA Notif] Gagal kirim:', err.message);
  }
};

module.exports = { kirimWA, cekDanKirimNotifStok };
