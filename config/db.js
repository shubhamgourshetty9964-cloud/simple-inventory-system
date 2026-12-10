const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

/**
 * MySQL connection pool used across all backend controllers.
 * Uses prepared statements to protect against SQL injection.
 */
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'inventory_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    decimalNumbers: true,
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {})
});

/**
 * Ensures default user accounts exist when the application boots for the first time.
 * Passwords are always hashed using bcryptjs before being stored in MySQL.
 */
async function ensureDefaultUsers() {
    const [rows] = await pool.execute('SELECT COUNT(*) AS count FROM users');
    if (rows[0].count === 0) {
        const adminHash = await bcrypt.hash('admin123', 10);
        const staffHash = await bcrypt.hash('staff123', 10);

        await pool.execute(
            `INSERT INTO users (username, full_name, email, password_hash, role)
             VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
            [
                'admin', 'System Administrator', 'admin@inventory.local', adminHash, 'admin',
                'staff', 'Store Staff', 'staff@inventory.local', staffHash, 'staff'
            ]
        );
        console.log('[DB] Default demo users created (admin / staff).');
    }
}

module.exports = { pool, ensureDefaultUsers };
