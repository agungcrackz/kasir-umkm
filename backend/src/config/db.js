const mysql = require('mysql2');
require('dotenv').config(); // Untuk membaca file .env nanti

// Membuat kolam koneksi (pool)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'forever',
  database: process.env.DB_NAME || 'pos',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Export agar bisa dipakai di file lain (pakai versi promise biar lebih modern)
module.exports = pool.promise();