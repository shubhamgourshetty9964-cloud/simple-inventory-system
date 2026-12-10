/**
 * Input validation and controller helper utilities.
 */

/**
 * Wraps an async Express route handler so rejected promises
 * are automatically passed to the global error handler.
 */
function asyncHandler(fn) {
    return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/**
 * Trims a string value and enforces a maximum length.
 * Returns null if the input is empty or not a string.
 */
function cleanString(value, maxLength = 255) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    return trimmed.slice(0, maxLength);
}

/**
 * Trims an optional string value; returns null if blank.
 */
function cleanOptionalString(value, maxLength = 500) {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, maxLength) : null;
}

/**
 * Checks whether a value is a valid positive integer (> 0).
 */
function parsePositiveInt(value) {
    const num = Number(value);
    if (!Number.isInteger(num) || num <= 0) return null;
    return num;
}

/**
 * Checks whether a value is a valid non-negative integer (>= 0).
 */
function parseNonNegativeInt(value) {
    if (value === '' || value === null || value === undefined) return null;
    const num = Number(value);
    if (!Number.isInteger(num) || num < 0) return null;
    return num;
}

/**
 * Checks whether a value is a valid non-negative decimal number (>= 0).
 */
function parseNonNegativeDecimal(value) {
    if (value === '' || value === null || value === undefined) return null;
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return null;
    return Math.round(num * 100) / 100;
}

/**
 * Basic email format validation.
 */
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Basic phone format validation (digits, spaces, +, -, parentheses).
 */
function isValidPhone(phone) {
    return /^[0-9+\-\s()]{7,20}$/.test(phone);
}

/**
 * Escapes a single CSV field safely to prevent broken columns or formula injection.
 */
function escapeCsvField(value) {
    if (value === null || value === undefined) return '';
    let str = String(value);
    // Neutralize spreadsheet formula triggers when opened in Excel
    if (/^[=+\-@]/.test(str)) {
        str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

module.exports = {
    asyncHandler,
    cleanString,
    cleanOptionalString,
    parsePositiveInt,
    parseNonNegativeInt,
    parseNonNegativeDecimal,
    isValidEmail,
    isValidPhone,
    escapeCsvField
};
