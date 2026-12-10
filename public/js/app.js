/**
 * Main Application Shell Controller (index.html)
 * Verifies user session, manages sidebar navigation, logout, and data refreshes.
 */
const App = (() => {
    const SECTION_TITLES = {
        dashboard: 'Dashboard',
        products: 'Product Management',
        stock: 'Stock Management',
        categories: 'Category Management',
        suppliers: 'Supplier Management',
        alerts: 'Low Stock Alerts',
        reports: 'Inventory Reports'
    };

    let currentSection = 'dashboard';

    async function verifySession() {
        try {
            const res = await IMS.apiRequest('/api/auth/me');
            const user = res.user;
            const displayName = user.full_name || user.username;
            document.getElementById('userDisplayName').textContent = displayName;
            document.getElementById('userRoleBadge').textContent = user.role;
            document.getElementById('userAvatar').textContent = displayName.charAt(0).toUpperCase();
            return true;
        } catch (_) {
            return false;
        }
    }

    function closeMobileSidebar() {
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('sidebarBackdrop').classList.remove('show');
    }

    async function navigate(section) {
        if (!SECTION_TITLES[section]) return;
        currentSection = section;

        // Update active section visibility
        document.querySelectorAll('.app-section').forEach((el) => {
            el.classList.toggle('active', el.id === `section-${section}`);
        });

        // Update sidebar active state
        document.querySelectorAll('.sidebar-link').forEach((link) => {
            link.classList.toggle('active', link.dataset.section === section);
        });

        document.getElementById('pageTitle').textContent = SECTION_TITLES[section];
        closeMobileSidebar();

        await loadActiveSection();
    }

    async function loadActiveSection() {
        switch (currentSection) {
            case 'dashboard':
                await DashboardModule.load();
                break;
            case 'products':
                await ProductsModule.loadDropdownOptions();
                await ProductsModule.load();
                break;
            case 'stock':
                await StockModule.load();
                break;
            case 'categories':
                await CategoriesModule.load();
                break;
            case 'suppliers':
                await SuppliersModule.load();
                break;
            case 'alerts':
                await DashboardModule.loadAlertsPage();
                break;
            case 'reports':
                await ReportsModule.load();
                break;
        }
    }

    async function refreshAllData() {
        await DashboardModule.load();
        if (currentSection !== 'dashboard') {
            await loadActiveSection();
        }
    }

    async function handleLogout() {
        try {
            await IMS.apiRequest('/api/auth/logout', { method: 'POST' });
        } catch (_) {
            // Redirect regardless
        } finally {
            window.location.href = '/login.html';
        }
    }

    async function init() {
        const authenticated = await verifySession();
        if (!authenticated) return;

        // Initialize feature modules
        DashboardModule.init();
        ProductsModule.init();
        CategoriesModule.init();
        SuppliersModule.init();
        StockModule.init();
        ReportsModule.init();

        // Sidebar navigation clicks
        document.querySelectorAll('.sidebar-link').forEach((link) => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navigate(link.dataset.section);
            });
        });

        // Quick jump buttons (e.g., from Dashboard cards)
        document.querySelectorAll('[data-jump-section]').forEach((btn) => {
            btn.addEventListener('click', () => navigate(btn.dataset.jumpSection));
        });

        // Mobile sidebar drawer toggles
        document.getElementById('sidebarToggleBtn').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
            document.getElementById('sidebarBackdrop').classList.toggle('show');
        });
        document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

        // Logout button
        document.getElementById('logoutBtn').addEventListener('click', handleLogout);

        // Initial data load
        await DashboardModule.load();
    }

    return { init, navigate, refreshAllData };
})();

document.addEventListener('DOMContentLoaded', App.init);
