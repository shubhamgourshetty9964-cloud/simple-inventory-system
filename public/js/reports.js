/**
 * Reports & CSV Export Module
 * Generates on-screen previews for 5 report types and exports them as CSV.
 */
const ReportsModule = (() => {
    async function load() {
        const type = document.getElementById('reportTypeSelect').value;
        const thead = document.getElementById('reportTableHead');
        const tbody = document.getElementById('reportTableBody');
        const titleEl = document.getElementById('reportPreviewTitle');
        const countEl = document.getElementById('reportRecordCount');

        try {
            const res = await IMS.apiRequest(`/api/reports?type=${encodeURIComponent(type)}`);
            const { title, columns, rows, total_records } = res.data;

            titleEl.textContent = title;
            countEl.textContent = `${total_records} record(s)`;

            thead.innerHTML = `<tr>${columns.map((c) => `<th>${IMS.escapeHtml(c.label)}</th>`).join('')}</tr>`;

            if (!rows || rows.length === 0) {
                tbody.innerHTML = `<tr><td colspan="${columns.length}" class="text-center text-muted py-4">No records found for this report.</td></tr>`;
                return;
            }

            tbody.innerHTML = rows.map((row) => `
                <tr>
                    ${columns.map((c) => `<td>${IMS.escapeHtml(row[c.key] ?? '-')}</td>`).join('')}
                </tr>
            `).join('');
        } catch (err) {
            tbody.innerHTML = `<tr><td class="text-center text-danger py-4">${IMS.escapeHtml(err.message)}</td></tr>`;
        }
    }

    function exportCsv() {
        const type = document.getElementById('reportTypeSelect').value;
        window.location.href = `/api/reports/export?type=${encodeURIComponent(type)}`;
        IMS.showToast('CSV export started.', 'info');
    }

    function init() {
        document.getElementById('generateReportBtn').addEventListener('click', load);
        document.getElementById('reportTypeSelect').addEventListener('change', load);
        document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
    }

    return { init, load };
})();
