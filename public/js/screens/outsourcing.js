/**
 * PMTS Outsourcing Report Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.outsourcing = {
  async render() {
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Outsourcing Report</h2>
        <button class="btn btn-secondary" id="btn-export-os">
          <i data-lucide="download" style="width:16px;height:16px"></i> Export Excel
        </button>
      </div>
      <div class="filter-bar" id="os-filters">
        <select class="form-select" id="os-filter-company">
          <option value="">All Companies</option>
        </select>
        <select class="form-select" id="os-filter-dept">
          <option value="">All Departments</option>
        </select>
        <button class="btn btn-ghost btn-sm" id="os-filter-clear">Clear</button>
      </div>
      <div class="card mb-md">
        <div class="summary-cards" id="os-summary"></div>
      </div>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Ticket #</th>
              <th>Sent Date</th>
              <th>Days Out</th>
              <th>Customer</th>
              <th>Device</th>
              <th>Company</th>
              <th>DN #</th>
              <th>Status</th>
              <th>Dept</th>
            </tr>
          </thead>
          <tbody id="os-tbody">
            <tr><td colspan="9" class="table-empty">Loading...</td></tr>
          </tbody>
        </table>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    // Load companies & departments for filters
    const [companies, depts] = await Promise.all([
      PMTS.db.getOutsourcingCompanies(),
      PMTS.db.getDepartments()
    ]);

    const companySelect = document.getElementById('os-filter-company');
    companies.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      companySelect.appendChild(opt);
    });

    const deptSelect = document.getElementById('os-filter-dept');
    depts.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.name;
      deptSelect.appendChild(opt);
    });

    // Filter events
    ['os-filter-company', 'os-filter-dept'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => this._applyFilters());
    });
    document.getElementById('os-filter-clear').addEventListener('click', () => {
      document.getElementById('os-filter-company').value = '';
      document.getElementById('os-filter-dept').value = '';
      this._applyFilters();
    });

    document.getElementById('btn-export-os').addEventListener('click', () => this._export());

    this._companies = companies;
    this._startListening();
  },

  _allTickets: [],
  _companies: [],

  _startListening() {
    PMTS.db.onTickets({ limit: 500 }, (tickets) => {
      // Outsourcing: currently at outsourcing
      this._allTickets = tickets.filter(t =>
        t.outsourcing && t.outsourcing.currentlyAtOutsourcing === true
      );
      this._applyFilters();
    });
  },

  _applyFilters() {
    let tickets = [...this._allTickets];
    const company = document.getElementById('os-filter-company')?.value;
    const dept = document.getElementById('os-filter-dept')?.value;
    if (company) tickets = tickets.filter(t => t.outsourcing?.companyId === company);
    if (dept) tickets = tickets.filter(t => t.departmentId === dept);
    this._renderSummary(tickets);
    this._renderTable(tickets);
  },

  _renderSummary(tickets) {
    const container = document.getElementById('os-summary');
    // Count by company
    const byCo = {};
    tickets.forEach(t => {
      const coName = t.outsourcing?.companyName || 'Unknown';
      byCo[coName] = (byCo[coName] || 0) + 1;
    });

    let totalDays = 0;
    tickets.forEach(t => {
      const sent = t.outsourcing?.sentDate;
      if (sent) {
        const d = sent.toDate ? sent.toDate() : new Date(sent);
        totalDays += Math.floor((Date.now() - d.getTime()) / 86400000);
      }
    });
    const avgDays = tickets.length ? Math.round(totalDays / tickets.length) : 0;

    container.innerHTML = `
      <div class="summary-card">
        <div class="summary-card-label">Total at Outsourcing</div>
        <div class="summary-card-value" style="color:var(--amber-700)">${tickets.length}</div>
      </div>
      <div class="summary-card">
        <div class="summary-card-label">Avg. Days Out</div>
        <div class="summary-card-value">${avgDays}d</div>
      </div>
      ${Object.entries(byCo).slice(0, 3).map(([name, count]) => `
        <div class="summary-card">
          <div class="summary-card-label">${PMTS.utils.escapeHtml(name)}</div>
          <div class="summary-card-value">${count}</div>
        </div>
      `).join('')}
    `;
  },

  _renderTable(tickets) {
    const tbody = document.getElementById('os-tbody');
    if (!tickets.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="table-empty">No devices currently at outsourcing</td></tr>';
      return;
    }

    tbody.innerHTML = tickets.map(t => {
      const sent = t.outsourcing?.sentDate;
      const daysOut = sent ?
        Math.floor((Date.now() - (sent.toDate ? sent.toDate() : new Date(sent)).getTime()) / 86400000) : 0;
      return `
        <tr onclick="PMTS.router.navigate('/ticket/${t.id}')">
          <td class="text-mono">${PMTS.utils.escapeHtml(t.ticketNumber)}</td>
          <td>${PMTS.utils.formatDate(sent)}</td>
          <td><strong class="${daysOut > 14 ? 'text-danger' : ''}">${daysOut}d</strong></td>
          <td>${PMTS.utils.escapeHtml(t.customer?.contactPersonName || '—')}</td>
          <td>${PMTS.utils.truncate(t.device?.deviceName, 18)}</td>
          <td>${PMTS.utils.escapeHtml(t.outsourcing?.companyName || '—')}</td>
          <td class="text-mono text-sm">${PMTS.utils.escapeHtml(t.outsourcing?.deliveryNoteNumber || '—')}</td>
          <td>${PMTS.utils.getStatusBadge(t.status)}</td>
          <td class="text-sm">${PMTS.utils.escapeHtml(t.departmentName || '—')}</td>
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
      const sent = t.outsourcing?.sentDate;
      const days = sent ?
        Math.floor((Date.now() - (sent.toDate ? sent.toDate() : new Date(sent)).getTime()) / 86400000) : 0;
      return {
        'Ticket #': t.ticketNumber,
        'Sent Date': PMTS.utils.formatDate(sent),
        'Days Out': days,
        'Customer': t.customer?.contactPersonName || '',
        'Device': t.device?.deviceName || '',
        'Company': t.outsourcing?.companyName || '',
        'DN #': t.outsourcing?.deliveryNoteNumber || '',
        'Status': PMTS.utils.statusLabels[t.status] || t.status,
        'Department': t.departmentName || '',
      };
    });

    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${(r[h] || '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `PMTS_Outsourcing_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    PMTS.toast.success('Exported');
  }
};
