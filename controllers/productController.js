const { pool } = require('../config/db');
const {
    asyncHandler,
    cleanString,
    cleanOptionalString,
    parsePositiveInt,
    parseNonNegativeInt,
    parseNonNegativeDecimal
} = require('../utils/validators');

/**
 * GET /api/products
 * Lists products with category and supplier details.
 * Supports filtering by search (product name or product_id), category_id, and stock_status.
 */
const getAllProducts = asyncHandler(async (req, res) => {
    const search = cleanOptionalString(req.query.search, 120);
    const categoryId = parsePositiveInt(req.query.category_id);
    const stockStatus = cleanOptionalString(req.query.stock_status, 20);

    const conditions = [];
    const params = [];

    if (search) {
        // Allow searching by product name or exact/partial numeric Product ID
        const numericSearch = Number(search.replace(/^#/, ''));
        if (Number.isInteger(numericSearch) && numericSearch > 0) {
            conditions.push('(p.product_name LIKE ? OR p.product_id = ?)');
            params.push(`%${search}%`, numericSearch);
        } else {
            conditions.push('p.product_name LIKE ?');
            params.push(`%${search}%`);
        }
    }

    if (categoryId) {
        conditions.push('p.category_id = ?');
        params.push(categoryId);
    }

    if (stockStatus === 'out') {
        conditions.push('p.available_quantity = 0');
    } else if (stockStatus === 'low') {
        conditions.push('p.available_quantity > 0 AND p.available_quantity <= p.minimum_stock_level');
    } else if (stockStatus === 'healthy') {
        conditions.push('p.available_quantity > p.minimum_stock_level');
    }

    let sql = `
        SELECT
            p.product_id,
            p.product_name,
            p.category_id,
            c.category_name,
            p.supplier_id,
            s.supplier_name,
            p.description,
            p.purchase_price,
            p.selling_price,
            p.available_quantity,
            p.minimum_stock_level,
            p.date_added,
            p.updated_at,
            CASE
                WHEN p.available_quantity = 0 THEN 'OUT_OF_STOCK'
                WHEN p.available_quantity <= p.minimum_stock_level THEN 'LOW_STOCK'
                ELSE 'IN_STOCK'
            END AS stock_status
        FROM products p
        INNER JOIN categories c ON c.category_id = p.category_id
        INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
    `;

    if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY p.product_id DESC';

    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
});

/**
 * GET /api/products/alerts
 * Returns all products that are out of stock or at/below their minimum stock level.
 */
const getLowStockAlerts = asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`
        SELECT
            p.product_id,
            p.product_name,
            p.available_quantity,
            p.minimum_stock_level,
            p.purchase_price,
            p.selling_price,
            c.category_name,
            s.supplier_name,
            s.phone AS supplier_phone,
            CASE
                WHEN p.available_quantity = 0 THEN 'OUT_OF_STOCK'
                ELSE 'LOW_STOCK'
            END AS alert_level
        FROM products p
        INNER JOIN categories c ON c.category_id = p.category_id
        INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
        WHERE p.available_quantity <= p.minimum_stock_level
        ORDER BY p.available_quantity ASC, p.product_name ASC
    `);

    res.json({ success: true, data: rows });
});

/**
 * GET /api/products/:id
 * Fetches a single product with full details.
 */
const getProductById = asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
        return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }

    const [rows] = await pool.execute(
        `SELECT
            p.*,
            c.category_name,
            s.supplier_name
         FROM products p
         INNER JOIN categories c ON c.category_id = p.category_id
         INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
         WHERE p.product_id = ?
         LIMIT 1`,
        [productId]
    );

    if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    res.json({ success: true, data: rows[0] });
});

/**
 * POST /api/products
 * Adds a new product and logs an initial IN transaction if opening stock > 0.
 */
const createProduct = asyncHandler(async (req, res) => {
    const productName = cleanString(req.body.product_name, 150);
    const categoryId = parsePositiveInt(req.body.category_id);
    const supplierId = parsePositiveInt(req.body.supplier_id);
    const description = cleanOptionalString(req.body.description, 1000);
    const purchasePrice = parseNonNegativeDecimal(req.body.purchase_price);
    const sellingPrice = parseNonNegativeDecimal(req.body.selling_price);
    const availableQuantity = parseNonNegativeInt(req.body.available_quantity ?? 0);
    const minimumStockLevel = parseNonNegativeInt(req.body.minimum_stock_level ?? 5);

    if (!productName || !categoryId || !supplierId) {
        return res.status(400).json({
            success: false,
            message: 'Product name, category, and supplier are required.'
        });
    }
    if (purchasePrice === null || sellingPrice === null) {
        return res.status(400).json({
            success: false,
            message: 'Purchase price and selling price must be valid non-negative numbers.'
        });
    }
    if (availableQuantity === null || minimumStockLevel === null) {
        return res.status(400).json({
            success: false,
            message: 'Available quantity and minimum stock level must be non-negative whole numbers.'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        // Verify referenced category and supplier exist
        const [catRows] = await connection.execute(
            'SELECT category_id FROM categories WHERE category_id = ? LIMIT 1',
            [categoryId]
        );
        if (catRows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Selected category does not exist.' });
        }

        const [supRows] = await connection.execute(
            'SELECT supplier_id FROM suppliers WHERE supplier_id = ? LIMIT 1',
            [supplierId]
        );
        if (supRows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Selected supplier does not exist.' });
        }

        const [insertResult] = await connection.execute(
            `INSERT INTO products (
                product_name, category_id, supplier_id, description,
                purchase_price, selling_price, available_quantity, minimum_stock_level
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                productName,
                categoryId,
                supplierId,
                description,
                purchasePrice,
                sellingPrice,
                availableQuantity,
                minimumStockLevel
            ]
        );

        const newProductId = insertResult.insertId;

        if (availableQuantity > 0) {
            await connection.execute(
                `INSERT INTO stock_transactions (
                    product_id, user_id, transaction_type, quantity,
                    previous_quantity, new_quantity, reference_note
                ) VALUES (?, ?, 'IN', ?, 0, ?, ?)`,
                [
                    newProductId,
                    req.session.user.user_id,
                    availableQuantity,
                    availableQuantity,
                    'Initial opening stock on product creation'
                ]
            );
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Product added successfully.',
            product_id: newProductId
        });
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
});

/**
 * PUT /api/products/:id
 * Updates product details. Stock quantities are updated via Stock Management
 * so every stock change is recorded in stock_transactions.
 */
const updateProduct = asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id);
    const productName = cleanString(req.body.product_name, 150);
    const categoryId = parsePositiveInt(req.body.category_id);
    const supplierId = parsePositiveInt(req.body.supplier_id);
    const description = cleanOptionalString(req.body.description, 1000);
    const purchasePrice = parseNonNegativeDecimal(req.body.purchase_price);
    const sellingPrice = parseNonNegativeDecimal(req.body.selling_price);
    const minimumStockLevel = parseNonNegativeInt(req.body.minimum_stock_level);

    if (!productId) {
        return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    if (!productName || !categoryId || !supplierId) {
        return res.status(400).json({
            success: false,
            message: 'Product name, category, and supplier are required.'
        });
    }
    if (purchasePrice === null || sellingPrice === null || minimumStockLevel === null) {
        return res.status(400).json({
            success: false,
            message: 'Prices and minimum stock level must be valid non-negative numbers.'
        });
    }

    const [catRows] = await pool.execute(
        'SELECT category_id FROM categories WHERE category_id = ? LIMIT 1',
        [categoryId]
    );
    if (catRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Selected category does not exist.' });
    }

    const [supRows] = await pool.execute(
        'SELECT supplier_id FROM suppliers WHERE supplier_id = ? LIMIT 1',
        [supplierId]
    );
    if (supRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Selected supplier does not exist.' });
    }

    const [result] = await pool.execute(
        `UPDATE products
         SET product_name = ?,
             category_id = ?,
             supplier_id = ?,
             description = ?,
             purchase_price = ?,
             selling_price = ?,
             minimum_stock_level = ?
         WHERE product_id = ?`,
        [
            productName,
            categoryId,
            supplierId,
            description,
            purchasePrice,
            sellingPrice,
            minimumStockLevel,
            productId
        ]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    res.json({ success: true, message: 'Product updated successfully.' });
});

/**
 * DELETE /api/products/:id
 * Deletes a product (cascades to its stock_transactions via FK).
 */
const deleteProduct = asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
        return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }

    const [result] = await pool.execute(
        'DELETE FROM products WHERE product_id = ?',
        [productId]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    res.json({ success: true, message: 'Product deleted successfully.' });
});

module.exports = {
    getAllProducts,
    getLowStockAlerts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
};
