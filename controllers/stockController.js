const { pool } = require('../config/db');
const {
    asyncHandler,
    cleanOptionalString,
    parsePositiveInt
} = require('../utils/validators');

/**
 * GET /api/stock/transactions
 * Returns stock movement history with optional filtering by type (IN/OUT) and product_id.
 */
const getTransactions = asyncHandler(async (req, res) => {
    const type = cleanOptionalString(req.query.type, 10);
    const productId = parsePositiveInt(req.query.product_id);
    const limit = Math.min(parsePositiveInt(req.query.limit) || 100, 500);

    const conditions = [];
    const params = [];

    if (type === 'IN' || type === 'OUT') {
        conditions.push('st.transaction_type = ?');
        params.push(type);
    }

    if (productId) {
        conditions.push('st.product_id = ?');
        params.push(productId);
    }

    let sql = `
        SELECT
            st.transaction_id,
            st.product_id,
            p.product_name,
            c.category_name,
            st.transaction_type,
            st.quantity,
            st.previous_quantity,
            st.new_quantity,
            st.reference_note,
            st.transaction_date,
            COALESCE(u.username, 'system') AS performed_by
        FROM stock_transactions st
        INNER JOIN products p ON p.product_id = st.product_id
        INNER JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN users u ON u.user_id = st.user_id
    `;

    if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ` ORDER BY st.transaction_date DESC, st.transaction_id DESC LIMIT ${limit}`;

    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
});

/**
 * Shared atomic handler for Stock-In ('IN') and Stock-Out ('OUT') adjustments.
 * Uses row-level locking (FOR UPDATE) inside a MySQL transaction so concurrent
 * requests cannot corrupt inventory counts or push stock negative.
 */
async function processStockMovement(req, res, type) {
    const productId = parsePositiveInt(req.body.product_id);
    const quantity = parsePositiveInt(req.body.quantity);
    const referenceNote = cleanOptionalString(req.body.reference_note, 255);

    if (!productId) {
        return res.status(400).json({ success: false, message: 'Please select a valid product.' });
    }
    if (!quantity) {
        return res.status(400).json({
            success: false,
            message: 'Quantity must be a positive whole number greater than 0.'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            'SELECT product_id, product_name, available_quantity FROM products WHERE product_id = ? FOR UPDATE',
            [productId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Product not found.' });
        }

        const product = rows[0];
        const previousQty = Number(product.available_quantity);

        if (type === 'OUT' && previousQty < quantity) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `Insufficient stock for "${product.product_name}". Available: ${previousQty}, requested: ${quantity}.`
            });
        }

        const newQty = type === 'IN' ? previousQty + quantity : previousQty - quantity;

        await connection.execute(
            'UPDATE products SET available_quantity = ? WHERE product_id = ?',
            [newQty, productId]
        );

        const defaultNote = type === 'IN' ? 'Stock received' : 'Stock issued / sold';
        const [txnResult] = await connection.execute(
            `INSERT INTO stock_transactions (
                product_id, user_id, transaction_type, quantity,
                previous_quantity, new_quantity, reference_note
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                productId,
                req.session.user.user_id,
                type,
                quantity,
                previousQty,
                newQty,
                referenceNote || defaultNote
            ]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: `Stock ${type === 'IN' ? 'added' : 'reduced'} successfully. New quantity: ${newQty}.`,
            data: {
                transaction_id: txnResult.insertId,
                product_id: productId,
                product_name: product.product_name,
                transaction_type: type,
                quantity,
                previous_quantity: previousQty,
                new_quantity: newQty
            }
        });
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

/**
 * POST /api/stock/in
 * Increases product stock when new items arrive.
 */
const stockIn = asyncHandler(async (req, res) => {
    return processStockMovement(req, res, 'IN');
});

/**
 * POST /api/stock/out
 * Decreases product stock when items are sold or issued (prevents negative stock).
 */
const stockOut = asyncHandler(async (req, res) => {
    return processStockMovement(req, res, 'OUT');
});

module.exports = {
    getTransactions,
    stockIn,
    stockOut
};
