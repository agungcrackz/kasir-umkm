const bcrypt = require('bcrypt');
const db = require('./config/db');

async function seed() {
    const hash = await bcrypt.hash('admin123', 10);
    await db.query("INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)", 
    ['admin', hash, 'Bos UMKM', 'admin']);
    console.log("User Admin berhasil dibuat! Username: admin, Pass: admin123");
    process.exit();
}
seed();