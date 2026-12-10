const path = require('path');
const express = require('express');
const session = require('express-session');
require('dotenv').config();

const { pool, ensureDefaultUsers } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const stockRoutes = require('./routes/stockRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

// ----------------------------------------------------------------------------
// Core Middleware
// ----------------------------------------------------------------------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    session({
        name: 'ims.sid',
        secret: process.env.SESSION_SECRET || 'dev_inventory_secret_change_in_production',
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            maxAge: 1000 * 60 * 60 * 8 // 8 hours
        }
    })
);

// ----------------------------------------------------------------------------
// Page Protection Guards (before static asset serving)
// ----------------------------------------------------------------------------
app.get(['/', '/index.html'], (req, res, next) => {
    if (!req.session || !req.session.user) {
        return res.redirect('/login.html');
    }
    return next();
});

app.get('/login.html', (req, res, next) => {
    if (req.session && req.session.user) {
        return res.redirect('/');
    }
    return next();
});

// Serve static frontend files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, 'public')));

// ----------------------------------------------------------------------------
// API Routes
// ----------------------------------------------------------------------------
app.get('/api/health', async (req, res) => {
    try {
        await pool.execute('SELECT 1');
        res.json({ success: true, status: 'ok', database: 'connected' });
    } catch (error) {
        res.status(500).json({ success: false, status: 'error', database: 'disconnected' });
    }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/reports', reportRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found.'
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('[Server Error]', err);

    if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            success: false,
            message: 'Duplicate record: an entry with that unique value already exists.'
        });
    }

    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(400).json({
            success: false,
            message: 'Operation violates a database relationship constraint.'
        });
    }

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error.'
    });
});

// ----------------------------------------------------------------------------
// Server Startup
// ----------------------------------------------------------------------------
async function startServer() {
    try {
        await pool.execute('SELECT 1');
        await ensureDefaultUsers();

        app.listen(PORT, () => {
            console.log(`Inventory Management System running at http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server. Check MySQL connection in .env:', error.message);
        process.exit(1);
    }
}

startServer();
