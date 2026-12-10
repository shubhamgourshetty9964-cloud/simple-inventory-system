/**
 * Shared Frontend API & UI Utilities
 */
const IMS = (() => {
    /**
     * Performs a JSON fetch request with automatic 401 session redirect.
     */
    async function apiRequest(url, options = {}) {
        const config = {
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                ...(options.headers || {})
            },
            ...options
        };

        const response = await fetch(url, config);

        if (response.status === 401) {
            window.location.href = '/login.html';
            throw new Error('Session expired. Redirecting to login...');
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {
            throw new Error(data.message || `Request failed (${response.status})`);
        }

        return data;
    }

    /**
     * Escapes HTML special characters to prevent XSS when injecting text into DOM.
     */
    function escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * Formats numbers as INR currency (₹).
     */
    function formatCurrency(value) {
        const num = Number(value) || 0;
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 2
        }).format(num);
    }

    /**
     * Formats an ISO/SQL timestamp into a concise local date/time string.
     */
    function formatDate(dateStr, includeTime = true) {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        if (Number.isNaN(date.getTime())) return escapeHtml(dateStr);
        return date.toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {})
        });
    }

    /**
     * Renders a stock status pill badge based on quantity and minimum stock level.
     */
    function renderStockBadge(qty, minLevel) {
        const available = Number(qty);
        const min = Number(minLevel);

        if (available === 0) {
            return '<span class="status-badge status-out-of-stock"><i class="fa-solid fa-circle-xmark"></i>Out of Stock</span>';
        }
        if (available <= min) {
            return '<span class="status-badge status-low-stock"><i class="fa-solid fa-triangle-exclamation"></i>Low Stock</span>';
        }
        return '<span class="status-badge status-in-stock"><i class="fa-solid fa-circle-check"></i>In Stock</span>';
    }

    /**
     * Displays a Bootstrap 5 toast notification in the bottom-right corner.
     */
    function showToast(message, variant = 'success') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const iconMap = {
            success: 'fa-circle-check',
            danger: 'fa-circle-exclamation',
            warning: 'fa-triangle-exclamation',
            info: 'fa-circle-info'
        };
        const icon = iconMap[variant] || iconMap.info;

        const toastEl = document.createElement('div');
        toastEl.className = `toast align-items-center text-bg-${variant} border-0`;
        toastEl.setAttribute('role', 'alert');
        toastEl.innerHTML = `
            <div class="d-flex">
                <div class="toast-body">
                    <i class="fa-solid ${icon} me-2"></i>${escapeHtml(message)}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        `;

        container.appendChild(toastEl);
        const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
        toast.show();
    }

    /**
     * Opens a reusable confirmation modal and resolves to true/false.
     */
    function confirmAction(message) {
        return new Promise((resolve) => {
            const modalEl = document.getElementById('confirmDeleteModal');
            const msgEl = document.getElementById('confirmDeleteMessage');
            const confirmBtn = document.getElementById('confirmDeleteBtn');

            msgEl.textContent = message;
            const modal = bootstrap.Modal.getOrCreateInstance(modalEl);

            let resolved = false;

            const onConfirm = () => {
                resolved = true;
                cleanup();
                modal.hide();
                resolve(true);
            };

            const onHide = () => {
                if (!resolved) {
                    cleanup();
                    resolve(false);
                }
            };

            function cleanup() {
                confirmBtn.removeEventListener('click', onConfirm);
                modalEl.removeEventListener('hidden.bs.modal', onHide);
            }

            confirmBtn.addEventListener('click', onConfirm);
            modalEl.addEventListener('hidden.bs.modal', onHide);
            modal.show();
        });
    }

    return {
        apiRequest,
        escapeHtml,
        formatCurrency,
        formatDate,
        renderStockBadge,
        showToast,
        confirmAction
    };
})();
