const { pool } = require('../config/db');
const {
    asyncHandler,
    cleanString,
    cleanOptionalString,
    parsePositiveInt
} = require('../utils/validators');

/**
 * GET /api/categories
 * Lists all categories along with product count and total units in each category.
 */
const getAllCategories = asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`
        SELECT
            c.category_id,
            c.category_name,
            c.description,
            c.created_at,
            COUNT(p.product_id) AS product_count,
            COALESCE(SUM(p.available_quantity), 0) AS total_units
        FROM categories c
        LEFT JOIN products p ON p.category_id = c.category_id
        GROUP BY c.category_id
        ORDER BY c.category_name ASC
    `);

    res.json({ success: true, data: rows });
});

/**
 * POST /api/categories
 * Creates a new product category.
 */
const createCategory = asyncHandler(async (req, res) => {
    const categoryName = cleanString(req.body.category_name, 100);
    const description = cleanOptionalString(req.body.description, 255);

    if (!categoryName) {
        return res.status(400).json({
            success: false,
            message: 'Category name is required.'
        });
    }

    const [existing] = await pool.execute(
        'SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) LIMIT 1',
        [categoryName]
    );

    if (existing.length > 0) {
        return res.status(409).json({
            success: false,
            message: 'A category with this name already exists.'
        });
    }

    const [result] = await pool.execute(
        'INSERT INTO categories (category_name, description) VALUES (?, ?)',
        [categoryName, description]
    );

    res.status(201).json({
        success: true,
        message: 'Category added successfully.',
        category_id: result.insertId
    });
});

/**
 * PUT /api/categories/:id
 * Updates an existing category.
 */
const updateCategory = asyncHandler(async (req, res) => {
    const categoryId = parsePositiveInt(req.params.id);
    const categoryName = cleanString(req.body.category_name, 100);
    const description = cleanOptionalString(req.body.description, 255);

    if (!categoryId) {
        return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }
    if (!categoryName) {
        return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const [dup] = await pool.execute(
        'SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND category_id <> ? LIMIT 1',
        [categoryName, categoryId]
    );

    if (dup.length > 0) {
        return res.status(409).json({
            success: false,
            message: 'Another category with this name already exists.'
        });
    }

    const [result] = await pool.execute(
        'UPDATE categories SET category_name = ?, description = ? WHERE category_id = ?',
        [categoryName, description, categoryId]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    res.json({ success: true, message: 'Category updated successfully.' });
});

/**
 * DELETE /api/categories/:id
 * Deletes a category only if no products are assigned to it.
 */
const deleteCategory = asyncHandler(async (req, res) => {
    const categoryId = parsePositiveInt(req.params.id);
    if (!categoryId) {
        return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }

    const [usage] = await pool.execute(
        'SELECT COUNT(*) AS count FROM products WHERE category_id = ?',
        [categoryId]
    );

    if (usage[0].count > 0) {
        return res.status(409).json({
            success: false,
            message: `Cannot delete category because ${usage[0].count} product(s) are assigned to it.`
        });
    }

    const [result] = await pool.execute(
        'DELETE FROM categories WHERE category_id = ?',
        [categoryId]
    );

    if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    res.json({ success: true, message: 'Category deleted successfully.' });
});

module.exports = {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory
};
