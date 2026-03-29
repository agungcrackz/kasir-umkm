require('dotenv').config();
const db = require('./db');

async function run() {
  const [c1] = await db.query("SHOW COLUMNS FROM transactions LIKE 'metode_bayar'");
  if (!c1.length) {
    await db.query("ALTER TABLE transactions ADD COLUMN metode_bayar ENUM('tunai','piutang') NOT NULL DEFAULT 'tunai' AFTER change_amount");
    console.log('metode_bayar: ADDED');
  } else {
    console.log('metode_bayar: EXIST');
  }

  const [c2] = await db.query("SHOW COLUMNS FROM transactions LIKE 'pelanggan_id'");
  if (!c2.length) {
    await db.query('ALTER TABLE transactions ADD COLUMN pelanggan_id INT DEFAULT NULL AFTER metode_bayar');
    console.log('pelanggan_id: ADDED');
  } else {
    console.log('pelanggan_id: EXIST');
  }

  console.log('Selesai!');
  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
