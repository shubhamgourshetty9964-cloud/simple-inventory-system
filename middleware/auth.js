/**
 * Authentication and Session Guard Middleware
 */

/**
 * Protects API endpoints from unauthorized access.
 * Checks if a valid authenticated user object exists in the Express session.
 */
function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required. Please log in to continue.'
        });
    }
    next();
}

module.exports = { requireAuth };
