-- ============================================================================
-- Simple Inventory Management System - Sample Seed Data
-- Note: Default user accounts ('admin' / 'admin123' and 'staff' / 'staff123')
-- are created securely with bcrypt hashes via `npm run setup-db` or on first
-- server startup.
-- ============================================================================

USE inventory_db;

-- ----------------------------------------------------------------------------
-- Sample Categories
-- ----------------------------------------------------------------------------
INSERT INTO categories (category_name, description) VALUES
('Electronics', 'Computers, monitors, printers, and electronic hardware'),
('Accessories', 'Keyboards, mice, cables, hubs, and computer peripherals'),
('Networking', 'Routers, switches, Ethernet cables, and Wi-Fi adapters'),
('Office Supplies', 'Paper reams, pens, folders, and daily stationery'),
('Furniture', 'Ergonomic chairs, desks, and storage cabinets');

-- ----------------------------------------------------------------------------
-- Sample Suppliers
-- ----------------------------------------------------------------------------
INSERT INTO suppliers (supplier_name, contact_person, phone, email, address) VALUES
('Apex Tech Distributors', 'Rohan Sharma', '+91-9820112233', 'sales@apextech.example.com', 'Plot 14, MIDC Industrial Estate, Pune'),
('Global Peripherals Ltd', 'Ananya Verma', '+91-9811223344', 'orders@globalperipherals.example.com', '42 Nehru Place, New Delhi'),
('Metro Office Mart', 'Vikram Nair', '+91-9765432100', 'support@metrooffice.example.com', '88 MG Road, Bengaluru'),
('Prime Workspace Co', 'Sneha Kulkarni', '+91-9890556677', 'hello@primeworkspace.example.com', '21 Linking Road, Mumbai');

-- ----------------------------------------------------------------------------
-- Sample Products (includes Healthy, Low-Stock, and Out-of-Stock items)
-- ----------------------------------------------------------------------------
INSERT INTO products (
    product_name, category_id, supplier_id, description,
    purchase_price, selling_price, available_quantity, minimum_stock_level
) VALUES
('Dell 24" Full HD Monitor', 1, 1, 'IPS LED monitor with HDMI and DisplayPort', 10500.00, 12999.00, 18, 5),
('HP LaserJet Pro Printer', 1, 1, 'Monochrome wireless laser printer', 14200.00, 16800.00, 3, 5),
('Logitech Wireless Mouse M235', 2, 2, 'Compact optical wireless mouse with USB receiver', 520.00, 799.00, 42, 10),
('Mechanical USB Keyboard', 2, 2, 'Backlit tactile keyboard for office and lab use', 1650.00, 2299.00, 4, 8),
('USB-C 7-in-1 Multiport Hub', 2, 2, 'HDMI, 3x USB 3.0, SD/TF card reader, PD pass-through', 1100.00, 1599.00, 0, 6),
('TP-Link Gigabit 8-Port Switch', 3, 1, 'Unmanaged desktop Ethernet switch', 1450.00, 1950.00, 14, 4),
('Cat6 Ethernet Patch Cable 5m', 3, 2, 'High-speed shielded RJ45 network cable', 180.00, 299.00, 5, 10),
('Dual-Band Wi-Fi 6 Router', 3, 1, 'AX1800 wireless router for small offices', 3400.00, 4499.00, 0, 4),
('A4 Copier Paper (500 Sheets)', 4, 3, '80 GSM bright white multipurpose printing paper', 240.00, 320.00, 65, 15),
('Whiteboard Marker Pack (4 Colors)', 4, 3, 'Low-odor erasable whiteboard markers', 95.00, 150.00, 9, 12),
('Ergonomic Mesh Office Chair', 5, 4, 'Adjustable lumbar support and breathable mesh back', 5800.00, 7499.00, 11, 3),
('Compact Computer Workstation Desk', 5, 4, 'Engineered wood desk with cable grommet', 4500.00, 5999.00, 2, 3);

-- ----------------------------------------------------------------------------
-- Sample Stock Transactions (Historical IN and OUT movements)
-- ----------------------------------------------------------------------------
INSERT INTO stock_transactions (
    product_id, user_id, transaction_type, quantity,
    previous_quantity, new_quantity, reference_note, transaction_date
) VALUES
(1, NULL, 'IN', 20, 0, 20, 'Initial opening stock delivery (PO-1001)', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(1, NULL, 'OUT', 2, 20, 18, 'Issued to Accounts Department', DATE_SUB(NOW(), INTERVAL 6 DAY)),
(2, NULL, 'IN', 6, 0, 6, 'Supplier shipment received (PO-1002)', DATE_SUB(NOW(), INTERVAL 9 DAY)),
(2, NULL, 'OUT', 3, 6, 3, 'Sold to Sunrise Academy', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(3, NULL, 'IN', 50, 0, 50, 'Bulk peripheral restock (PO-1003)', DATE_SUB(NOW(), INTERVAL 8 DAY)),
(3, NULL, 'OUT', 8, 50, 42, 'Counter retail sales', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(5, NULL, 'IN', 10, 0, 10, 'Initial stock arrival (PO-1004)', DATE_SUB(NOW(), INTERVAL 7 DAY)),
(5, NULL, 'OUT', 10, 10, 0, 'Fulfilled corporate order #ORD-442', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(9, NULL, 'IN', 80, 0, 80, 'Monthly stationery replenishment', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(9, NULL, 'OUT', 15, 80, 65, 'Office supply distribution', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(11, NULL, 'IN', 12, 0, 12, 'Furniture batch arrival (PO-1008)', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(11, NULL, 'OUT', 1, 12, 11, 'Delivered to Manager Cabin', DATE_SUB(NOW(), INTERVAL 12 HOUR));
