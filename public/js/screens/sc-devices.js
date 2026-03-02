/**
 * PMTS Service Center Devices Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.scDevices = {
  async render() {
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Service Center Devices</h2>
        <button class="btn btn-secondary" id="btn-export-sc">
          <i data-lucide="download" style="width:16px;height:16px"></i> Export Excel
        </button>
      </div>
      <div class="filter-bar" id="sc-filters">
        <select class="form-select" id="sc-filter-status">
          <option value="">All Statuses</option>
          <option value="received">Received</option>
          <option value="in-progress">In-progress</option>
          <option value="sent-to-outsourcing">At Outsourcing</option>
          <option value="received-from-outsourcing">Received from OS</option>
          <option value="ready-to-deliver">Ready to Deliver</option>
        </select>
        <select class="form-select" id="sc-filter-dept">
          <option value="">All Departments</option>
        </select>
        <button class="btn btn-ghost btn-sm" id="sc-filter-clear">Clear</button>
      </div>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Ticket #</th>
              <th>Received Date</th>
              <th>Days in SC</th>
              <th>Customer</th>
              <th>Phone</th>
              <th>Device</th>
              <th>Serial</th>
              <th>Status</th>
              <th>Assigned To</th>
              <th>SLA</th>
            </tr>
          </thead>
          <tbody id="sc-tbody">
            <tr><td colspan="10" class="table-empty">Loading...</td></tr>
          </tbody>
        </table>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    // Load departments for filter
    const depts = await PMTS.db.getDepartments();
    const deptSelect = document.getElementById('sc-filter-dept');
    depts.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.name;
      deptSelect.appendChild(opt);
    });

    // Setup filter events
    ['sc-filter-status', 'sc-filter-dept'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => this._applyFilters());
    });
    document.getElementById('sc-filter-clear').addEventListener('click', () => {
      document.getElementById('sc-filter-status').value = '';
      document.getElementById('sc-filter-dept').value = '';
      this._applyFilters();
    });

    document.getElementById('btn-export-sc').addEventListener('click', () => this._export());

    this._startListening();
  },

  _allTickets: [],

  _startListening() {
    // Listen to all non-deleted tickets -- filter on client side for SC devices
    PMTS.db.onTickets({ limit: 500 }, (tickets) => {
      // SC devices: walk-in + non-terminal, or brought-to-sc
      const terminal = ['repaired-and-delivered', 'delivered-without-repair', 'completed'];
      this._allTickets = tickets.filter(t =>
        (t.isWalkIn && !terminal.includes(t.status)) ||
        t.status === 'brought-to-sc'
      );
      this._applyFilters();
    });
  },

  _applyFilters() {
    let tickets = [...this._allTickets];
    const status = document.getElementById('sc-filter-status')?.value;
    const dept = document.getElementById('sc-filter-dept')?.value;
    if (status) tickets = tickets.filter(t => t.status === status);
    if (dept) tickets = tickets.filter(t => t.departmentId === dept);
    this._renderTable(tickets);
  },

  _renderTable(tickets) {
    const tbody = document.getElementById('sc-tbody');
    if (!tickets.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="table-empty">No devices in service center</td></tr>';
      return;
    }

    tbody.innerHTML = tickets.map(t => {
      const daysInSC = t.createdAt ?
        Math.floor((Date.now() - (t.createdAt.toDate ? t.createdAt.toDate() : new Date(t.createdAt)).getTime()) / 86400000) : 0;
      return `
        <tr onclick="PMTS.router.navigate('/ticket/${t.id}')">
          <td class="text-mono">${PMTS.utils.escapeHtml(t.ticketNumber)}</td>
          <td>${PMTS.utils.formatDate(t.createdAt)}</td>
          <td><strong>${daysInSC}d</strong></td>
          <td>${PMTS.utils.escapeHtml(t.customer?.contactPersonName || '—')}</td>
          <td class="text-sm">${PMTS.utils.escapeHtml(t.customer?.phone || '—')}</td>
          <td>${PMTS.utils.truncate(t.device?.deviceName, 18)}</td>
          <td class="text-mono text-sm">${PMTS.utils.truncate(t.device?.serialNumber, 14)}</td>
          <td>${PMTS.utils.getStatusBadge(t.status)}</td>
          <td class="text-sm">${PMTS.utils.escapeHtml(t.assignedTo?.displayName || '—')}</td>
          <td>${PMTS.utils.getSlaHtml(t)}</td>
        </tr>
      `;
    }).join('');
  },

  _export() {
    if (!this._allTickets.length) {
      PMTS.toast.warning('No data to export');
      return;
    }
    const rows = this._allTickets.map(t => {
      const days = t.createdAt ?
        Math.floor((Date.now() - (t.createdAt.toDate ? t.createdAt.toDate() : new Date(t.createdAt)).getTime()) / 86400000) : 0;
      return {
        'Ticket #': t.ticketNumber,
        'Received Date': PMTS.utils.formatDate(t.createdAt),
        'Days in SC': days,
        'Customer': t.customer?.contactPersonName || '',
        'Phone': t.customer?.phone || '',
        'Device': t.device?.deviceName || '',
        'Serial': t.device?.serialNumber || '',
        'Status': PMTS.utils.statusLabels[t.status] || t.status,
        'Assigned To': t.assignedTo?.displayName || '',
      };
    });

    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${(r[h] || '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `PMTS_SC_Devices_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    PMTS.toast.success('Exported');
  }
};
