/**
 * PMTS Modal Component
 */
var PMTS = window.PMTS || {};

PMTS.modal = {
  _stack: [],

  /**
   * Open a modal
   * @param {Object} options - { title, content (HTML), footer (HTML), size: 'sm'|'md', onClose }
   * @returns {HTMLElement} The overlay element
   */
  open(options) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal ${options.size === 'sm' ? 'modal-sm' : ''}">
        <div class="modal-header">
          <h3 class="modal-title">${options.title || ''}</h3>
          <button class="modal-close" data-modal-close>×</button>
        </div>
        <div class="modal-body">
          ${options.content || ''}
        </div>
        ${options.footer ? `<div class="modal-footer">${options.footer}</div>` : ''}
      </div>
    `;

    document.body.appendChild(overlay);

    // Animate in
    requestAnimationFrame(() => overlay.classList.add('active'));

    // Close handlers
    const close = () => this.close(overlay, options.onClose);
    overlay.querySelector('[data-modal-close]').addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    // Esc key
    const escHandler = (e) => {
      if (e.key === 'Escape' && this._stack[this._stack.length - 1] === overlay) {
        close();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);
    overlay._escHandler = escHandler;

    this._stack.push(overlay);

    // Init icons
    if (window.lucide) lucide.createIcons();

    return overlay;
  },

  /**
   * Close a modal
   */
  close(overlay, onCloseCb) {
    if (!overlay) {
      overlay = this._stack.pop();
    } else {
      const idx = this._stack.indexOf(overlay);
      if (idx >= 0) this._stack.splice(idx, 1);
    }
    if (!overlay) return;

    if (overlay._escHandler) {
      document.removeEventListener('keydown', overlay._escHandler);
    }
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 300);
    if (onCloseCb) onCloseCb();
  },

  /**
   * Confirm dialog
   */
  confirm(message, title) {
    return new Promise((resolve) => {
      const overlay = this.open({
        title: title || 'Confirm',
        size: 'sm',
        content: `<p>${message}</p>`,
        footer: `
          <button class="btn btn-secondary" data-modal-close>Cancel</button>
          <button class="btn btn-primary" id="modal-confirm-btn">Confirm</button>
        `,
        onClose: () => resolve(false),
      });

      overlay.querySelector('#modal-confirm-btn').addEventListener('click', () => {
        this.close(overlay);
        resolve(true);
      });
    });
  },

  /**
   * Prompt dialog with input
   */
  prompt(message, title, defaultValue) {
    return new Promise((resolve) => {
      const overlay = this.open({
        title: title || 'Input',
        size: 'sm',
        content: `
          <p class="mb-md">${message}</p>
          <input type="text" class="form-input" id="modal-prompt-input" value="${defaultValue || ''}">
        `,
        footer: `
          <button class="btn btn-secondary" data-modal-close>Cancel</button>
          <button class="btn btn-primary" id="modal-prompt-btn">OK</button>
        `,
        onClose: () => resolve(null),
      });

      const input = overlay.querySelector('#modal-prompt-input');
      input.focus();

      const submit = () => {
        const val = input.value.trim();
        this.close(overlay);
        resolve(val);
      };

      overlay.querySelector('#modal-prompt-btn').addEventListener('click', submit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submit();
      });
    });
  }
};
