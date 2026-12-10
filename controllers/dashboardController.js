const { pool } = require('../config/db');
const { asyncHandler } = require('../utils/validators');

/**
 * GET /api/dashboard
 * Aggregates summary KPIs, low-stock alerts, recent transactions,
 * and chart datasets for the main admin dashboard.
 */
const getDashboardData = asyncHandler(async (req, res) => {
    const [summaryRows] = await pool.execute(`
        SELECT
            COUNT(*) AS total_products,
            COALESCE(SUM(available_quantity), 0) AS total_available_stock,
            COALESCE(SUM(CASE WHEN available_quantity > 0 AND available_quantity <= minimum_stock_level THEN 1 ELSE 0 END), 0) AS low_stock_count,
            COALESCE(SUM(CASE WHEN available_quantity = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_count,
            COALESCE(SUM(CASE WHEN available_quantity > minimum_stock_level THEN 1 ELSE 0 END), 0) AS healthy_stock_count,
            COALESCE(SUM(available_quantity * purchase_price), 0) AS total_inventory_value,
            COALESCE(SUM(available_quantity * selling_price), 0) AS total_retail_value
        FROM products
    `);

    const [alertRows] = await pool.execute(`
        SELECT
            p.product_id,
            p.product_name,
            p.available_quantity,
            p.minimum_stock_level,
            c.category_name,
            s.supplier_name,
            CASE
                WHEN p.available_quantity = 0 THEN 'OUT_OF_STOCK'
                ELSE 'LOW_STOCK'
            END AS alert_level
        FROM products p
        INNER JOIN categories c ON c.category_id = p.category_id
        INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
        WHERE p.available_quantity <= p.minimum_stock_level
        ORDER BY p.available_quantity ASC, p.product_name ASC
        LIMIT 8
    `);

    const [recentTransactions] = await pool.execute(`
        SELECT
            st.transaction_id,
            st.product_id,
            p.product_name,
            st.transaction_type,
            st.quantity,
            st.previous_quantity,
            st.new_quantity,
            st.reference_note,
            st.transaction_date,
            COALESCE(u.username, 'system') AS performed_by
        FROM stock_transactions st
        INNER JOIN products p ON p.product_id = st.product_id
        LEFT JOIN users u ON u.user_id = st.user_id
        ORDER BY st.transaction_date DESC, st.transaction_id DESC
        LIMIT 8
    `);

    const [categoryStats] = await pool.execute(`
        SELECT
            c.category_name,
            COUNT(p.product_id) AS product_count,
            COALESCE(SUM(p.available_quantity), 0) AS total_units,
            COALESCE(SUM(p.available_quantity * p.purchase_price), 0) AS inventory_value
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.category_id
        GROUP BY c.category_id, c.category_name
        ORDER BY total_units DESC, c.category_name ASC
    `);

    const [movementTotals] = await pool.execute(`
        SELECT
            COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN quantity ELSE 0 END), 0) AS total_stock_in,
            COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN quantity ELSE 0 END), 0) AS total_stock_out
        FROM stock_transactions
    `);

    res.json({
        success: true,
        data: {
            summary: summaryRows[0],
            alerts: alertRows,
            recent_transactions: recentTransactions,
            category_distribution: categoryStats,
            movement_totals: movementTotals[0]
        }
    });
});

module.exports = { getDashboardData };
