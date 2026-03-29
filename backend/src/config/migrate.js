/**
 * Jalankan sekali: node src/config/migrate.js
 * Script ini mengubah database single-tenant menjadi multi-tenant.
 */
const db = require('./db');
require('dotenv').config();

async function migrate() {
  console.log('🔄 Mulai migrasi multi-tenant...');

  // 1. Buat tabel tenants
  await db.query(`
    CREATE TABLE IF NOT EXISTS tenants (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      slug VARCHAR(50) NOT NULL UNIQUE,
      owner_name VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('✅ Tabel tenants dibuat');

  // 2. Insert tenant default (untuk data lama)
  const [existing] = await db.query("SELECT id FROM tenants WHERE slug = 'default'");
  let defaultTenantId;
  if (!existing.length) {
    const [res] = await db.query(
      "INSERT INTO tenants (name, slug, owner_name) VALUES ('Toko Default', 'default', 'Admin')"
    );
    defaultTenantId = res.insertId;
    console.log(`✅ Tenant default dibuat (id: ${defaultTenantId})`);
  } else {
    defaultTenantId = existing[0].id;
    console.log(`ℹ️  Tenant default sudah ada (id: ${defaultTenantId})`);
  }

  // 3. Tambah tenant_id ke users (kalau belum ada)
  const [userCols] = await db.query("SHOW COLUMNS FROM users LIKE 'tenant_id'");
  if (!userCols.length) {
    await db.query(`ALTER TABLE users ADD COLUMN tenant_id INT NOT NULL DEFAULT ${defaultTenantId} AFTER id`);
    await db.query(`ALTER TABLE users ADD FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`);
    console.log('✅ Kolom tenant_id ditambahkan ke users');
  }

  // 4. Tambah tenant_id ke products
  const [prodCols] = await db.query("SHOW COLUMNS FROM products LIKE 'tenant_id'");
  if (!prodCols.length) {
    await db.query(`ALTER TABLE products ADD COLUMN tenant_id INT NOT NULL DEFAULT ${defaultTenantId} AFTER id`);
    await db.query(`ALTER TABLE products ADD FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`);
    console.log('✅ Kolom tenant_id ditambahkan ke products');
  }

  // 5. Tambah tenant_id ke transactions
  const [transCols] = await db.query("SHOW COLUMNS FROM transactions LIKE 'tenant_id'");
  if (!transCols.length) {
    await db.query(`ALTER TABLE transactions ADD COLUMN tenant_id INT NOT NULL DEFAULT ${defaultTenantId} AFTER id`);
    await db.query(`ALTER TABLE transactions ADD FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`);
    console.log('✅ Kolom tenant_id ditambahkan ke transactions');
  }

  // 6. Tambah role super_admin ke ENUM users (kalau belum)
  try {
    await db.query("ALTER TABLE users MODIFY COLUMN role ENUM('super_admin','admin','kasir') NOT NULL DEFAULT 'kasir'");
    console.log('✅ Role super_admin ditambahkan ke ENUM users');
  } catch (e) {
    console.log('ℹ️  Role ENUM sudah up-to-date');
  }

  console.log('\n🎉 Migrasi selesai!');
  console.log(`\nLangkah selanjutnya:`);
  console.log(`  1. Buat akun super_admin: node src/config/seed.js`);
  process.exit(0);
}

migrate().catch(err => {
  console.error('❌ Migrasi gagal:', err.message);
  process.exit(1);
});
