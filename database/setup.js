/**
 * Standalone Database Setup Script
 * Run with: npm run setup-db
 *
 * 1. Connects to MySQL server (creates database if missing)
 * 2. Executes database/schema.sql
 * 3. Executes database/seed.sql (only if categories table is empty)
 * 4. Creates default admin & staff users with bcrypt-hashed passwords
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function setupDatabase() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    try {
        console.log('Connected to MySQL server.');

        const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await connection.query(schemaSql);
        console.log('Database schema applied successfully.');

        const dbName = process.env.DB_NAME || 'inventory_db';
        await connection.query(`USE \`${dbName}\``);

        const [catRows] = await connection.query('SELECT COUNT(*) AS count FROM categories');
        if (catRows[0].count === 0) {
            const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
            await connection.query(seedSql);
            console.log('Sample inventory data inserted.');
        } else {
            console.log('Existing inventory data detected; skipping sample seed.');
        }

        const [userRows] = await connection.query('SELECT COUNT(*) AS count FROM users');
        if (userRows[0].count === 0) {
            const adminHash = await bcrypt.hash('admin123', 10);
            const staffHash = await bcrypt.hash('staff123', 10);

            await connection.execute(
                `INSERT INTO users (username, full_name, email, password_hash, role)
                 VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
                [
                    'admin', 'System Administrator', 'admin@inventory.local', adminHash, 'admin',
                    'staff', 'Store Staff', 'staff@inventory.local', staffHash, 'staff'
                ]
            );
            console.log('Default users created:');
            console.log('  - Admin: username "admin", password "admin123"');
            console.log('  - Staff: username "staff", password "staff123"');
        } else {
            console.log('Existing users detected; skipping user creation.');
        }

        console.log('Database setup complete!');
    } finally {
        await connection.end();
    }
}

setupDatabase().catch((err) => {
    console.error('Database setup failed:', err.message);
    process.exit(1);
});
