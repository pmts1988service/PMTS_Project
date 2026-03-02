/**
 * PMTS Admin – Audit Log Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.adminAudit = {
  _lastDoc: null,
  _logs: [],
  _pageSize: 50,

  async render() {
    if (!PMTS.auth.isAdmin()) {
      PMTS.toast.error('Admin access required');
      PMTS.router.navigate('/dashboard');
      return;
    }
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Audit Log</h2>
        <button class="btn btn-secondary" id="btn-export-audit">
          <i data-lucide="download" style="width:16px;height:16px"></i> Export
        </button>
      </div>
      <div class="filter-bar" id="audit-filters">
        <input type="text" class="form-input" id="audit-search" placeholder="Search ticket #, user..." style="max-width:240px">
        <select class="form-select" id="audit-action">
          <option value="">All Actions</option>
          <option value="created">Created</option>
          <option value="status_change">Status Change</option>
          <option value="updated">Updated</option>
          <option value="note_added">Note Added</option>
          <option value="deleted">Deleted</option>
          <option value="restored">Restored</option>
        </select>
        <input type="date" class="form-input" id="audit-from" style="max-width:160px">
        <input type="date" class="form-input" id="audit-to" style="max-width:160px">
        <button class="btn btn-primary btn-sm" id="audit-apply">Apply</button>
        <button class="btn btn-ghost btn-sm" id="audit-clear">Clear</button>
      </div>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Ticket #</th>
              <th>Action</th>
              <th>User</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody id="audit-tbody">
            <tr><td colspan="5" class="table-empty">Loading...</td></tr>
          </tbody>
        </table>
      </div>
      <div style="display:flex;justify-content:center;padding:var(--space-md);gap:var(--space-sm)">
        <button class="btn btn-secondary btn-sm" id="btn-load-more" style="display:none">Load More</button>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    document.getElementById('audit-apply').addEventListener('click', () => this._loadLogs(true));
    document.getElementById('audit-clear').addEventListener('click', () => {
      document.getElementById('audit-search').value = '';
      document.getElementById('audit-action').value = '';
      document.getElementById('audit-from').value = '';
      document.getElementById('audit-to').value = '';
      this._loadLogs(true);
    });
    document.getElementById('btn-load-more').addEventListener('click', () => this._loadLogs(false));
    document.getElementById('btn-export-audit').addEventListener('click', () => this._export());

    this._loadLogs(true);
  },

  async _loadLogs(reset) {
    if (reset) {
      this._lastDoc = null;
      this._logs = [];
    }

    const db = firebase.firestore();
    let query = db.collectionGroup('auditLog')
      .orderBy('timestamp', 'desc')
      .limit(this._pageSize);

    const action = document.getElementById('audit-action')?.value;
    if (action) query = query.where('action', '==', action);

    const from = document.getElementById('audit-from')?.value;
    if (from) query = query.where('timestamp', '>=', new Date(from));

    const to = document.getElementById('audit-to')?.value;
    if (to) {
      const toDate = new Date(to);
      toDate.setDate(toDate.getDate() + 1);
      query = query.where('timestamp', '<=', toDate);
    }

    if (this._lastDoc) query = query.startAfter(this._lastDoc);

    try {
      const snap = await query.get();
      const newLogs = snap.docs.map(d => ({ id: d.id, ticketId: d.ref.parent.parent.id, ...d.data() }));
      this._logs = [...this._logs, ...newLogs];
      if (snap.docs.length > 0) this._lastDoc = snap.docs[snap.docs.length - 1];

      // Client-side search filter
      const search = (document.getElementById('audit-search')?.value || '').toLowerCase();
      let filtered = this._logs;
      if (search) {
        filtered = filtered.filter(l =>
          (l.ticketNumber || '').toLowerCase().includes(search) ||
          (l.userName || '').toLowerCase().includes(search) ||
          (l.action || '').toLowerCase().includes(search)
        );
      }

      this._renderTable(filtered);
      document.getElementById('btn-load-more').style.display = snap.docs.length >= this._pageSize ? '' : 'none';
    } catch(err) {
      console.error('Audit load error:', err);
      PMTS.toast.error('Failed to load audit logs');
    }
  },

  _renderTable(logs) {
    const tbody = document.getElementById('audit-tbody');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No audit logs found</td></tr>';
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const details = this._formatDetails(l);
      return `
        <tr>
          <td class="text-sm">${PMTS.utils.formatDateTime(l.timestamp)}</td>
          <td><a href="#/ticket/${l.ticketId}" class="text-mono">${PMTS.utils.escapeHtml(l.ticketNumber || l.ticketId)}</a></td>
          <td><span class="badge badge-blue">${PMTS.utils.escapeHtml(l.action || '')}</span></td>
          <td class="text-sm">${PMTS.utils.escapeHtml(l.userName || '—')}</td>
          <td class="text-sm">${details}</td>
        </tr>
      `;
    }).join('');
  },

  _formatDetails(log) {
    if (log.action === 'status_change') {
      return `${PMTS.utils.getStatusBadge(log.fromStatus)} → ${PMTS.utils.getStatusBadge(log.toStatus)}`;
    }
    if (log.action === 'note_added') {
      return PMTS.utils.truncate(log.noteText || '', 60);
    }
    if (log.changes && typeof log.changes === 'object') {
      return Object.keys(log.changes).slice(0, 3).join(', ');
    }
    return PMTS.utils.truncate(log.description || '', 60);
  },

  _export() {
    if (!this._logs.length) {
      PMTS.toast.warning('No data to export');
      return;
    }
    const rows = this._logs.map(l => ({
      'Timestamp': PMTS.utils.formatDateTime(l.timestamp),
      'Ticket': l.ticketNumber || l.ticketId,
      'Action': l.action,
      'User': l.userName || '',
      'Description': l.description || '',
    }));
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${(r[h] || '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `PMTS_AuditLog_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    PMTS.toast.success('Exported');
  }
};
