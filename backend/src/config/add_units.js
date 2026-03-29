// Jalankan sekali: node src/config/add_units.js
require('dotenv').config();
const db = require('./db');

async function run() {
  // Tabel satuan produk (eceran, grosir, dll)
  await db.query(`
    CREATE TABLE IF NOT EXISTS product_units (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      tenant_id INT NOT NULL,
      nama_satuan VARCHAR(50) NOT NULL,   -- contoh: Pcs, Dus, Lusin, Kg
      isi INT NOT NULL DEFAULT 1,         -- 1 Dus = 12 Pcs (isi=12), 1 Pcs = 1 (isi=1)
      harga DECIMAL(15,2) NOT NULL,       -- harga jual satuan ini
      is_default TINYINT(1) DEFAULT 0,    -- satuan default saat beli
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
    )
  `);
  console.log('Tabel product_units: OK');
  process.exit(0);
}
run().catch(e => { console.error(e.message); process.exit(1); });
