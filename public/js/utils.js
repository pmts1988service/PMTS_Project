/**
 * PMTS Utilities
 * Shared helpers used across the application
 */
var PMTS = window.PMTS || {};

PMTS.utils = {
  // ── DOM Helpers ────────────────────────────────────────────────
  $(selector, parent) {
    return (parent || document).querySelector(selector);
  },

  $$(selector, parent) {
    return Array.from((parent || document).querySelectorAll(selector));
  },

  /**
   * Create DOM element with attributes and children
   */
  el(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [key, val] of Object.entries(attrs)) {
        if (key === 'className') el.className = val;
        else if (key === 'innerHTML') el.innerHTML = val;
        else if (key === 'textContent') el.textContent = val;
        else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), val);
        else if (key === 'dataset') Object.assign(el.dataset, val);
        else if (key === 'style' && typeof val === 'object') Object.assign(el.style, val);
        else el.setAttribute(key, val);
      }
    }
    for (const child of children) {
      if (typeof child === 'string') el.appendChild(document.createTextNode(child));
      else if (child) el.appendChild(child);
    }
    return el;
  },

  /**
   * Set innerHTML and initialize Lucide icons
   */
  render(container, html) {
    if (typeof container === 'string') container = document.querySelector(container);
    container.innerHTML = html;
    if (window.lucide) lucide.createIcons();
    return container;
  },

  // ── Date & Time ───────────────────────────────────────────────
  formatDate(dateOrTimestamp) {
    if (!dateOrTimestamp) return '—';
    const d = dateOrTimestamp.toDate ? dateOrTimestamp.toDate() : new Date(dateOrTimestamp);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  formatDateTime(dateOrTimestamp) {
    if (!dateOrTimestamp) return '—';
    const d = dateOrTimestamp.toDate ? dateOrTimestamp.toDate() : new Date(dateOrTimestamp);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  },

  formatTime(dateOrTimestamp) {
    if (!dateOrTimestamp) return '—';
    const d = dateOrTimestamp.toDate ? dateOrTimestamp.toDate() : new Date(dateOrTimestamp);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  },

  /**
   * Relative age: "2h", "1d", "3d"
   */
  formatAge(dateOrTimestamp) {
    if (!dateOrTimestamp) return '—';
    const d = dateOrTimestamp.toDate ? dateOrTimestamp.toDate() : new Date(dateOrTimestamp);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    return `${days}d`;
  },

  /**
   * Get current month key: "2026-03"
   */
  getMonthKey(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  // ── SLA Helpers ───────────────────────────────────────────────
  getSlaStatus(ticket) {
    if (!ticket.sla || !ticket.sla.dueDatetime) {
      return { band: 'gray', color: '#97A0AF', label: 'No SLA', percent: 0 };
    }
    const now = Date.now();
    const created = ticket.createdAt.toDate ? ticket.createdAt.toDate().getTime() : new Date(ticket.createdAt).getTime();
    const due = ticket.sla.dueDatetime.toDate ? ticket.sla.dueDatetime.toDate().getTime() : new Date(ticket.sla.dueDatetime).getTime();
    const pauseMs = (ticket.sla.totalPauseMinutes || 0) * 60 * 1000;

    const effectiveElapsed = (now - created) - pauseMs;
    const totalSla = due - created;
    if (totalSla <= 0) return { band: 'gray', color: '#97A0AF', label: 'No SLA', percent: 0 };

    const percent = (effectiveElapsed / totalSla) * 100;

    if (percent >= 100) return { band: 'red', color: '#DE350B', label: 'Breached', percent };
    if (percent >= 90)  return { band: 'orange', color: '#FF5630', label: 'Critical', percent };
    if (percent >= 75)  return { band: 'yellow', color: '#FFAB00', label: 'Warning', percent };
    return { band: 'green', color: '#36B37E', label: 'Within SLA', percent };
  },

  getSlaHtml(ticket) {
    const s = this.getSlaStatus(ticket);
    return `<span class="sla-dot sla-${s.band}" title="${s.label} (${Math.round(s.percent)}%)"></span>`;
  },

  // ── Status Helpers ────────────────────────────────────────────
  statusColors: {
    'received':                   { bg: '#DEEBFF', color: '#0052CC' },
    'in-progress':                { bg: '#FFF0B3', color: '#7A5C00' },
    'sent-to-outsourcing':        { bg: '#FFE0CC', color: '#BF2600' },
    'received-from-outsourcing':  { bg: '#E3FCEF', color: '#006644' },
    'ready-to-deliver':           { bg: '#E3FCEF', color: '#006644' },
    'repaired-and-delivered':     { bg: '#E3FCEF', color: '#006644' },
    'delivered-without-repair':   { bg: '#F4F5F7', color: '#6B778C' },
    'attended':                   { bg: '#FFF0B3', color: '#7A5C00' },
    'waiting-for-part':           { bg: '#FFE0CC', color: '#BF2600' },
    'completed':                  { bg: '#E3FCEF', color: '#006644' },
    'brought-to-sc':              { bg: '#DEEBFF', color: '#0052CC' },
  },

  statusLabels: {
    'received':                   'Received',
    'in-progress':                'In-progress',
    'sent-to-outsourcing':        'At Outsourcing',
    'received-from-outsourcing':  'Received from OS',
    'ready-to-deliver':           'Ready to Deliver',
    'repaired-and-delivered':     'Repaired & Delivered',
    'delivered-without-repair':   'Delivered (No Repair)',
    'attended':                   'Attended',
    'waiting-for-part':           'Waiting for Part',
    'completed':                  'Completed',
    'brought-to-sc':              'Brought to SC',
  },

  getStatusBadge(status) {
    const c = this.statusColors[status] || { bg: '#F4F5F7', color: '#6B778C' };
    const label = this.statusLabels[status] || status;
    return `<span class="status-badge" style="background:${c.bg};color:${c.color}">${label}</span>`;
  },

  // ── Priority ──────────────────────────────────────────────────
  getPriorityBadge(priority) {
    const map = {
      low:      { css: 'badge-gray', icon: '↓' },
      medium:   { css: 'badge-blue', icon: '→' },
      high:     { css: 'badge-amber', icon: '↑' },
      critical: { css: 'badge-red', icon: '‼' },
    };
    const p = map[priority] || map.medium;
    return `<span class="badge ${p.css}">${p.icon} ${priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : 'Medium'}</span>`;
  },

  // ── Source ────────────────────────────────────────────────────
  getSourceIcon(source) {
    const map = {
      'whatsapp': '<i data-lucide="message-circle" class="w-4 h-4"></i> WhatsApp',
      'email':    '<i data-lucide="mail" class="w-4 h-4"></i> Email',
      'phone':    '<i data-lucide="phone" class="w-4 h-4"></i> Phone',
      'walk-in':  '<i data-lucide="footprints" class="w-4 h-4"></i> Walk-in',
    };
    return map[source] || source || '—';
  },

  // ── String Helpers ────────────────────────────────────────────
  truncate(str, len) {
    if (!str) return '—';
    return str.length > len ? str.substring(0, len) + '…' : str;
  },

  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /**
   * Build searchable text for a ticket
   */
  buildSearchableText(ticket) {
    return [
      ticket.ticketNumber,
      ticket.customer?.contactPersonName,
      ticket.customer?.organizationName,
      ticket.customer?.phone,
      ticket.customer?.email,
      ticket.device?.deviceName,
      ticket.device?.model,
      ticket.device?.serialNumber,
      ticket.natureOfComplaint,
    ].filter(Boolean).join(' ').toLowerCase();
  },

  // ── Validation ────────────────────────────────────────────────
  isValidPhone(phone) {
    return /^\+?\d{10,15}$/.test(phone.replace(/[\s-]/g, ''));
  },

  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  },

  // ── Currency ──────────────────────────────────────────────────
  formatCurrency(amount) {
    if (amount == null || amount === '') return '—';
    return '₹' + Number(amount).toLocaleString('en-IN');
  },

  // ── Debounce ──────────────────────────────────────────────────
  debounce(fn, ms) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  },

  // ── Idle Timeout ──────────────────────────────────────────────
  _idleTimer: null,
  _idleMinutes: 30,

  startIdleTimer() {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    const reset = () => {
      clearTimeout(this._idleTimer);
      this._idleTimer = setTimeout(() => {
        if (PMTS.auth && PMTS.auth.currentUser) {
          PMTS.toast.warning('Session expired due to inactivity');
          PMTS.auth.signOut();
        }
      }, this._idleMinutes * 60 * 1000);
    };
    events.forEach(e => document.addEventListener(e, reset, { passive: true }));
    reset();
  },

  stopIdleTimer() {
    clearTimeout(this._idleTimer);
  },

  // ── Generate ID ───────────────────────────────────────────────
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
  }
};
