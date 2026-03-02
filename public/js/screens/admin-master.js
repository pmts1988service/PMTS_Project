/**
 * PMTS Admin – Master Data Screen
 * CRUD for: Departments, Device Categories, Outsourcing Companies, SLA Rules, Status Master
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.adminMaster = {
  _activeTab: 'departments',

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
        <h2 class="page-title">Master Data</h2>
      </div>
      <div class="tab-bar">
        <button class="tab-btn active" data-tab="departments">Departments</button>
        <button class="tab-btn" data-tab="deviceCategories">Device Categories</button>
        <button class="tab-btn" data-tab="outsourcingCompanies">Outsourcing Companies</button>
        <button class="tab-btn" data-tab="slaRules">SLA Rules</button>
        <button class="tab-btn" data-tab="statusMaster">Statuses</button>
      </div>
      <div id="master-content"></div>
    `;

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._activeTab = btn.dataset.tab;
        this._renderTab();
      });
    });

    this._renderTab();
  },

  async _renderTab() {
    const container = document.getElementById('master-content');
    container.innerHTML = '<div class="skeleton" style="height:200px"></div>';

    switch(this._activeTab) {
      case 'departments': await this._renderDepartments(container); break;
      case 'deviceCategories': await this._renderDeviceCategories(container); break;
      case 'outsourcingCompanies': await this._renderOutsourcingCompanies(container); break;
      case 'slaRules': await this._renderSlaRules(container); break;
      case 'statusMaster': await this._renderStatusMaster(container); break;
    }
    if (window.lucide) lucide.createIcons();
  },

  // ===================== DEPARTMENTS =====================
  async _renderDepartments(container) {
    const items = await PMTS.db.getDepartments();
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;padding:var(--space-md)">
          <strong>Departments (${items.length})</strong>
          <button class="btn btn-primary btn-sm" id="btn-add-dept">+ Add</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Name</th><th>Code</th><th>Head</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td><strong>${PMTS.utils.escapeHtml(i.name)}</strong></td>
                <td class="text-mono">${PMTS.utils.escapeHtml(i.code || '')}</td>
                <td>${PMTS.utils.escapeHtml(i.headName || '—')}</td>
                <td>${i.active !== false ? '<span class="badge badge-green">Yes</span>' : '<span class="badge badge-red">No</span>'}</td>
                <td class="admin-actions">
                  <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminMaster._editDept('${i.id}')">Edit</button>
                  <button class="btn btn-ghost btn-sm text-danger" onclick="PMTS.screens.adminMaster._deleteMaster('departments','${i.id}')">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('btn-add-dept').addEventListener('click', () => this._editDept());
  },

  async _editDept(id) {
    let item = {};
    if (id) {
      const doc = await firebase.firestore().collection('departments').doc(id).get();
      item = { id: doc.id, ...doc.data() };
    }
    PMTS.modal.open({
      title: id ? 'Edit Department' : 'Add Department',
      body: `
        <div class="form-group"><label class="form-label">Name *</label><input class="form-input" id="md-name" value="${PMTS.utils.escapeHtml(item.name || '')}"></div>
        <div class="form-group"><label class="form-label">Code</label><input class="form-input" id="md-code" value="${PMTS.utils.escapeHtml(item.code || '')}" placeholder="e.g. PRINTER"></div>
        <div class="form-group"><label class="form-label">Department Head Name</label><input class="form-input" id="md-head" value="${PMTS.utils.escapeHtml(item.headName || '')}"></div>
      `,
      primaryLabel: 'Save',
      onPrimary: async () => {
        const name = document.getElementById('md-name').value.trim();
        if (!name) { PMTS.toast.error('Name required'); return; }
        const data = { name, code: document.getElementById('md-code').value.trim(), headName: document.getElementById('md-head').value.trim(), active: true };
        try {
          if (id) await PMTS.db.updateDoc('departments', id, data);
          else await PMTS.db.addDoc('departments', data);
          PMTS.modal.close();
          PMTS.toast.success('Saved');
          this._renderTab();
        } catch(e) { PMTS.toast.error(e.message); }
      }
    });
  },

  // ===================== DEVICE CATEGORIES =====================
  async _renderDeviceCategories(container) {
    const items = await PMTS.db.getDeviceCategories();
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;padding:var(--space-md)">
          <strong>Device Categories (${items.length})</strong>
          <button class="btn btn-primary btn-sm" id="btn-add-devcat">+ Add</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Name</th><th>Department</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td><strong>${PMTS.utils.escapeHtml(i.name)}</strong></td>
                <td>${PMTS.utils.escapeHtml(i.departmentName || '—')}</td>
                <td>${i.active !== false ? '<span class="badge badge-green">Yes</span>' : '<span class="badge badge-red">No</span>'}</td>
                <td class="admin-actions">
                  <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminMaster._editDevCat('${i.id}')">Edit</button>
                  <button class="btn btn-ghost btn-sm text-danger" onclick="PMTS.screens.adminMaster._deleteMaster('deviceCategories','${i.id}')">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('btn-add-devcat').addEventListener('click', () => this._editDevCat());
  },

  async _editDevCat(id) {
    let item = {};
    if (id) {
      const doc = await firebase.firestore().collection('deviceCategories').doc(id).get();
      item = { id: doc.id, ...doc.data() };
    }
    const depts = await PMTS.db.getDepartments();
    PMTS.modal.open({
      title: id ? 'Edit Device Category' : 'Add Device Category',
      body: `
        <div class="form-group"><label class="form-label">Name *</label><input class="form-input" id="md-name" value="${PMTS.utils.escapeHtml(item.name || '')}"></div>
        <div class="form-group"><label class="form-label">Department</label>
          <select class="form-select" id="md-dept">
            <option value="">None</option>
            ${depts.map(d => `<option value="${d.id}" data-name="${PMTS.utils.escapeHtml(d.name)}" ${item.departmentId === d.id ? 'selected' : ''}>${PMTS.utils.escapeHtml(d.name)}</option>`).join('')}
          </select>
        </div>
      `,
      primaryLabel: 'Save',
      onPrimary: async () => {
        const name = document.getElementById('md-name').value.trim();
        if (!name) { PMTS.toast.error('Name required'); return; }
        const sel = document.getElementById('md-dept');
        const data = { name, departmentId: sel.value, departmentName: sel.selectedOptions[0]?.dataset.name || '', active: true };
        try {
          if (id) await PMTS.db.updateDoc('deviceCategories', id, data);
          else await PMTS.db.addDoc('deviceCategories', data);
          PMTS.modal.close(); PMTS.toast.success('Saved'); this._renderTab();
        } catch(e) { PMTS.toast.error(e.message); }
      }
    });
  },

  // ===================== OUTSOURCING COMPANIES =====================
  async _renderOutsourcingCompanies(container) {
    const items = await PMTS.db.getOutsourcingCompanies();
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;padding:var(--space-md)">
          <strong>Outsourcing Companies (${items.length})</strong>
          <button class="btn btn-primary btn-sm" id="btn-add-osco">+ Add</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Name</th><th>Contact</th><th>Phone</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td><strong>${PMTS.utils.escapeHtml(i.name)}</strong></td>
                <td>${PMTS.utils.escapeHtml(i.contactPerson || '—')}</td>
                <td>${PMTS.utils.escapeHtml(i.phone || '—')}</td>
                <td>${i.active !== false ? '<span class="badge badge-green">Yes</span>' : '<span class="badge badge-red">No</span>'}</td>
                <td class="admin-actions">
                  <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminMaster._editOsCo('${i.id}')">Edit</button>
                  <button class="btn btn-ghost btn-sm text-danger" onclick="PMTS.screens.adminMaster._deleteMaster('outsourcingCompanies','${i.id}')">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('btn-add-osco').addEventListener('click', () => this._editOsCo());
  },

  async _editOsCo(id) {
    let item = {};
    if (id) {
      const doc = await firebase.firestore().collection('outsourcingCompanies').doc(id).get();
      item = { id: doc.id, ...doc.data() };
    }
    PMTS.modal.open({
      title: id ? 'Edit Company' : 'Add Company',
      body: `
        <div class="form-group"><label class="form-label">Company Name *</label><input class="form-input" id="md-name" value="${PMTS.utils.escapeHtml(item.name || '')}"></div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Contact Person</label><input class="form-input" id="md-contact" value="${PMTS.utils.escapeHtml(item.contactPerson || '')}"></div>
          <div class="form-group"><label class="form-label">Phone</label><input class="form-input" id="md-phone" value="${PMTS.utils.escapeHtml(item.phone || '')}"></div>
        </div>
        <div class="form-group"><label class="form-label">Address</label><textarea class="form-input" id="md-address" rows="2">${PMTS.utils.escapeHtml(item.address || '')}</textarea></div>
      `,
      primaryLabel: 'Save',
      onPrimary: async () => {
        const name = document.getElementById('md-name').value.trim();
        if (!name) { PMTS.toast.error('Name required'); return; }
        const data = { name, contactPerson: document.getElementById('md-contact').value.trim(), phone: document.getElementById('md-phone').value.trim(), address: document.getElementById('md-address').value.trim(), active: true };
        try {
          if (id) await PMTS.db.updateDoc('outsourcingCompanies', id, data);
          else await PMTS.db.addDoc('outsourcingCompanies', data);
          PMTS.modal.close(); PMTS.toast.success('Saved'); this._renderTab();
        } catch(e) { PMTS.toast.error(e.message); }
      }
    });
  },

  // ===================== SLA RULES =====================
  async _renderSlaRules(container) {
    const items = await PMTS.db.getSlaRules();
    const depts = await PMTS.db.getDepartments();
    this._deptMap = {};
    depts.forEach(d => this._deptMap[d.id] = d.name);

    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;padding:var(--space-md)">
          <strong>SLA Rules (${items.length})</strong>
          <button class="btn btn-primary btn-sm" id="btn-add-sla">+ Add</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Department</th><th>Priority</th><th>Hours</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td>${PMTS.utils.escapeHtml(this._deptMap[i.departmentId] || i.departmentId || 'Default')}</td>
                <td>${PMTS.utils.getPriorityBadge(i.priority)}</td>
                <td><strong>${i.hours || 0}h</strong></td>
                <td>${i.active !== false ? '<span class="badge badge-green">Yes</span>' : '<span class="badge badge-red">No</span>'}</td>
                <td class="admin-actions">
                  <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminMaster._editSla('${i.id}')">Edit</button>
                  <button class="btn btn-ghost btn-sm text-danger" onclick="PMTS.screens.adminMaster._deleteMaster('slaRules','${i.id}')">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('btn-add-sla').addEventListener('click', () => this._editSla());
  },

  async _editSla(id) {
    let item = {};
    if (id) {
      const doc = await firebase.firestore().collection('slaRules').doc(id).get();
      item = { id: doc.id, ...doc.data() };
    }
    const depts = await PMTS.db.getDepartments();
    PMTS.modal.open({
      title: id ? 'Edit SLA Rule' : 'Add SLA Rule',
      body: `
        <div class="form-row">
          <div class="form-group"><label class="form-label">Department</label>
            <select class="form-select" id="md-dept">
              <option value="">Default (all)</option>
              ${depts.map(d => `<option value="${d.id}" ${item.departmentId === d.id ? 'selected' : ''}>${PMTS.utils.escapeHtml(d.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Priority *</label>
            <select class="form-select" id="md-priority">
              <option value="low" ${item.priority === 'low' ? 'selected' : ''}>Low</option>
              <option value="medium" ${item.priority === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${item.priority === 'high' ? 'selected' : ''}>High</option>
              <option value="critical" ${item.priority === 'critical' ? 'selected' : ''}>Critical</option>
            </select>
          </div>
        </div>
        <div class="form-group"><label class="form-label">SLA Hours *</label><input type="number" class="form-input" id="md-hours" value="${item.hours || ''}" min="1"></div>
      `,
      primaryLabel: 'Save',
      onPrimary: async () => {
        const hours = parseInt(document.getElementById('md-hours').value);
        if (!hours || hours < 1) { PMTS.toast.error('Valid hours required'); return; }
        const data = { departmentId: document.getElementById('md-dept').value, priority: document.getElementById('md-priority').value, hours, active: true };
        try {
          if (id) await PMTS.db.updateDoc('slaRules', id, data);
          else await PMTS.db.addDoc('slaRules', data);
          PMTS.modal.close(); PMTS.toast.success('Saved'); this._renderTab();
        } catch(e) { PMTS.toast.error(e.message); }
      }
    });
  },

  // ===================== STATUS MASTER =====================
  async _renderStatusMaster(container) {
    const items = await PMTS.db.getStatusMaster();
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;padding:var(--space-md)">
          <strong>Status Definitions (${items.length})</strong>
          <button class="btn btn-primary btn-sm" id="btn-add-status">+ Add</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Label</th><th>Key</th><th>Color</th><th>Order</th><th>Terminal</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td><span class="badge" style="background:${i.color || '#e0e0e0'};color:#fff">${PMTS.utils.escapeHtml(i.label || i.key)}</span></td>
                <td class="text-mono text-sm">${PMTS.utils.escapeHtml(i.key || '')}</td>
                <td><span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${i.color || '#ccc'}"></span> ${i.color || ''}</td>
                <td>${i.order ?? '—'}</td>
                <td>${i.terminal ? 'Yes' : 'No'}</td>
                <td class="admin-actions">
                  <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminMaster._editStatus('${i.id}')">Edit</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('btn-add-status').addEventListener('click', () => this._editStatus());
  },

  async _editStatus(id) {
    let item = {};
    if (id) {
      const doc = await firebase.firestore().collection('statusMaster').doc(id).get();
      item = { id: doc.id, ...doc.data() };
    }
    PMTS.modal.open({
      title: id ? 'Edit Status' : 'Add Status',
      body: `
        <div class="form-row">
          <div class="form-group"><label class="form-label">Key *</label><input class="form-input" id="md-key" value="${item.key || ''}" placeholder="e.g. in-progress" ${id ? 'disabled' : ''}></div>
          <div class="form-group"><label class="form-label">Label *</label><input class="form-input" id="md-label" value="${PMTS.utils.escapeHtml(item.label || '')}"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Color</label><input type="color" class="form-input" id="md-color" value="${item.color || '#0052CC'}"></div>
          <div class="form-group"><label class="form-label">Sort Order</label><input type="number" class="form-input" id="md-order" value="${item.order ?? 0}"></div>
        </div>
        <div class="form-group"><label><input type="checkbox" id="md-terminal" ${item.terminal ? 'checked' : ''}> Terminal status (closes ticket)</label></div>
      `,
      primaryLabel: 'Save',
      onPrimary: async () => {
        const key = (document.getElementById('md-key').value || '').trim();
        const label = document.getElementById('md-label').value.trim();
        if (!key || !label) { PMTS.toast.error('Key and label required'); return; }
        const data = { key, label, color: document.getElementById('md-color').value, order: parseInt(document.getElementById('md-order').value) || 0, terminal: document.getElementById('md-terminal').checked };
        try {
          if (id) await PMTS.db.updateDoc('statusMaster', id, data);
          else await PMTS.db.addDoc('statusMaster', data);
          PMTS.modal.close(); PMTS.toast.success('Saved'); this._renderTab();
        } catch(e) { PMTS.toast.error(e.message); }
      }
    });
  },

  // ===================== GENERIC DELETE =====================
  async _deleteMaster(collection, id) {
    const confirmed = await PMTS.modal.confirm('Delete this item? This cannot be undone.', 'Confirm Delete');
    if (!confirmed) return;
    try {
      await PMTS.db.deleteDoc(collection, id);
      PMTS.toast.success('Deleted');
      this._renderTab();
    } catch(e) { PMTS.toast.error(e.message); }
  }
};
