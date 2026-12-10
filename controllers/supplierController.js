const { pool } = require('../config/db');
const {
    asyncHandler,
    cleanString,
    cleanOptionalString,
    parsePositiveInt,
    isValidEmail,
    isValidPhone
} = require('../utils/validators');

/**
 * GET /api/suppliers
 * Lists all suppliers with optional search and linked product count.
 */
const getAllSuppliers = asyncHandler(async (req, res) => {
    const search = cleanOptionalString(req.query.search, 100);
    let sql = `
        SELECT
            s.supplier_id,
            s.supplier_name,
            s.contact_person,
            s.phone,
            s.email,
            s.address,
            s.created_at,
            COUNT(p.product_id) AS product_count
        FROM suppliers s
        LEFT JOIN products p ON p.supplier_id = s.supplier_id
    `;
    const params = [];

    if (search) {
        sql += `
            WHERE s.supplier_name LIKE ?
               OR s.contact_person LIKE ?
               OR s.phone LIKE ?
               OR s.email LIKE ?
        `;
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern, pattern);
    }

    sql += ' GROUP BY s.supplier_id ORDER BY s.supplier_name ASC';

    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
});

/**
 * POST /api/suppliers
 * Creates a new supplier record.
 */
const createSupplier = asyncHandler(async (req, res) => {
    const supplierName = cleanString(req.body.supplier_name, 120);
    const contactPerson = cleanOptionalString(req.body.contact_person, 100);
    const phone = cleanString(req.body.phone, 20);
    const email = cleanOptionalString(req.body.email, 100);
    const address = cleanOptionalString(req.body.address, 500);

    if (!supplierName || !phone) {
        return res.status(400).json({
            success: false,
            message: 'Supplier name and phone number are required.'
        });
    }

    if (!isValidPhone(phone)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid phone number (7-20 digits/symbols).'
        });
    }

    if (email && !isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid email address.'
        });
    }

    const [result] = await pool.execute(
        `INSERT INTO suppliers (supplier_name, contact_person, phone, email, address)
         VALUES (?, ?, ?, ?, ?)`,
        [supplierName, contactPerson, phone, email, address]
    );

    res.status(201).json({
        success: true,
        message: 'Supplier added successfully.',
        supplier_id: result.insertId
    });
});

/**
 * PUT /api/suppliers/:id
 * Updates an existing supplier's information.
 */
const updateSupplier = asyncHandler(async (req, res) => {
    const supplierId = parsePositiveInt(req.params.id);
    const supplierName = cleanString(req.body.supplier_name, 120);
    const contactPerson = cleanOptionalString(req.body.contact_person, 100);
    const phone = cleanString(req.body.phone, 20);
    const email = cleanOptionalString(req.body.email, 100);
    const address = cleanOptionalString(req.body.address, 500);

    if (!supplierId) {
        return res.status(400).json({ success: false, message: 'Invalid supplier ID.' });
    }
    if (!supplierName || !phone) {
        return res.status(400).json({
            success: false,
            message: 'Supplier name and phone number are required.'
        });
    }
    if (!isValidPhone(phone)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid phone number (7-20 digits/symbols).'
        });
    }
    if (email && !isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid email address.'
        });
    }

    const [result] = await pool.execute(
        `UPDATE suppliers
         SET supplier_name = ?, contact_person = ?, phone = ?, email = ?, address = ?
         WHERE supplier_id = ?`,
        [supplierName, contactPerson, phone, email, address, supplierId]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    res.json({ success: true, message: 'Supplier updated successfully.' });
});

/**
 * DELETE /api/suppliers/:id
 * Deletes a supplier only if no products reference it.
 */
const deleteSupplier = asyncHandler(async (req, res) => {
    const supplierId = parsePositiveInt(req.params.id);
    if (!supplierId) {
        return res.status(400).json({ success: false, message: 'Invalid supplier ID.' });
    }

    const [usage] = await pool.execute(
        'SELECT COUNT(*) AS count FROM products WHERE supplier_id = ?',
        [supplierId]
    );

    if (usage[0].count > 0) {
        return res.status(409).json({
            success: false,
            message: `Cannot delete supplier because ${usage[0].count} product(s) are linked to it.`
        });
    }

    const [result] = await pool.execute(
        'DELETE FROM suppliers WHERE supplier_id = ?',
        [supplierId]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    res.json({ success: true, message: 'Supplier deleted successfully.' });
});

module.exports = {
    getAllSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier
};
