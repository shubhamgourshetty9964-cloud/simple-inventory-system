/**
 * Stock Management Module
 * Handles Stock-In, Stock-Out (with negative stock prevention), quick restock modal,
 * and stock movement history filtering.
 */
const StockModule = (() => {
    let productCache = [];

    async function loadProductSelectors() {
        const res = await IMS.apiRequest('/api/products');
        productCache = res.data;

        const optionsHtml = '<option value="">Select a product...</option>' +
            productCache.map((p) =>
                `<option value="${p.product_id}" data-qty="${p.available_quantity}">
                    #${p.product_id} - ${IMS.escapeHtml(p.product_name)} (Qty: ${p.available_quantity})
                </option>`
            ).join('');

        const inSelect = document.getElementById('stockInProduct');
        const outSelect = document.getElementById('stockOutProduct');
        const histSelect = document.getElementById('stockHistoryProductFilter');

        const prevIn = inSelect.value;
        const prevOut = outSelect.value;
        const prevHist = histSelect.value;

        inSelect.innerHTML = optionsHtml;
        outSelect.innerHTML = optionsHtml;
        histSelect.innerHTML = '<option value="">All Products</option>' +
            productCache.map((p) =>
                `<option value="${p.product_id}">#${p.product_id} - ${IMS.escapeHtml(p.product_name)}</option>`
            ).join('');

        if (prevIn) inSelect.value = prevIn;
        if (prevOut) outSelect.value = prevOut;
        if (prevHist) histSelect.value = prevHist;

        updateStockOutHint();
    }

    function updateStockOutHint() {
        const outSelect = document.getElementById('stockOutProduct');
        const qtyInput = document.getElementById('stockOutQty');
        const hint = document.getElementById('stockOutAvailableHint');
        const selectedOption = outSelect.options[outSelect.selectedIndex];

        if (!selectedOption || !selectedOption.value) {
            hint.textContent = 'Select a product to view available stock.';
            hint.className = 'form-text';
            qtyInput.removeAttribute('max');
            return;
        }

        const available = Number(selectedOption.dataset.qty || 0);
        hint.textContent = `Currently available: ${available} unit(s).`;
        hint.className = available === 0 ? 'form-text text-danger fw-semibold' : 'form-text text-muted';
        qtyInput.max = available;
    }

    async function loadTransactions() {
        const tbody = document.getElementById('stockHistoryTableBody');
        const type = document.getElementById('stockHistoryTypeFilter').value;
        const productId = document.getElementById('stockHistoryProductFilter').value;

        const params = new URLSearchParams();
        if (type) params.append('type', type);
        if (productId) params.append('product_id', productId);

        try {
            const res = await IMS.apiRequest(`/api/stock/transactions?${params.toString()}`);
            const rows = res.data;

            if (!rows || rows.length === 0) {
                tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4">No stock transactions recorded yet.</td></tr>';
                return;
            }

            tbody.innerHTML = rows.map((t) => {
                const isIn = t.transaction_type === 'IN';
                return `
                    <tr>
                        <td class="text-muted fw-semibold">#${t.transaction_id}</td>
                        <td class="fw-medium">${IMS.escapeHtml(t.product_name)}</td>
                        <td>
                            <span class="badge ${isIn ? 'bg-success' : 'bg-danger'}">
                                ${isIn ? 'STOCK IN' : 'STOCK OUT'}
                            </span>
                        </td>
                        <td class="fw-bold ${isIn ? 'text-success' : 'text-danger'}">
                            ${isIn ? '+' : '-'}${t.quantity}
                        </td>
                        <td>${t.previous_quantity}</td>
                        <td class="fw-semibold">${t.new_quantity}</td>
                        <td class="text-muted">${IMS.escapeHtml(t.reference_note || '-')}</td>
                        <td><span class="badge bg-light text-dark border">${IMS.escapeHtml(t.performed_by)}</span></td>
                        <td class="small text-muted">${IMS.formatDate(t.transaction_date)}</td>
                    </tr>
                `;
            }).join('');
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="9" class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    async function load() {
        await Promise.all([loadProductSelectors(), loadTransactions()]);
    }

    async function handleStockIn(e) {
        e.preventDefault();
        const payload = {
            product_id: Number(document.getElementById('stockInProduct').value),
            quantity: Number(document.getElementById('stockInQty').value),
            reference_note: document.getElementById('stockInNote').value.trim()
        };

        try {
            const res = await IMS.apiRequest('/api/stock/in', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            document.getElementById('stockInForm').reset();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    async function handleStockOut(e) {
        e.preventDefault();
        const payload = {
            product_id: Number(document.getElementById('stockOutProduct').value),
            quantity: Number(document.getElementById('stockOutQty').value),
            reference_note: document.getElementById('stockOutNote').value.trim()
        };

        try {
            const res = await IMS.apiRequest('/api/stock/out', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            document.getElementById('stockOutForm').reset();
            updateStockOutHint();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    function openQuickAdjust(productId, productName, currentQty, type = 'IN') {
        document.getElementById('quickStockForm').reset();
        document.getElementById('quickStockProductId').value = productId;
        document.getElementById('quickStockType').value = type;
        document.getElementById('quickStockProductName').textContent = productName;
        document.getElementById('quickStockCurrentQty').textContent = currentQty;
        document.getElementById('quickStockModalTitle').textContent =
            type === 'IN' ? 'Quick Restock (Stock-In)' : 'Quick Issue (Stock-Out)';

        const qtyInput = document.getElementById('quickStockQty');
        if (type === 'OUT') {
            qtyInput.max = currentQty;
        } else {
            qtyInput.removeAttribute('max');
        }

        bootstrap.Modal.getOrCreateInstance(document.getElementById('quickStockModal')).show();
    }

    async function handleQuickStockSubmit(e) {
        e.preventDefault();
        const type = document.getElementById('quickStockType').value;
        const endpoint = type === 'OUT' ? '/api/stock/out' : '/api/stock/in';

        const payload = {
            product_id: Number(document.getElementById('quickStockProductId').value),
            quantity: Number(document.getElementById('quickStockQty').value),
            reference_note: document.getElementById('quickStockNote').value.trim()
        };

        try {
            const res = await IMS.apiRequest(endpoint, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            bootstrap.Modal.getInstance(document.getElementById('quickStockModal')).hide();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    function init() {
        document.getElementById('stockInForm').addEventListener('submit', handleStockIn);
        document.getElementById('stockOutForm').addEventListener('submit', handleStockOut);
        document.getElementById('stockOutProduct').addEventListener('change', updateStockOutHint);
        document.getElementById('stockHistoryTypeFilter').addEventListener('change', loadTransactions);
        document.getElementById('stockHistoryProductFilter').addEventListener('change', loadTransactions);
        document.getElementById('quickStockForm').addEventListener('submit', handleQuickStockSubmit);
    }

    return { init, load, openQuickAdjust };
})();
