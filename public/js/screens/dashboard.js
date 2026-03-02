/**
 * PMTS Dashboard Screen
 * Shows summary cards + recent ticket list
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.dashboard = {
  _counts: { open: 0, breached: 0, outsourcing: 0, readyToDeliver: 0 },

  async render() {
    const app = document.getElementById('app');
    PMTS.shell.render();

    const content = document.querySelector('.app-content');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Dashboard</h2>
        <button class="btn btn-primary btn-lg" id="btn-new-ticket">
          <i data-lucide="plus" style="width:18px;height:18px"></i> New Ticket
        </button>
      </div>

      <div class="summary-cards" id="summary-cards">
        <div class="summary-card" data-filter="open">
          <div class="summary-card-label">Open Tickets</div>
          <div class="summary-card-value blue" id="count-open">—</div>
        </div>
        <div class="summary-card" data-filter="breached">
          <div class="summary-card-label">SLA Breached</div>
          <div class="summary-card-value red" id="count-breached">—</div>
        </div>
        <div class="summary-card" data-filter="outsourcing">
          <div class="summary-card-label">At Outsourcing</div>
          <div class="summary-card-value orange" id="count-outsourcing">—</div>
        </div>
        <div class="summary-card" data-filter="ready">
          <div class="summary-card-label">Ready to Deliver</div>
          <div class="summary-card-value green" id="count-ready">—</div>
        </div>
      </div>

      <div class="dashboard-section-title mt-xl">Recent Tickets</div>

      <div id="filter-container"></div>
      <div id="ticket-list-container">
        <div class="table-container">
          <table class="data-table" id="ticket-table">
            <thead>
              <tr>
                <th style="width:120px">Ticket #</th>
                <th style="width:90px">Date</th>
                <th style="width:160px">Customer</th>
                <th style="width:140px">Device</th>
                <th style="width:100px">Department</th>
                <th style="width:140px">Status</th>
                <th style="width:80px">Priority</th>
                <th style="width:70px">SLA</th>
                <th style="width:60px">Age</th>
              </tr>
            </thead>
            <tbody id="ticket-tbody">
              <tr><td colspan="9" class="table-empty">Loading tickets...</td></tr>
            </tbody>
          </table>
          <div class="table-pagination" id="ticket-pagination"></div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    // Bind New Ticket button
    document.getElementById('btn-new-ticket').addEventListener('click', () => {
      PMTS.screens.ticketCreate.open();
    });

    // Bind summary card clicks
    document.querySelectorAll('.summary-card').forEach(card => {
      card.addEventListener('click', () => {
        const filter = card.dataset.filter;
        if (filter === 'open') PMTS.router.navigate('/tickets');
        else if (filter === 'breached') PMTS.router.navigate('/tickets?sla=breached');
        else if (filter === 'outsourcing') PMTS.router.navigate('/outsourcing');
        else if (filter === 'ready') PMTS.router.navigate('/tickets?status=ready-to-deliver');
      });
    });

    // Load master data for filters
    const [departments, statuses] = await Promise.all([
      PMTS.db.getDepartments(),
      this._getStatuses()
    ]);

    // Render filters
    PMTS.filters.render('#filter-container', { departments, statuses }, (filters) => {
      this._applyClientFilters(filters);
    });

    // Listen for tickets
    this._startListening();

    // Keyboard shortcut: N = new ticket
    this._keyHandler = (e) => {
      if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        PMTS.screens.ticketCreate.open();
      }
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        const searchInput = document.getElementById('filter-search');
        if (searchInput) searchInput.focus();
      }
    };
    document.addEventListener('keydown', this._keyHandler);
  },

  _allTickets: [],

  _startListening() {
    PMTS.db.onTickets({ limit: 200 }, (tickets) => {
      this._allTickets = tickets;
      this._updateCounts(tickets);
      this._applyClientFilters(PMTS.filters.getState());
    });
  },

  _updateCounts(tickets) {
    const terminal = ['repaired-and-delivered', 'delivered-without-repair', 'completed'];
    const open = tickets.filter(t => !terminal.includes(t.status));
    const breached = tickets.filter(t => t.sla && t.sla.isBreached && !terminal.includes(t.status));
    const outsourcing = tickets.filter(t => t.outsourcing && t.outsourcing.currentlyAtOutsourcing);
    const ready = tickets.filter(t => t.status === 'ready-to-deliver');

    document.getElementById('count-open').textContent = open.length;
    document.getElementById('count-breached').textContent = breached.length;
    document.getElementById('count-outsourcing').textContent = outsourcing.length;
    document.getElementById('count-ready').textContent = ready.length;

    // Color breached card
    const breachedCard = document.querySelector('[data-filter="breached"] .summary-card-value');
    if (breachedCard) {
      breachedCard.className = `summary-card-value ${breached.length > 0 ? 'red' : 'green'}`;
    }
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
    const tbody = document.getElementById('ticket-tbody');
    if (!tickets.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="table-empty">No tickets found</td></tr>';
      return;
    }

    tbody.innerHTML = tickets.map(t => `
      <tr data-id="${t.id}" onclick="PMTS.router.navigate('/ticket/${t.id}')">
        <td><span class="text-mono">${PMTS.utils.escapeHtml(t.ticketNumber)}</span></td>
        <td>${PMTS.utils.formatDate(t.createdAt)}</td>
        <td>${PMTS.utils.escapeHtml(t.customer?.contactPersonName || '—')}
            ${t.customer?.organizationName ? '<br><span class="text-sm text-secondary">' + PMTS.utils.escapeHtml(t.customer.organizationName) + '</span>' : ''}
        </td>
        <td>${PMTS.utils.truncate(t.device?.deviceName, 20)}</td>
        <td>${PMTS.utils.escapeHtml(t.departmentName || '—')}</td>
        <td>${PMTS.utils.getStatusBadge(t.status)}</td>
        <td>${PMTS.utils.getPriorityBadge(t.priority)}</td>
        <td>${PMTS.utils.getSlaHtml(t)}</td>
        <td class="text-secondary text-sm">${PMTS.utils.formatAge(t.createdAt)}</td>
      </tr>
    `).join('');

    if (window.lucide) lucide.createIcons();
  },

  async _getStatuses() {
    try {
      const statuses = await PMTS.db.getStatusMaster();
      return statuses.map(s => ({ id: s.statusId || s.id, label: s.label }));
    } catch (e) {
      // Fallback if statusMaster not populated
      return Object.entries(PMTS.utils.statusLabels).map(([id, label]) => ({ id, label }));
    }
  },

  destroy() {
    if (this._keyHandler) {
      document.removeEventListener('keydown', this._keyHandler);
    }
  }
};
