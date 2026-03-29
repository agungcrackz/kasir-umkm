// Jalankan sekali: node src/config/add_indexes.js
// Menambahkan index untuk performa query di skala besar
require('dotenv').config();
const db = require('./db');

async function addIndex(table, indexName, columns) {
  try {
    const [rows] = await db.query(
      `SELECT INDEX_NAME FROM information_schema.STATISTICS 
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [table, indexName]
    );
    if (rows.length) { console.log(`EXIST  : ${table}.${indexName}`); return; }
    await db.query(`CREATE INDEX ${indexName} ON ${table} (${columns})`);
    console.log(`ADDED  : ${table}.${indexName}`);
  } catch (e) { console.error(`FAILED : ${table}.${indexName} — ${e.message}`); }
}

async function run() {
  // transactions — query laporan & riwayat sering filter ini
  await addIndex('transactions', 'idx_trans_tenant_date',    'tenant_id, created_at');
  await addIndex('transactions', 'idx_trans_tenant_cashier', 'tenant_id, cashier_id');
  await addIndex('transactions', 'idx_trans_invoice',        'invoice_number');

  // transaction_details — join ke transactions
  await addIndex('transaction_details', 'idx_td_transaction', 'transaction_id');
  await addIndex('transaction_details', 'idx_td_product',     'product_id');

  // products — filter per tenant sering dipakai
  await addIndex('products', 'idx_products_tenant', 'tenant_id');

  // modal_usaha — filter per tenant & tanggal
  await addIndex('modal_usaha', 'idx_modal_tenant_date', 'tenant_id, tanggal');

  // hutang — filter per tenant & status
  await addIndex('hutang', 'idx_hutang_tenant_status', 'tenant_id, status');

  // pelanggan
  await addIndex('pelanggan', 'idx_pelanggan_tenant', 'tenant_id');

  console.log('\n✅ Semua index selesai diproses.');
  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
