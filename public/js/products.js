/**
 * Product Management Module
 * Handles product listing, search by name/ID, category/status filtering,
 * add/edit modal, deletion, and quick stock actions.
 */
const ProductsModule = (() => {
    let allProducts = [];
    let searchTimer = null;

    async function loadDropdownOptions() {
        const [catRes, supRes] = await Promise.all([
            IMS.apiRequest('/api/categories'),
            IMS.apiRequest('/api/suppliers')
        ]);

        const categories = catRes.data;
        const suppliers = supRes.data;

        const filterSelect = document.getElementById('productCategoryFilter');
        const currentFilter = filterSelect.value;
        filterSelect.innerHTML = '<option value="">All Categories</option>' +
            categories.map((c) => `<option value="${c.category_id}">${IMS.escapeHtml(c.category_name)}</option>`).join('');
        filterSelect.value = currentFilter;

        const modalCatSelect = document.getElementById('productCategoryInput');
        modalCatSelect.innerHTML = '<option value="">Select Category</option>' +
            categories.map((c) => `<option value="${c.category_id}">${IMS.escapeHtml(c.category_name)}</option>`).join('');

        const modalSupSelect = document.getElementById('productSupplierInput');
        modalSupSelect.innerHTML = '<option value="">Select Supplier</option>' +
            suppliers.map((s) => `<option value="${s.supplier_id}">${IMS.escapeHtml(s.supplier_name)}</option>`).join('');
    }

    async function load() {
        const tbody = document.getElementById('productsTableBody');
        const search = document.getElementById('productSearchInput').value.trim();
        const categoryId = document.getElementById('productCategoryFilter').value;
        const stockStatus = document.getElementById('productStatusFilter').value;

        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (categoryId) params.append('category_id', categoryId);
        if (stockStatus) params.append('stock_status', stockStatus);

        try {
            const res = await IMS.apiRequest(`/api/products?${params.toString()}`);
            allProducts = res.data;
            renderTable(allProducts);
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="10" class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function renderTable(products) {
        const tbody = document.getElementById('productsTableBody');
        if (!products || products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted py-4">No matching products found.</td></tr>';
            return;
        }

        tbody.innerHTML = products.map((p) => {
            const rowClass = p.stock_status === 'OUT_OF_STOCK'
                ? 'row-out-of-stock'
                : (p.stock_status === 'LOW_STOCK' ? 'row-low-stock' : '');

            return `
                <tr class="${rowClass}">
                    <td class="fw-semibold text-muted">#${p.product_id}</td>
                    <td>
                        <div class="fw-semibold text-dark">${IMS.escapeHtml(p.product_name)}</div>
                        ${p.description ? `<small class="text-muted d-block text-truncate" style="max-width: 220px;">${IMS.escapeHtml(p.description)}</small>` : ''}
                    </td>
                    <td><span class="badge bg-light text-dark border">${IMS.escapeHtml(p.category_name)}</span></td>
                    <td>${IMS.escapeHtml(p.supplier_name)}</td>
                    <td>${IMS.formatCurrency(p.purchase_price)}</td>
                    <td>${IMS.formatCurrency(p.selling_price)}</td>
                    <td>
                        <strong>${p.available_quantity}</strong>
                        <small class="text-muted">(${p.minimum_stock_level})</small>
                    </td>
                    <td>${IMS.renderStockBadge(p.available_quantity, p.minimum_stock_level)}</td>
                    <td class="small text-muted">${IMS.formatDate(p.date_added, false)}</td>
                    <td class="text-end text-nowrap">
                        <button class="btn btn-sm btn-outline-success me-1 product-stock-in-btn" title="Add Stock"
                                data-id="${p.product_id}" data-name="${IMS.escapeHtml(p.product_name)}" data-qty="${p.available_quantity}">
                            <i class="fa-solid fa-plus"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-primary me-1 product-edit-btn" title="Edit Product"
                                data-id="${p.product_id}">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger product-delete-btn" title="Delete Product"
                                data-id="${p.product_id}" data-name="${IMS.escapeHtml(p.product_name)}">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.product-stock-in-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                StockModule.openQuickAdjust(
                    Number(btn.dataset.id),
                    btn.dataset.name,
                    Number(btn.dataset.qty),
                    'IN'
                );
            });
        });

        tbody.querySelectorAll('.product-edit-btn').forEach((btn) => {
            btn.addEventListener('click', () => openEditModal(Number(btn.dataset.id)));
        });

        tbody.querySelectorAll('.product-delete-btn').forEach((btn) => {
            btn.addEventListener('click', () => handleDelete(Number(btn.dataset.id), btn.dataset.name));
        });
    }

    async function openAddModal() {
        await loadDropdownOptions();
        document.getElementById('productForm').reset();
        document.getElementById('productIdInput').value = '';
        document.getElementById('productModalTitle').textContent = 'Add New Product';
        document.getElementById('productMinStockInput').value = 5;

        const qtyInput = document.getElementById('productQuantityInput');
        qtyInput.value = 0;
        qtyInput.disabled = false;
        document.getElementById('productQuantityNote').classList.add('d-none');

        bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal')).show();
    }

    async function openEditModal(productId) {
        await loadDropdownOptions();
        const product = allProducts.find((p) => p.product_id === productId);
        if (!product) return;

        document.getElementById('productModalTitle').textContent = `Edit Product #${product.product_id}`;
        document.getElementById('productIdInput').value = product.product_id;
        document.getElementById('productNameInput').value = product.product_name;
        document.getElementById('productCategoryInput').value = product.category_id;
        document.getElementById('productSupplierInput').value = product.supplier_id;
        document.getElementById('productPurchasePriceInput').value = product.purchase_price;
        document.getElementById('productSellingPriceInput').value = product.selling_price;
        document.getElementById('productMinStockInput').value = product.minimum_stock_level;
        document.getElementById('productDescInput').value = product.description || '';

        const qtyInput = document.getElementById('productQuantityInput');
        qtyInput.value = product.available_quantity;
        qtyInput.disabled = true;
        document.getElementById('productQuantityNote').classList.remove('d-none');

        bootstrap.Modal.getOrCreateInstance(document.getElementById('productModal')).show();
    }

    async function handleFormSubmit(e) {
        e.preventDefault();
        const productId = document.getElementById('productIdInput').value;
        const isEdit = Boolean(productId);

        const payload = {
            product_name: document.getElementById('productNameInput').value.trim(),
            category_id: Number(document.getElementById('productCategoryInput').value),
            supplier_id: Number(document.getElementById('productSupplierInput').value),
            purchase_price: Number(document.getElementById('productPurchasePriceInput').value),
            selling_price: Number(document.getElementById('productSellingPriceInput').value),
            minimum_stock_level: Number(document.getElementById('productMinStockInput').value),
            description: document.getElementById('productDescInput').value.trim()
        };

        if (!isEdit) {
            payload.available_quantity = Number(document.getElementById('productQuantityInput').value);
        }

        try {
            const url = isEdit ? `/api/products/${productId}` : '/api/products';
            const method = isEdit ? 'PUT' : 'POST';
            const res = await IMS.apiRequest(url, {
                method,
                body: JSON.stringify(payload)
            });

            bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    async function handleDelete(productId, productName) {
        const confirmed = await IMS.confirmAction(
            `Are you sure you want to delete "${productName}" (#${productId})? Its stock transaction history will also be removed.`
        );
        if (!confirmed) return;

        try {
            const res = await IMS.apiRequest(`/api/products/${productId}`, { method: 'DELETE' });
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    async function filterByCategory(categoryId) {
        await loadDropdownOptions();
        document.getElementById('productCategoryFilter').value = String(categoryId);
        document.getElementById('productSearchInput').value = '';
        document.getElementById('productStatusFilter').value = '';
        App.navigate('products');
    }

    function init() {
        document.getElementById('openAddProductBtn').addEventListener('click', openAddModal);
        document.getElementById('productForm').addEventListener('submit', handleFormSubmit);

        document.getElementById('productSearchInput').addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(load, 250);
        });
        document.getElementById('productCategoryFilter').addEventListener('change', load);
        document.getElementById('productStatusFilter').addEventListener('change', load);
    }

    return { init, load, loadDropdownOptions, filterByCategory };
})();
