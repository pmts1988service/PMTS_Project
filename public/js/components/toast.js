/**
 * PMTS Toast Notifications
 */
var PMTS = window.PMTS || {};

PMTS.toast = {
  _container: null,

  get container() {
    if (!this._container) this._container = document.getElementById('toast-container');
    return this._container;
  },

  show(message, type, duration) {
    duration = duration || 5000;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span>${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;
    this.container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, duration);
  },

  success(msg) { this.show(msg, 'success'); },
  error(msg)   { this.show(msg, 'error', 8000); },
  warning(msg) { this.show(msg, 'warning'); },
  info(msg)    { this.show(msg, 'info'); },
};
