// Jalankan sekali: node src/config/add_wa_columns.js
// Menambahkan kolom pengaturan notifikasi WA ke tabel tenants
require('dotenv').config();
const db = require('./db');

async function run() {
  // Nomor WA penerima notifikasi (nomor admin toko)
  const [c1] = await db.query("SHOW COLUMNS FROM tenants LIKE 'wa_notif_number'");
  if (!c1.length) {
    await db.query("ALTER TABLE tenants ADD COLUMN wa_notif_number VARCHAR(20) DEFAULT NULL");
    console.log('wa_notif_number: ADDED');
  } else { console.log('wa_notif_number: EXIST'); }

  // Token Fonnte API milik tenant ini
  const [c2] = await db.query("SHOW COLUMNS FROM tenants LIKE 'wa_token'");
  if (!c2.length) {
    await db.query("ALTER TABLE tenants ADD COLUMN wa_token VARCHAR(255) DEFAULT NULL");
    console.log('wa_token: ADDED');
  } else { console.log('wa_token: EXIST'); }

  // Batas stok minimum sebelum notif dikirim (default 5)
  const [c3] = await db.query("SHOW COLUMNS FROM tenants LIKE 'stok_min_notif'");
  if (!c3.length) {
    await db.query("ALTER TABLE tenants ADD COLUMN stok_min_notif INT NOT NULL DEFAULT 5");
    console.log('stok_min_notif: ADDED');
  } else { console.log('stok_min_notif: EXIST'); }

  console.log('Selesai!');
  process.exit(0);
}
run().catch(e => { console.error(e.message); process.exit(1); });
