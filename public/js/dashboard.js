/**
 * Dashboard & Alerts Module
 * Renders KPI summary cards, Chart.js visualizations, recent stock movements,
 * and low-stock / out-of-stock notifications.
 */
const DashboardModule = (() => {
    let categoryChartInstance = null;
    let healthChartInstance = null;

    async function load() {
        try {
            const res = await IMS.apiRequest('/api/dashboard');
            const { summary, alerts, recent_transactions, category_distribution } = res.data;

            renderKPIs(summary);
            renderAlertNotifications(summary, alerts);
            renderRecentTransactions(recent_transactions);
            renderPriorityAlerts(alerts);
            renderCharts(category_distribution, summary);
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    function renderKPIs(summary) {
        document.getElementById('kpiTotalProducts').textContent = Number(summary.total_products || 0);
        document.getElementById('kpiTotalStock').textContent = Number(summary.total_available_stock || 0).toLocaleString('en-IN');
        document.getElementById('kpiLowStock').textContent = Number(summary.low_stock_count || 0);
        document.getElementById('kpiOutOfStock').textContent = Number(summary.out_of_stock_count || 0);
        document.getElementById('kpiInventoryValue').textContent = IMS.formatCurrency(summary.total_inventory_value || 0);
    }

    function renderAlertNotifications(summary, alerts) {
        const lowCount = Number(summary.low_stock_count || 0);
        const outCount = Number(summary.out_of_stock_count || 0);
        const totalAlerts = lowCount + outCount;

        // Sidebar and navbar bell badges
        const sidebarBadge = document.getElementById('sidebarAlertBadge');
        const navDot = document.getElementById('navAlertDot');

        if (totalAlerts > 0) {
            sidebarBadge.textContent = totalAlerts;
            sidebarBadge.classList.remove('d-none');
            navDot.textContent = totalAlerts;
            navDot.classList.remove('d-none');
        } else {
            sidebarBadge.classList.add('d-none');
            navDot.classList.add('d-none');
        }

        // Dashboard top alert banner
        const banner = document.getElementById('dashboardAlertBanner');
        const bannerText = document.getElementById('dashboardAlertBannerText');

        if (totalAlerts > 0) {
            const parts = [];
            if (outCount > 0) parts.push(`${outCount} out-of-stock product(s)`);
            if (lowCount > 0) parts.push(`${lowCount} low-stock product(s)`);
            bannerText.textContent = `Attention needed: ${parts.join(' and ')} require restocking.`;
            banner.classList.remove('d-none');
            banner.classList.add('d-flex');
        } else {
            banner.classList.add('d-none');
            banner.classList.remove('d-flex');
        }

        // Navbar dropdown alert list
        const navList = document.getElementById('navAlertList');
        if (!alerts || alerts.length === 0) {
            navList.innerHTML = '<div class="text-success py-2"><i class="fa-solid fa-check-circle me-1"></i>All stock levels look healthy!</div>';
            return;
        }

        navList.innerHTML = alerts.slice(0, 5).map((item) => {
            const isOut = Number(item.available_quantity) === 0;
            return `
                <div class="d-flex justify-content-between align-items-center py-1 border-bottom">
                    <div class="text-truncate me-2" style="max-width: 195px;" title="${IMS.escapeHtml(item.product_name)}">
                        <span class="fw-semibold text-dark">${IMS.escapeHtml(item.product_name)}</span>
                    </div>
                    <span class="badge ${isOut ? 'bg-danger' : 'bg-warning text-dark'}">
                        ${isOut ? 'Out (0)' : `Low (${item.available_quantity})`}
                    </span>
                </div>
            `;
        }).join('');
    }

    function renderRecentTransactions(transactions) {
        const tbody = document.getElementById('dashboardRecentTxnsBody');
        if (!transactions || transactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No recent stock transactions found.</td></tr>';
            return;
        }

        tbody.innerHTML = transactions.map((txn) => {
            const isIn = txn.transaction_type === 'IN';
            const badge = isIn
                ? '<span class="badge bg-success-subtle text-success border border-success-subtle">IN</span>'
                : '<span class="badge bg-danger-subtle text-danger border border-danger-subtle">OUT</span>';

            return `
                <tr>
                    <td class="fw-medium">${IMS.escapeHtml(txn.product_name)}</td>
                    <td>${badge}</td>
                    <td class="fw-bold ${isIn ? 'text-success' : 'text-danger'}">
                        ${isIn ? '+' : '-'}${txn.quantity}
                    </td>
                    <td>${txn.new_quantity}</td>
                    <td class="text-muted small">${IMS.formatDate(txn.transaction_date)}</td>
                </tr>
            `;
        }).join('');
    }

    function renderPriorityAlerts(alerts) {
        const tbody = document.getElementById('dashboardAlertsBody');
        if (!alerts || alerts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-success py-3">No low-stock items right now!</td></tr>';
            return;
        }

        tbody.innerHTML = alerts.slice(0, 6).map((item) => `
            <tr>
                <td class="fw-medium">${IMS.escapeHtml(item.product_name)}</td>
                <td><strong>${item.available_quantity}</strong> / ${item.minimum_stock_level}</td>
                <td>${IMS.renderStockBadge(item.available_quantity, item.minimum_stock_level)}</td>
                <td>
                    <button type="button" class="btn btn-sm btn-outline-success py-0 px-2 quick-restock-btn"
                            data-id="${item.product_id}"
                            data-name="${IMS.escapeHtml(item.product_name)}"
                            data-qty="${item.available_quantity}">
                        Restock
                    </button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.quick-restock-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                StockModule.openQuickAdjust(
                    Number(btn.dataset.id),
                    btn.dataset.name,
                    Number(btn.dataset.qty),
                    'IN'
                );
            });
        });
    }

    function renderCharts(categoryStats, summary) {
        if (typeof Chart === 'undefined') return;

        // 1. Stock Units by Category (Bar Chart)
        const catCtx = document.getElementById('categoryStockChart').getContext('2d');
        const labels = categoryStats.map((c) => c.category_name);
        const units = categoryStats.map((c) => Number(c.total_units || 0));

        if (categoryChartInstance) categoryChartInstance.destroy();
        categoryChartInstance = new Chart(catCtx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Available Units',
                    data: units,
                    backgroundColor: '#0f2942',
                    borderRadius: 6,
                    maxBarThickness: 44
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });

        // 2. Inventory Health Breakdown (Doughnut Chart)
        const healthCtx = document.getElementById('stockHealthChart').getContext('2d');
        const healthy = Number(summary.healthy_stock_count || 0);
        const low = Number(summary.low_stock_count || 0);
        const out = Number(summary.out_of_stock_count || 0);

        if (healthChartInstance) healthChartInstance.destroy();
        healthChartInstance = new Chart(healthCtx, {
            type: 'doughnut',
            data: {
                labels: ['In Stock', 'Low Stock', 'Out of Stock'],
                datasets: [{
                    data: [healthy, low, out],
                    backgroundColor: ['#16a34a', '#f59e0b', '#dc2626'],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '64%',
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    async function loadAlertsPage() {
        const tbody = document.getElementById('alertsTableBody');
        try {
            const res = await IMS.apiRequest('/api/products/alerts');
            const rows = res.data;

            if (rows.length === 0) {
                tbody.innerHTML = '<tr><td colspan="8" class="text-center text-success py-4"><i class="fa-solid fa-circle-check me-2"></i>All products are adequately stocked!</td></tr>';
                return;
            }

            tbody.innerHTML = rows.map((p) => {
                const isOut = Number(p.available_quantity) === 0;
                return `
                    <tr class="${isOut ? 'row-out-of-stock' : 'row-low-stock'}">
                        <td>#${p.product_id}</td>
                        <td class="fw-semibold">${IMS.escapeHtml(p.product_name)}</td>
                        <td>${IMS.escapeHtml(p.category_name)}</td>
                        <td>
                            <div>${IMS.escapeHtml(p.supplier_name)}</div>
                            <small class="text-muted">${IMS.escapeHtml(p.supplier_phone || '')}</small>
                        </td>
                        <td class="fw-bold ${isOut ? 'text-danger' : 'text-warning-emphasis'}">${p.available_quantity}</td>
                        <td>${p.minimum_stock_level}</td>
                        <td>${IMS.renderStockBadge(p.available_quantity, p.minimum_stock_level)}</td>
                        <td class="text-end">
                            <button class="btn btn-sm btn-ims-accent alert-restock-btn"
                                    data-id="${p.product_id}"
                                    data-name="${IMS.escapeHtml(p.product_name)}"
                                    data-qty="${p.available_quantity}">
                                <i class="fa-solid fa-plus me-1"></i>Restock
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            tbody.querySelectorAll('.alert-restock-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    StockModule.openQuickAdjust(
                        Number(btn.dataset.id),
                        btn.dataset.name,
                        Number(btn.dataset.qty),
                        'IN'
                    );
                });
            });
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function init() {
        document.getElementById('bannerGoAlertsBtn').addEventListener('click', () => App.navigate('alerts'));
        document.getElementById('viewAllAlertsLink').addEventListener('click', (e) => {
            e.preventDefault();
            App.navigate('alerts');
        });
        document.getElementById('refreshAlertsBtn').addEventListener('click', loadAlertsPage);
    }

    return { init, load, loadAlertsPage };
})();
