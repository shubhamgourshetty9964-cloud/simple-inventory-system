/**
 * Supplier Management Module
 * Handles listing, searching, adding, updating, and deleting unused suppliers.
 */
const SuppliersModule = (() => {
    let suppliers = [];
    let searchTimer = null;

    async function load() {
        const tbody = document.getElementById('suppliersTableBody');
        const search = document.getElementById('supplierSearchInput').value.trim();
        const url = search ? `/api/suppliers?search=${encodeURIComponent(search)}` : '/api/suppliers';

        try {
            const res = await IMS.apiRequest(url);
            suppliers = res.data;
            renderTable();
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function renderTable() {
        const tbody = document.getElementById('suppliersTableBody');
        if (!suppliers || suppliers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4">No suppliers found.</td></tr>';
            return;
        }

        tbody.innerHTML = suppliers.map((s) => `
            <tr>
                <td class="text-muted fw-semibold">#${s.supplier_id}</td>
                <td class="fw-semibold">${IMS.escapeHtml(s.supplier_name)}</td>
                <td>${IMS.escapeHtml(s.contact_person || '-')}</td>
                <td>${IMS.escapeHtml(s.phone)}</td>
                <td>${IMS.escapeHtml(s.email || '-')}</td>
                <td class="small text-muted" style="max-width: 220px;">${IMS.escapeHtml(s.address || '-')}</td>
                <td><span class="badge bg-light text-dark border">${s.product_count}</span></td>
                <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-1 sup-edit-btn" data-id="${s.supplier_id}" title="Edit">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger sup-delete-btn"
                            data-id="${s.supplier_id}" data-name="${IMS.escapeHtml(s.supplier_name)}" title="Delete">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.sup-edit-btn').forEach((btn) => {
            btn.addEventListener('click', () => openEditModal(Number(btn.dataset.id)));
        });

        tbody.querySelectorAll('.sup-delete-btn').forEach((btn) => {
            btn.addEventListener('click', () => handleDelete(Number(btn.dataset.id), btn.dataset.name));
        });
    }

    function openAddModal() {
        document.getElementById('supplierForm').reset();
        document.getElementById('supplierIdInput').value = '';
        document.getElementById('supplierModalTitle').textContent = 'Add Supplier';
        bootstrap.Modal.getOrCreateInstance(document.getElementById('supplierModal')).show();
    }

    function openEditModal(supplierId) {
        const sup = suppliers.find((s) => s.supplier_id === supplierId);
        if (!sup) return;

        document.getElementById('supplierModalTitle').textContent = `Edit Supplier #${sup.supplier_id}`;
        document.getElementById('supplierIdInput').value = sup.supplier_id;
        document.getElementById('supplierNameInput').value = sup.supplier_name;
        document.getElementById('supplierContactInput').value = sup.contact_person || '';
        document.getElementById('supplierPhoneInput').value = sup.phone;
        document.getElementById('supplierEmailInput').value = sup.email || '';
        document.getElementById('supplierAddressInput').value = sup.address || '';
        bootstrap.Modal.getOrCreateInstance(document.getElementById('supplierModal')).show();
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('supplierIdInput').value;
        const isEdit = Boolean(id);

        const payload = {
            supplier_name: document.getElementById('supplierNameInput').value.trim(),
            contact_person: document.getElementById('supplierContactInput').value.trim(),
            phone: document.getElementById('supplierPhoneInput').value.trim(),
            email: document.getElementById('supplierEmailInput').value.trim(),
            address: document.getElementById('supplierAddressInput').value.trim()
        };

        try {
            const res = await IMS.apiRequest(isEdit ? `/api/suppliers/${id}` : '/api/suppliers', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });

            bootstrap.Modal.getInstance(document.getElementById('supplierModal')).hide();
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    async function handleDelete(supplierId, name) {
        const confirmed = await IMS.confirmAction(
            `Delete supplier "${name}"? Suppliers linked to existing products cannot be deleted.`
        );
        if (!confirmed) return;

        try {
            const res = await IMS.apiRequest(`/api/suppliers/${supplierId}`, { method: 'DELETE' });
            IMS.showToast(res.message, 'success');
            await App.refreshAllData();
        } catch (err) {
            IMS.showToast(err.message, 'danger');
        }
    }

    function init() {
        document.getElementById('openAddSupplierBtn').addEventListener('click', openAddModal);
        document.getElementById('supplierForm').addEventListener('submit', handleSubmit);
        document.getElementById('supplierSearchInput').addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(load, 250);
        });
    }

    return { init, load };
})();
