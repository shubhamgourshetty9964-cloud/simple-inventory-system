const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { asyncHandler, cleanString, isValidEmail } = require('../utils/validators');

/**
 * POST /api/auth/login
 * Authenticates a user by username and password, then starts an HTTP session.
 */
const login = asyncHandler(async (req, res) => {
    const username = cleanString(req.body.username, 50);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!username || !password) {
        return res.status(400).json({
            success: false,
            message: 'Username and password are required.'
        });
    }

    const [rows] = await pool.execute(
        `SELECT user_id, username, full_name, email, password_hash, role
         FROM users
         WHERE username = ?
         LIMIT 1`,
        [username]
    );

    if (rows.length === 0) {
        return res.status(401).json({
            success: false,
            message: 'Invalid username or password.'
        });
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
        return res.status(401).json({
            success: false,
            message: 'Invalid username or password.'
        });
    }

    // Regenerate session ID on login to prevent session fixation attacks
    req.session.regenerate((err) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not establish user session.'
            });
        }

        const sessionUser = {
            user_id: user.user_id,
            username: user.username,
            full_name: user.full_name,
            email: user.email,
            role: user.role
        };

        req.session.user = sessionUser;

        return res.json({
            success: true,
            message: 'Login successful.',
            user: sessionUser
        });
    });
});

/**
 * POST /api/auth/register
 * Registers a new staff user with bcrypt-hashed password.
 */
const register = asyncHandler(async (req, res) => {
    const username = cleanString(req.body.username, 50);
    const fullName = cleanString(req.body.full_name, 100);
    const email = cleanString(req.body.email, 100);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!username || !fullName || !email || !password) {
        return res.status(400).json({
            success: false,
            message: 'Full name, username, email, and password are required.'
        });
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
        return res.status(400).json({
            success: false,
            message: 'Username must be 3-30 characters (letters, numbers, underscores only).'
        });
    }

    if (!isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message: 'Please provide a valid email address.'
        });
    }

    if (password.length < 6) {
        return res.status(400).json({
            success: false,
            message: 'Password must be at least 6 characters long.'
        });
    }

    const [existing] = await pool.execute(
        'SELECT user_id FROM users WHERE username = ? OR email = ? LIMIT 1',
        [username, email]
    );

    if (existing.length > 0) {
        return res.status(409).json({
            success: false,
            message: 'Username or email is already registered.'
        });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.execute(
        `INSERT INTO users (username, full_name, email, password_hash, role)
         VALUES (?, ?, ?, ?, 'staff')`,
        [username, fullName, email, passwordHash]
    );

    return res.status(201).json({
        success: true,
        message: 'Account created successfully. You can now sign in.',
        user_id: result.insertId
    });
});

/**
 * POST /api/auth/logout
 * Destroys the active session and clears the session cookie.
 */
const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Failed to log out cleanly.'
            });
        }
        res.clearCookie('ims.sid');
        return res.json({
            success: true,
            message: 'Logged out successfully.'
        });
    });
};

/**
 * GET /api/auth/me
 * Returns the currently logged-in user from the session.
 */
const getCurrentUser = (req, res) => {
    return res.json({
        success: true,
        user: req.session.user
    });
};

module.exports = {
    login,
    register,
    logout,
    getCurrentUser
};
