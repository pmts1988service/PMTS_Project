/**
 * PMTS Filter Bar Component
 */
var PMTS = window.PMTS || {};

PMTS.filters = {
  _state: {},
  _listeners: [],

  /**
   * Render filter bar into a container
   * @param {HTMLElement|string} container
   * @param {Object} config - { statuses, departments, priorities, sources, users }
   * @param {Function} onChange - called with current filter state
   */
  render(container, config, onChange) {
    if (typeof container === 'string') container = document.querySelector(container);
    this._state = this._loadState();

    const statusOpts = (config.statuses || [])
      .map(s => `<option value="${s.id}" ${this._state.status === s.id ? 'selected' : ''}>${s.label}</option>`)
      .join('');

    const deptOpts = (config.departments || [])
      .map(d => `<option value="${d.id}" ${this._state.departmentId === d.id ? 'selected' : ''}>${d.name}</option>`)
      .join('');

    const priorityOpts = ['low', 'medium', 'high', 'critical']
      .map(p => `<option value="${p}" ${this._state.priority === p ? 'selected' : ''}>${p.charAt(0).toUpperCase() + p.slice(1)}</option>`)
      .join('');

    const sourceOpts = ['whatsapp', 'email', 'phone', 'walk-in']
      .map(s => `<option value="${s}" ${this._state.source === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`)
      .join('');

    container.innerHTML = `
      <div class="filter-bar">
        <div class="filter-search-wrap">
          <span class="search-icon"><i data-lucide="search" style="width:14px;height:14px"></i></span>
          <input type="text" class="form-input" placeholder="Search tickets..." id="filter-search" value="${this._state.search || ''}">
        </div>
        <select class="form-select" id="filter-status">
          <option value="">All Statuses</option>
          ${statusOpts}
        </select>
        <select class="form-select" id="filter-dept">
          <option value="">All Departments</option>
          ${deptOpts}
        </select>
        <select class="form-select" id="filter-priority">
          <option value="">All Priorities</option>
          ${priorityOpts}
        </select>
        <select class="form-select" id="filter-source">
          <option value="">All Sources</option>
          ${sourceOpts}
        </select>
        <button class="btn btn-ghost btn-sm" id="filter-clear">Clear</button>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    // Bind events
    const fireChange = PMTS.utils.debounce(() => {
      this._saveState();
      onChange(this.getState());
    }, 200);

    container.querySelector('#filter-search').addEventListener('input', (e) => {
      this._state.search = e.target.value;
      fireChange();
    });

    ['status', 'dept', 'priority', 'source'].forEach(key => {
      const el = container.querySelector(`#filter-${key}`);
      el.addEventListener('change', () => {
        const map = { status: 'status', dept: 'departmentId', priority: 'priority', source: 'source' };
        this._state[map[key]] = el.value || undefined;
        fireChange();
      });
    });

    container.querySelector('#filter-clear').addEventListener('click', () => {
      this._state = {};
      container.querySelectorAll('select').forEach(s => s.value = '');
      container.querySelector('#filter-search').value = '';
      this._saveState();
      onChange(this.getState());
    });
  },

  getState() {
    const s = {};
    if (this._state.search) s.search = this._state.search;
    if (this._state.status) s.status = this._state.status;
    if (this._state.departmentId) s.departmentId = this._state.departmentId;
    if (this._state.priority) s.priority = this._state.priority;
    if (this._state.source) s.source = this._state.source;
    return s;
  },

  /**
   * Apply a filter programmatically (e.g., from summary card click)
   */
  applyFilter(key, value) {
    this._state[key] = value;
    const el = document.querySelector(`#filter-${key === 'departmentId' ? 'dept' : key}`);
    if (el) el.value = value;
    this._saveState();
  },

  _saveState() {
    try { sessionStorage.setItem('pmts_filters', JSON.stringify(this._state)); } catch (e) {}
  },

  _loadState() {
    try {
      const s = sessionStorage.getItem('pmts_filters');
      return s ? JSON.parse(s) : {};
    } catch (e) { return {}; }
  }
};
