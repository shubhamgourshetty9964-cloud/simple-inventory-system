const { pool } = require('../config/db');
const { asyncHandler, escapeCsvField } = require('../utils/validators');

const REPORT_CONFIG = {
    current_inventory: {
        title: 'Current Inventory Report',
        filename: 'current_inventory_report.csv',
        columns: [
            { key: 'product_id', label: 'Product ID' },
            { key: 'product_name', label: 'Product Name' },
            { key: 'category_name', label: 'Category' },
            { key: 'supplier_name', label: 'Supplier' },
            { key: 'purchase_price', label: 'Purchase Price' },
            { key: 'selling_price', label: 'Selling Price' },
            { key: 'available_quantity', label: 'Available Qty' },
            { key: 'minimum_stock_level', label: 'Min Stock Level' },
            { key: 'stock_value', label: 'Stock Value (Cost)' },
            { key: 'stock_status', label: 'Status' }
        ],
        sql: `
            SELECT
                p.product_id,
                p.product_name,
                c.category_name,
                s.supplier_name,
                p.purchase_price,
                p.selling_price,
                p.available_quantity,
                p.minimum_stock_level,
                ROUND(p.available_quantity * p.purchase_price, 2) AS stock_value,
                CASE
                    WHEN p.available_quantity = 0 THEN 'Out of Stock'
                    WHEN p.available_quantity <= p.minimum_stock_level THEN 'Low Stock'
                    ELSE 'In Stock'
                END AS stock_status
            FROM products p
            INNER JOIN categories c ON c.category_id = p.category_id
            INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
            ORDER BY p.product_id ASC
        `
    },
    low_stock: {
        title: 'Low-Stock Products Report',
        filename: 'low_stock_report.csv',
        columns: [
            { key: 'product_id', label: 'Product ID' },
            { key: 'product_name', label: 'Product Name' },
            { key: 'category_name', label: 'Category' },
            { key: 'supplier_name', label: 'Supplier' },
            { key: 'supplier_phone', label: 'Supplier Phone' },
            { key: 'available_quantity', label: 'Available Qty' },
            { key: 'minimum_stock_level', label: 'Min Stock Level' },
            { key: 'shortfall', label: 'Units Below Min' }
        ],
        sql: `
            SELECT
                p.product_id,
                p.product_name,
                c.category_name,
                s.supplier_name,
                s.phone AS supplier_phone,
                p.available_quantity,
                p.minimum_stock_level,
                (p.minimum_stock_level - p.available_quantity) AS shortfall
            FROM products p
            INNER JOIN categories c ON c.category_id = p.category_id
            INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
            WHERE p.available_quantity > 0 AND p.available_quantity <= p.minimum_stock_level
            ORDER BY p.available_quantity ASC, p.product_name ASC
        `
    },
    out_of_stock: {
        title: 'Out-of-Stock Products Report',
        filename: 'out_of_stock_report.csv',
        columns: [
            { key: 'product_id', label: 'Product ID' },
            { key: 'product_name', label: 'Product Name' },
            { key: 'category_name', label: 'Category' },
            { key: 'supplier_name', label: 'Supplier' },
            { key: 'supplier_phone', label: 'Supplier Phone' },
            { key: 'purchase_price', label: 'Purchase Price' },
            { key: 'minimum_stock_level', label: 'Recommended Min Stock' }
        ],
        sql: `
            SELECT
                p.product_id,
                p.product_name,
                c.category_name,
                s.supplier_name,
                s.phone AS supplier_phone,
                p.purchase_price,
                p.minimum_stock_level
            FROM products p
            INNER JOIN categories c ON c.category_id = p.category_id
            INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
            WHERE p.available_quantity = 0
            ORDER BY p.product_name ASC
        `
    },
    stock_in: {
        title: 'Stock-In Transactions Report',
        filename: 'stock_in_transactions_report.csv',
        columns: [
            { key: 'transaction_id', label: 'Transaction ID' },
            { key: 'product_id', label: 'Product ID' },
            { key: 'product_name', label: 'Product Name' },
            { key: 'quantity', label: 'Qty Added' },
            { key: 'previous_quantity', label: 'Previous Qty' },
            { key: 'new_quantity', label: 'New Qty' },
            { key: 'reference_note', label: 'Reference Note' },
            { key: 'performed_by', label: 'Recorded By' },
            { key: 'transaction_date', label: 'Date & Time' }
        ],
        sql: `
            SELECT
                st.transaction_id,
                st.product_id,
                p.product_name,
                st.quantity,
                st.previous_quantity,
                st.new_quantity,
                COALESCE(st.reference_note, '') AS reference_note,
                COALESCE(u.username, 'system') AS performed_by,
                DATE_FORMAT(st.transaction_date, '%Y-%m-%d %H:%i:%s') AS transaction_date
            FROM stock_transactions st
            INNER JOIN products p ON p.product_id = st.product_id
            LEFT JOIN users u ON u.user_id = st.user_id
            WHERE st.transaction_type = 'IN'
            ORDER BY st.transaction_date DESC, st.transaction_id DESC
        `
    },
    stock_out: {
        title: 'Stock-Out Transactions Report',
        filename: 'stock_out_transactions_report.csv',
        columns: [
            { key: 'transaction_id', label: 'Transaction ID' },
            { key: 'product_id', label: 'Product ID' },
            { key: 'product_name', label: 'Product Name' },
            { key: 'quantity', label: 'Qty Issued' },
            { key: 'previous_quantity', label: 'Previous Qty' },
            { key: 'new_quantity', label: 'New Qty' },
            { key: 'reference_note', label: 'Reference Note' },
            { key: 'performed_by', label: 'Recorded By' },
            { key: 'transaction_date', label: 'Date & Time' }
        ],
        sql: `
            SELECT
                st.transaction_id,
                st.product_id,
                p.product_name,
                st.quantity,
                st.previous_quantity,
                st.new_quantity,
                COALESCE(st.reference_note, '') AS reference_note,
                COALESCE(u.username, 'system') AS performed_by,
                DATE_FORMAT(st.transaction_date, '%Y-%m-%d %H:%i:%s') AS transaction_date
            FROM stock_transactions st
            INNER JOIN products p ON p.product_id = st.product_id
            LEFT JOIN users u ON u.user_id = st.user_id
            WHERE st.transaction_type = 'OUT'
            ORDER BY st.transaction_date DESC, st.transaction_id DESC
        `
    }
};

/**
 * GET /api/reports?type=current_inventory|low_stock|out_of_stock|stock_in|stock_out
 * Returns report data as JSON for on-screen preview.
 */
const getReport = asyncHandler(async (req, res) => {
    const type = req.query.type || 'current_inventory';
    const config = REPORT_CONFIG[type];

    if (!config) {
        return res.status(400).json({
            success: false,
            message: 'Invalid report type requested.'
        });
    }

    const [rows] = await pool.execute(config.sql);

    res.json({
        success: true,
        data: {
            type,
            title: config.title,
            columns: config.columns,
            rows,
            total_records: rows.length,
            generated_at: new Date().toISOString()
        }
    });
});

/**
 * GET /api/reports/export?type=...
 * Streams the selected report as a downloadable CSV file.
 */
const exportReportCsv = asyncHandler(async (req, res) => {
    const type = req.query.type || 'current_inventory';
    const config = REPORT_CONFIG[type];

    if (!config) {
        return res.status(400).json({
            success: false,
            message: 'Invalid report type requested.'
        });
    }

    const [rows] = await pool.execute(config.sql);

    const headerLine = config.columns.map((col) => escapeCsvField(col.label)).join(',');
    const dataLines = rows.map((row) =>
        config.columns.map((col) => escapeCsvField(row[col.key])).join(',')
    );

    // Prepend UTF-8 BOM so Excel opens special characters cleanly
    const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${config.filename}"`);
    res.send(csvContent);
});

module.exports = {
    getReport,
    exportReportCsv
};
