/**
 * PMTS Admin – User Management Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.adminUsers = {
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
        <h2 class="page-title">User Management</h2>
        <button class="btn btn-primary" id="btn-add-user">
          <i data-lucide="user-plus" style="width:16px;height:16px"></i> Add User
        </button>
      </div>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Department</th>
              <th>Phone</th>
              <th>Status</th>
              <th>Last Login</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="users-tbody">
            <tr><td colspan="8" class="table-empty">Loading...</td></tr>
          </tbody>
        </table>
      </div>
    `;
    if (window.lucide) lucide.createIcons();

    document.getElementById('btn-add-user').addEventListener('click', () => this._showUserModal());

    this._departments = await PMTS.db.getDepartments();
    this._loadUsers();
  },

  _departments: [],

  async _loadUsers() {
    const users = await PMTS.db.getUsers();
    const tbody = document.getElementById('users-tbody');
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="table-empty">No users found</td></tr>';
      return;
    }
    tbody.innerHTML = users.map(u => `
      <tr>
        <td><strong>${PMTS.utils.escapeHtml(u.displayName || '—')}</strong></td>
        <td class="text-sm">${PMTS.utils.escapeHtml(u.email || '')}</td>
        <td><span class="badge badge-blue">${PMTS.utils.escapeHtml(u.role || '—')}</span></td>
        <td class="text-sm">${PMTS.utils.escapeHtml(u.departmentName || '—')}</td>
        <td class="text-sm">${PMTS.utils.escapeHtml(u.phone || '—')}</td>
        <td>${u.disabled ? '<span class="badge badge-red">Disabled</span>' : '<span class="badge badge-green">Active</span>'}</td>
        <td class="text-sm">${u.lastLogin ? PMTS.utils.formatDateTime(u.lastLogin) : '—'}</td>
        <td class="admin-actions">
          <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminUsers._showUserModal('${u.id}')">Edit</button>
          <button class="btn btn-ghost btn-sm" onclick="PMTS.screens.adminUsers._toggleUser('${u.id}', ${!u.disabled})">${u.disabled ? 'Enable' : 'Disable'}</button>
        </td>
      </tr>
    `).join('');
  },

  async _showUserModal(userId) {
    const isEdit = !!userId;
    let user = {};
    if (isEdit) {
      const doc = await firebase.firestore().collection('users').doc(userId).get();
      user = { id: doc.id, ...doc.data() };
    }

    const deptOptions = this._departments.map(d =>
      `<option value="${d.id}" ${user.departmentId === d.id ? 'selected' : ''}>${PMTS.utils.escapeHtml(d.name)}</option>`
    ).join('');

    const roles = ['admin', 'reception', 'technician', 'department-head', 'viewer'];
    const roleOptions = roles.map(r =>
      `<option value="${r}" ${user.role === r ? 'selected' : ''}>${r}</option>`
    ).join('');

    PMTS.modal.open({
      title: isEdit ? 'Edit User' : 'Add User',
      body: `
        <div class="form-group">
          <label class="form-label">Full Name *</label>
          <input type="text" class="form-input" id="user-name" value="${PMTS.utils.escapeHtml(user.displayName || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label">Email *</label>
          <input type="email" class="form-input" id="user-email" value="${PMTS.utils.escapeHtml(user.email || '')}" ${isEdit ? 'disabled' : 'required'}>
        </div>
        ${!isEdit ? `
        <div class="form-group">
          <label class="form-label">Temporary Password *</label>
          <input type="text" class="form-input" id="user-password" placeholder="Min 8 characters" required>
        </div>` : ''}
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Role *</label>
            <select class="form-select" id="user-role">${roleOptions}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Department</label>
            <select class="form-select" id="user-dept">
              <option value="">None</option>
              ${deptOptions}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Phone</label>
          <input type="tel" class="form-input" id="user-phone" value="${PMTS.utils.escapeHtml(user.phone || '')}">
        </div>
      `,
      primaryLabel: isEdit ? 'Update' : 'Create User',
      onPrimary: async () => {
        const name = document.getElementById('user-name').value.trim();
        const email = document.getElementById('user-email')?.value.trim();
        const role = document.getElementById('user-role').value;
        const deptId = document.getElementById('user-dept').value;
        const phone = document.getElementById('user-phone').value.trim();
        const deptName = deptId ? (this._departments.find(d => d.id === deptId)?.name || '') : '';

        if (!name) { PMTS.toast.error('Name is required'); return; }

        try {
          if (isEdit) {
            await firebase.firestore().collection('users').doc(userId).update({
              displayName: name,
              role,
              departmentId: deptId,
              departmentName: deptName,
              phone,
              updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            PMTS.toast.success('User updated');
          } else {
            const password = document.getElementById('user-password').value;
            if (!email) { PMTS.toast.error('Email is required'); return; }
            if (!password || password.length < 8) { PMTS.toast.error('Password must be at least 8 characters'); return; }

            // Call Cloud Function to create Firebase Auth user
            const createUser = firebase.functions().httpsCallable('createUser');
            await createUser({ email, password, displayName: name, role, departmentId: deptId, departmentName: deptName, phone });
            PMTS.toast.success('User created');
          }
          PMTS.modal.close();
          this._loadUsers();
        } catch (err) {
          console.error('Error saving user:', err);
          PMTS.toast.error(err.message || 'Failed to save user');
        }
      }
    });
  },

  async _toggleUser(userId, disable) {
    const confirmed = await PMTS.modal.confirm(
      `Are you sure you want to ${disable ? 'disable' : 'enable'} this user?`,
      `${disable ? 'Disable' : 'Enable'} User`
    );
    if (!confirmed) return;
    try {
      await firebase.firestore().collection('users').doc(userId).update({
        disabled: disable,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      PMTS.toast.success(`User ${disable ? 'disabled' : 'enabled'}`);
      this._loadUsers();
    } catch (err) {
      PMTS.toast.error('Failed to update user');
    }
  }
};
