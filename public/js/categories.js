/**
 * Category Management Module
 * Handles creating, editing, deleting unused categories, and filtering products by category.
 */
const CategoriesModule = (() => {
    let categories = [];

    async function load() {
        const tbody = document.getElementById('categoriesTableBody');
        try {
            const res = await IMS.apiRequest('/api/categories');
            categories = res.data;
            renderTable();
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function renderTable() {
        const tbody = document.getElementById('categoriesTableBody');
        if (!categories || categories.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No categories added yet.</td></tr>';
            return;
        }

        tbody.innerHTML = categories.map((c) => `
            <tr>
                <td class="text-muted fw-semibold">#${c.category_id}</td>
                <td class="fw-semibold">${IMS.escapeHtml(c.category_name)}</td>
                <td class="text-muted">${IMS.escapeHtml(c.description || '-')}</td>
                <td>
                    <button type="button" class="btn btn-sm btn-outline-primary view-cat-products-btn"
                            data-id="${c.category_id}">
                        ${c.product_count} product(s)
                    </button>
                </td>
                <td>${Number(c.total_units || 0)}</td>
                <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-1 cat-edit-btn" data-id="${c.category_id}" title="Edit">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger cat-delete-btn"
                            data-id="${c.category_id}" data-name="${IMS.escapeHtml(c.category_name)}" title="Delete">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.view-cat-products-btn').forEach((btn) => {
            btn.addEventListener('click', () => ProductsModule.filterByCategory(Number(btn.dataset.id)));
        });

        tbody.querySelectorAll('.cat-edit-btn').forEach((btn) => {
            btn.addEventListener('click', () => openEditModal(Number(btn.dataset.id)));
        });

        tbody.querySelectorAll('.cat-delete-btn').forEach((btn) => {
            btn.addEventListener('click', () => handleDelete(Number(btn.dataset.id), btn.dataset.name));
        });
    }

    function openAddModal() {
        document.getElementById('categoryForm').reset();
        document.getElementById('categoryIdInput').value = '';
        document.getElementById('categoryModalTitle').textContent = 'Add Category';
        bootstrap.Modal.getOrCreateInstance(document.getElementById('categoryModal')).show();
    }

    function openEditModal(categoryId) {
        const cat = categories.find((c) => c.category_id === categoryId);
        if (!cat) return;

        document.getElementById('categoryModalTitle').textContent = `Edit Category #${cat.category_id}`;
        document.getElementById('categoryIdInput').value = cat.category_id;
        document.getElementById('categoryNameInput').value = cat.category_name;
        document.getElementById('categoryDescInput').value = cat.description || '';
        bootstrap.Modal.getOrCreateInstance(document.getElementById('categoryModal')).show();
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('categoryIdInput').value;
        const isEdit = Boolean(id);

        const payload = {
            category_name: document.getElementById('categoryNameInput').value.trim(),
            description: document.getElementById('categoryDescInput').value.trim()
        };

        try {
            const res = await IMS.apiRequest(isEdit ? `/api/categories/${id}` : '/api/categories', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });

            bootstrap.Modal.getInstance(document.getElementById('categoryModal')).hide();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    async function handleDelete(categoryId, name) {
        const confirmed = await IMS.confirmAction(
            `Delete category "${name}"? Categories with existing products cannot be deleted.`
        );
        if (!confirmed) return;

        try {
            const res = await IMS.apiRequest(`/api/categories/${categoryId}`, { method: 'DELETE' });
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    function init() {
        document.getElementById('openAddCategoryBtn').addEventListener('click', openAddModal);
        document.getElementById('categoryForm').addEventListener('submit', handleSubmit);
    }

    return { init, load };
})();
