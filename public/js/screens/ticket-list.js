/**
 * PMTS Ticket List Screen (full page)
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.ticketList = {
  async render() {
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">All Tickets</h2>
        <div class="flex gap-sm">
          <button class="btn btn-secondary" id="btn-export-tickets">
            <i data-lucide="download" style="width:16px;height:16px"></i> Export Excel
          </button>
          <button class="btn btn-primary" id="btn-new-ticket-list">
            <i data-lucide="plus" style="width:16px;height:16px"></i> New Ticket
          </button>
        </div>
      </div>

      <div id="filter-container-list"></div>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:120px">Ticket #</th>
              <th style="width:90px">Date</th>
              <th style="width:160px">Customer</th>
              <th style="width:120px">Phone</th>
              <th style="width:130px">Device</th>
              <th style="width:100px">Department</th>
              <th style="width:140px">Status</th>
              <th style="width:80px">Priority</th>
              <th style="width:110px">Assigned To</th>
              <th style="width:70px">SLA</th>
              <th style="width:70px">Source</th>
              <th style="width:50px">Age</th>
            </tr>
          </thead>
          <tbody id="tickets-tbody">
            <tr><td colspan="12" class="table-empty">Loading...</td></tr>
          </tbody>
        </table>
        <div class="table-pagination" id="tickets-pagination"></div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    document.getElementById('btn-new-ticket-list').addEventListener('click', () => {
      PMTS.screens.ticketCreate.open();
    });

    document.getElementById('btn-export-tickets').addEventListener('click', () => {
      this._exportToExcel();
    });

    const [departments] = await Promise.all([PMTS.db.getDepartments()]);
    const statuses = Object.entries(PMTS.utils.statusLabels).map(([id, label]) => ({ id, label }));

    PMTS.filters.render('#filter-container-list', { departments, statuses }, (filters) => {
      this._applyClientFilters(filters);
    });

    this._startListening();
  },

  _allTickets: [],

  _startListening() {
    PMTS.db.onTickets({ limit: 500 }, (tickets) => {
      this._allTickets = tickets;
      this._applyClientFilters(PMTS.filters.getState());
    });
  },

  _applyClientFilters(filters) {
    let tickets = [...this._allTickets];

    if (filters.search) {
      const q = filters.search.toLowerCase();
      tickets = tickets.filter(t =>
        (t.ticketNumber || '').toLowerCase().includes(q) ||
        (t.customer?.contactPersonName || '').toLowerCase().includes(q) ||
        (t.customer?.organizationName || '').toLowerCase().includes(q) ||
        (t.customer?.phone || '').includes(q) ||
        (t.device?.serialNumber || '').toLowerCase().includes(q) ||
        (t.device?.deviceName || '').toLowerCase().includes(q)
      );
    }
    if (filters.status) tickets = tickets.filter(t => t.status === filters.status);
    if (filters.departmentId) tickets = tickets.filter(t => t.departmentId === filters.departmentId);
    if (filters.priority) tickets = tickets.filter(t => t.priority === filters.priority);
    if (filters.source) tickets = tickets.filter(t => t.source === filters.source);

    this._renderTable(tickets);
  },

  _renderTable(tickets) {
    const tbody = document.getElementById('tickets-tbody');
    if (!tickets.length) {
      tbody.innerHTML = '<tr><td colspan="12" class="table-empty">No tickets found</td></tr>';
      return;
    }

    tbody.innerHTML = tickets.map(t => `
      <tr data-id="${t.id}" onclick="PMTS.router.navigate('/ticket/${t.id}')">
        <td><span class="text-mono">${PMTS.utils.escapeHtml(t.ticketNumber)}</span></td>
        <td>${PMTS.utils.formatDate(t.createdAt)}</td>
        <td>${PMTS.utils.escapeHtml(t.customer?.contactPersonName || '—')}</td>
        <td class="text-sm">${PMTS.utils.escapeHtml(t.customer?.phone || '—')}</td>
        <td>${PMTS.utils.truncate(t.device?.deviceName, 18)}</td>
        <td>${PMTS.utils.escapeHtml(t.departmentName || '—')}</td>
        <td>${PMTS.utils.getStatusBadge(t.status)}</td>
        <td>${PMTS.utils.getPriorityBadge(t.priority)}</td>
        <td class="text-sm">${PMTS.utils.escapeHtml(t.assignedTo?.displayName || '—')}</td>
        <td>${PMTS.utils.getSlaHtml(t)}</td>
        <td class="text-sm">${PMTS.utils.escapeHtml(t.source || '—')}</td>
        <td class="text-secondary text-sm">${PMTS.utils.formatAge(t.createdAt)}</td>
      </tr>
    `).join('');

    document.getElementById('tickets-pagination').textContent = `Showing ${tickets.length} tickets`;

    if (window.lucide) lucide.createIcons();
  },

  _exportToExcel() {
    // Export current filtered list
    const tickets = this._allTickets;
    if (!tickets.length) {
      PMTS.toast.warning('No tickets to export');
      return;
    }

    const rows = tickets.map(t => ({
      'Ticket #': t.ticketNumber,
      'Date': PMTS.utils.formatDate(t.createdAt),
      'Customer': t.customer?.contactPersonName || '',
      'Organization': t.customer?.organizationName || '',
      'Phone': t.customer?.phone || '',
      'Device': t.device?.deviceName || '',
      'Serial': t.device?.serialNumber || '',
      'Department': t.departmentName || '',
      'Status': PMTS.utils.statusLabels[t.status] || t.status,
      'Priority': t.priority,
      'Assigned To': t.assignedTo?.displayName || '',
      'Source': t.source,
      'Created': PMTS.utils.formatDateTime(t.createdAt),
    }));

    // Simple CSV export (SheetJS can be added later)
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => `"${(r[h] || '').toString().replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PMTS_Tickets_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    PMTS.toast.success('Exported ' + rows.length + ' tickets');
  }
};
