/**
 * Jalankan sekali: node src/config/seed.js
 * Membuat tenant system + akun super_admin pertama.
 */
const db = require('./db');
const bcrypt = require('bcrypt');
require('dotenv').config();

async function seed() {
  const username = process.env.SUPER_ADMIN_USER || 'superadmin';
  const password = process.env.SUPER_ADMIN_PASS || 'superadmin123';
  const name     = 'Super Admin';

  // 1. Pastikan tenant 'system' ada (untuk super_admin)
  let systemTenantId;
  const [existTenant] = await db.query("SELECT id FROM tenants WHERE slug = 'system'");
  if (!existTenant.length) {
    const [res] = await db.query(
      "INSERT INTO tenants (name, slug, owner_name) VALUES ('System', 'system', 'Super Admin')"
    );
    systemTenantId = res.insertId;
    console.log(`✅ Tenant system dibuat (id: ${systemTenantId})`);
  } else {
    systemTenantId = existTenant[0].id;
    console.log(`ℹ️  Tenant system sudah ada (id: ${systemTenantId})`);
  }

  // 2. Cek apakah super_admin sudah ada
  const [exist] = await db.query("SELECT id FROM users WHERE username = ? AND role = 'super_admin'", [username]);
  if (exist.length) {
    console.log(`ℹ️  Super admin "${username}" sudah ada.`);
    process.exit(0);
  }

  // 3. Buat user super_admin
  const hashed = await bcrypt.hash(password, 10);
  await db.query(
    'INSERT INTO users (tenant_id, username, password, name, role) VALUES (?, ?, ?, ?, ?)',
    [systemTenantId, username, hashed, name, 'super_admin']
  );

  console.log(`\n✅ Super admin berhasil dibuat!`);
  console.log(`   Username : ${username}`);
  console.log(`   Password : ${password}`);
  console.log(`\n⚠️  Segera ganti password setelah login pertama!`);
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed gagal:', err.message);
  process.exit(1);
});
