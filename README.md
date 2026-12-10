# Simple Inventory Management System

A full-stack, beginner-friendly web-based **Inventory Management System** designed for small businesses, retail shops, and organizations to manage products, suppliers, categories, stock movements, low-stock alerts, and CSV reports.

- **GitHub Repository:** [https://github.com/shubhamgourshetty9964-cloud/simple-inventory-system](https://github.com/shubhamgourshetty9964-cloud/simple-inventory-system)
- **Local App URL:** `http://localhost:3000` (when running locally)
- **24/7 Live Demo URL:** *Not deployed yet — see [24/7 Cloud Deployment](#247-cloud-deployment-always-running-link) below to host on Render / Railway.*

---

## Project Overview

Small shops and organizations often rely on manual registers or error-prone spreadsheets to track stock. This web application provides a centralized, secure, and responsive admin dashboard backed by a relational **MySQL** database and a modular **Node.js + Express** REST API.

Key problems solved:
- Real-time visibility into available inventory and total stock valuation.
- Atomic **Stock-In** and **Stock-Out** updates with automatic negative-stock prevention.
- Proactive **Low-Stock** and **Out-of-Stock** alerts with one-click restock actions.
- Instant **CSV report exports** for audits and presentations.

---

## Features

- **User Authentication & Session Management**
  - Secure login and staff registration using `bcryptjs` password hashing.
  - Server-side session cookies (`express-session`) protecting all pages and API endpoints.
- **Interactive Admin Dashboard**
  - Summary KPI cards: Total Products, Available Stock, Low-Stock Items, Out-of-Stock Items, and Total Inventory Value.
  - Interactive **Chart.js** visualizations (Stock Units by Category & Inventory Health Breakdown).
  - Recent stock transactions and priority reorder list.
- **Product Management (CRUD)**
  - Add, view, edit, and delete products with purchase price, selling price, minimum stock threshold, category, and supplier.
  - Live search by Product Name or Product ID, plus filtering by Category and Stock Status.
- **Stock Management**
  - Dedicated Stock-In (receive inventory) and Stock-Out (issue/sale) workflows.
  - Row-locked MySQL transactions (`FOR UPDATE`) and `CHECK` constraints prevent negative stock.
  - Full audit trail in `stock_transactions` with user attribution and reference notes.
- **Category & Supplier Management**
  - Full CRUD for categories and suppliers.
  - Referential integrity checks prevent deleting categories or suppliers linked to active products.
  - One-click filtering to view all products inside a specific category.
- **Low-Stock & Out-of-Stock Alerts**
  - Top-bar notification bell, dashboard alert banner, and dedicated Alerts view.
  - Quick Restock modal directly from alert rows.
- **Reports & CSV Export**
  - On-screen preview and downloadable `.csv` export for:
    1. Current Inventory
    2. Low-Stock Products
    3. Out-of-Stock Products
    4. Stock-In Transactions
    5. Stock-Out Transactions

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+) |
| **UI Framework** | Bootstrap 5.3, Font Awesome 6, Chart.js 4 |
| **Backend** | Node.js, Express.js |
| **Database** | MySQL 8.0+ (`mysql2/promise` with prepared statements) |
| **Security** | `bcryptjs`, `express-session`, parameterized queries, input validation |
| **Version Control** | Git & GitHub |

---

## System Architecture & Communication Flow

1. **Presentation Layer (`public/`)**: Responsive Bootstrap 5 UI served as static HTML/CSS/JS. JavaScript modules communicate with the backend via `fetch()` JSON requests (`public/js/api.js`).
2. **Application & API Layer (`server.js`, `routes/`, `controllers/`, `middleware/`)**: Express handles session authentication (`requireAuth`), validates request inputs (`utils/validators.js`), and delegates business logic to modular controllers.
3. **Data Layer (`config/db.js`, `database/`)**: Controllers execute parameterized SQL queries and atomic transactions against MySQL via a `mysql2/promise` connection pool.

```mermaid
erDiagram
    USERS ||--o{ STOCK_TRANSACTIONS : records
    CATEGORIES ||--o{ PRODUCTS : classifies
    SUPPLIERS ||--o{ PRODUCTS : supplies
    PRODUCTS ||--o{ STOCK_TRANSACTIONS : tracks
```

---

## Project Folder Structure

```text
simple-inventory-system/
├── config/
│   └── db.js                  # MySQL connection pool & first-run user bootstrap
├── controllers/
│   ├── authController.js      # Login, register, logout, session profile
│   ├── categoryController.js  # Category CRUD & usage protection
│   ├── dashboardController.js # KPIs, charts, alerts, recent activity
│   ├── productController.js   # Product CRUD, search, filter, alerts
│   ├── reportController.js    # Report JSON preview & CSV export
│   ├── stockController.js     # Atomic Stock-In / Stock-Out & history
│   └── supplierController.js  # Supplier CRUD & search
├── database/
│   ├── schema.sql             # Database & 5-table relational schema
│   ├── seed.sql               # Sample categories, suppliers, products, transactions
│   └── setup.js               # Automated Node.js setup script
├── middleware/
│   └── auth.js                # Session authentication guard
├── public/
│   ├── css/style.css          # Custom theme & responsive dashboard styles
│   ├── js/                    # Modular frontend JS controllers
│   ├── index.html             # Admin dashboard shell
│   └── login.html             # Login & staff registration page
├── routes/                    # Express route definitions
├── utils/
│   └── validators.js          # Input sanitizers, numeric checks, CSV escaping
├── .env.example               # Sample environment configuration
├── .gitignore
├── package.json
├── README.md
└── server.js                  # Express app entry point
```

---

## Installation & Setup Instructions

### Prerequisites
- **Node.js** (v18 or later recommended) & **npm**
- **MySQL Server** (v8.0+ or MariaDB via XAMPP/MySQL Installer)
- **Git**

### 1. Clone the Repository
```bash
git clone https://github.com/shubhamgourshetty9964-cloud/simple-inventory-system.git
cd simple-inventory-system
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and update your MySQL credentials:
```bash
cp .env.example .env
```
Edit `.env`:
```env
PORT=3000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=inventory_db
SESSION_SECRET=replace_with_a_strong_random_secret
```

### 4. Database Setup

**Option A: Automated Setup (Recommended)**
Run the built-in setup script to create `inventory_db`, apply `schema.sql`, insert sample inventory data from `seed.sql`, and create the default demo user accounts:
```bash
npm run setup-db
```

**Option B: Manual SQL Import (MySQL Workbench / phpMyAdmin / CLI)**
1. Import and execute `database/schema.sql`.
2. Import and execute `database/seed.sql`.
3. Start the server (`npm start`) — default user accounts will be created automatically on first boot if the `users` table is empty.

### 5. Run the Application
```bash
# Production start
npm start

# Development mode (auto-restart with nodemon)
npm run dev
```
Open your browser and visit: `http://localhost:3000`

### Demo Login Credentials
| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` |
| **Staff** | `staff` | `staff123` |

---

## 24/7 Cloud Deployment (Always-Running Link)

> **Note:** GitHub (and GitHub Pages) only hosts static files and source code—it cannot run a Node.js backend or MySQL database. To get a permanent, always-running public URL, deploy this repository to a cloud host with a hosted MySQL database:

### Option A: Deploy on Vercel (Connected to GitHub)
This repo includes [vercel.json](vercel.json), [api/index.js](api/index.js), and MySQL-backed sessions (`express-mysql-session`) so it works out of the box on Vercel:
1. **Create a Cloud MySQL Database** (e.g., free tier on [TiDB Cloud](https://tidbcloud.com/) or [Aiven](https://aiven.io/)).
2. **Import the Schema & Sample Data** by executing `database/schema.sql` and `database/seed.sql` in your cloud MySQL SQL editor (or running `npm run setup-db` with your cloud DB values in `.env`).
3. **Import into [Vercel](https://vercel.com/new):**
   - Click **Add New -> Project** and import `shubhamgourshetty9964-cloud/simple-inventory-system` from GitHub.
   - Leave **Framework Preset** as **Other** (root directory `.`).
   - Add **Environment Variables**:
     - `NODE_ENV=production`
     - `DB_HOST=<your-cloud-mysql-host>`
     - `DB_PORT=<your-cloud-mysql-port>`
     - `DB_USER=<your-cloud-mysql-user>`
     - `DB_PASSWORD=<your-cloud-mysql-password>`
     - `DB_NAME=inventory_db`
     - `DB_SSL=true`
     - `SESSION_SECRET=<long-random-secret>`
   - Click **Deploy** to get your live `https://<your-project>.vercel.app` link.

### Option B: Deploy on Render / Railway
1. Use the same Cloud MySQL database and environment variables above.
2. Connect `shubhamgourshetty9964-cloud/simple-inventory-system` with **Build Command:** `npm install` and **Start Command:** `npm start`.

---

## Screenshots

> Add screenshots of your running application here before submitting or presenting:
>
> - `docs/screenshots/login.png` — Login & Registration Screen
> - `docs/screenshots/dashboard.png` — Main Dashboard with KPI Cards & Charts
> - `docs/screenshots/products.png` — Product Management with Search & Filters
> - `docs/screenshots/stock.png` — Stock-In / Stock-Out & Movement History
> - `docs/screenshots/reports.png` — Inventory Reports & CSV Export

---

## Future Enhancements

- Role-based access control (restricting delete/user-management actions to `admin`).
- Barcode / QR code scanning support for faster Stock-In and Stock-Out.
- Purchase order generation and automated email alerts to suppliers when stock drops below minimum levels.
- Multi-warehouse or multi-branch stock tracking.
- PDF invoice and report export alongside CSV.
