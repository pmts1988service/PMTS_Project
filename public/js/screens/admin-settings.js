/**
 * PMTS Admin – Settings Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.adminSettings = {
  async render() {
    if (!PMTS.auth.isAdmin()) {
      PMTS.toast.error('Admin access required');
      PMTS.router.navigate('/dashboard');
      return;
    }
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = '<div class="skeleton" style="height:400px"></div>';

    const settings = await PMTS.db.getAppSettings() || {};

    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Application Settings</h2>
      </div>

      <form id="settings-form" class="card" style="padding:var(--space-lg)">
        <h3 class="form-section-title">Company Information</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Company Name</label>
            <input class="form-input" id="s-companyName" value="${PMTS.utils.escapeHtml(settings.companyName || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">Company Short Name</label>
            <input class="form-input" id="s-companyShortName" value="${PMTS.utils.escapeHtml(settings.companyShortName || '')}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Address</label>
          <textarea class="form-input" id="s-address" rows="2">${PMTS.utils.escapeHtml(settings.address || '')}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input class="form-input" id="s-phone" value="${PMTS.utils.escapeHtml(settings.phone || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">Email</label>
            <input class="form-input" id="s-email" value="${PMTS.utils.escapeHtml(settings.email || '')}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">GST Number</label>
          <input class="form-input" id="s-gst" value="${PMTS.utils.escapeHtml(settings.gstNumber || '')}">
        </div>

        <h3 class="form-section-title">Print Settings</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Goods Receipt Copies</label>
            <input type="number" class="form-input" id="s-grCopies" value="${settings.goodsReceiptCopies || 2}" min="1" max="5">
          </div>
          <div class="form-group">
            <label class="form-label">Delivery Note Copies</label>
            <input type="number" class="form-input" id="s-dnCopies" value="${settings.deliveryNoteCopies || 2}" min="1" max="5">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Terms & Conditions (Goods Receipt)</label>
          <textarea class="form-input" id="s-grTerms" rows="4">${PMTS.utils.escapeHtml(settings.goodsReceiptTerms || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Terms & Conditions (Delivery Note)</label>
          <textarea class="form-input" id="s-dnTerms" rows="4">${PMTS.utils.escapeHtml(settings.deliveryNoteTerms || '')}</textarea>
        </div>

        <h3 class="form-section-title">WhatsApp Integration</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">WhatsApp API URL</label>
            <input class="form-input" id="s-waUrl" value="${PMTS.utils.escapeHtml(settings.whatsappApiUrl || '')}" placeholder="https://api.example.com">
          </div>
          <div class="form-group">
            <label class="form-label">API Token</label>
            <input type="password" class="form-input" id="s-waToken" value="${settings.whatsappApiToken ? '••••••' : ''}" placeholder="Bearer token">
          </div>
        </div>
        <div class="form-group">
          <label><input type="checkbox" id="s-waEnabled" ${settings.whatsappEnabled ? 'checked' : ''}> Enable WhatsApp notifications</label>
        </div>

        <h3 class="form-section-title">General</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Idle Timeout (minutes)</label>
            <input type="number" class="form-input" id="s-idle" value="${settings.idleTimeoutMinutes || 30}" min="5" max="120">
          </div>
          <div class="form-group">
            <label class="form-label">Ticket Number Prefix</label>
            <input class="form-input" id="s-prefix" value="${PMTS.utils.escapeHtml(settings.ticketPrefix || '')}" placeholder="e.g. CC">
          </div>
        </div>

        <div style="margin-top:var(--space-lg);display:flex;gap:var(--space-sm)">
          <button type="submit" class="btn btn-primary">Save Settings</button>
          <button type="button" class="btn btn-secondary" id="btn-reset-settings">Reset</button>
        </div>
      </form>
    `;

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await this._save(settings);
    });

    document.getElementById('btn-reset-settings').addEventListener('click', () => this.render());
  },

  async _save(existing) {
    const data = {
      companyName: document.getElementById('s-companyName').value.trim(),
      companyShortName: document.getElementById('s-companyShortName').value.trim(),
      address: document.getElementById('s-address').value.trim(),
      phone: document.getElementById('s-phone').value.trim(),
      email: document.getElementById('s-email').value.trim(),
      gstNumber: document.getElementById('s-gst').value.trim(),
      goodsReceiptCopies: parseInt(document.getElementById('s-grCopies').value) || 2,
      deliveryNoteCopies: parseInt(document.getElementById('s-dnCopies').value) || 2,
      goodsReceiptTerms: document.getElementById('s-grTerms').value.trim(),
      deliveryNoteTerms: document.getElementById('s-dnTerms').value.trim(),
      whatsappApiUrl: document.getElementById('s-waUrl').value.trim(),
      whatsappEnabled: document.getElementById('s-waEnabled').checked,
      idleTimeoutMinutes: parseInt(document.getElementById('s-idle').value) || 30,
      ticketPrefix: document.getElementById('s-prefix').value.trim(),
    };

    // Only update token if user changed from placeholder
    const tokenVal = document.getElementById('s-waToken').value;
    if (tokenVal && tokenVal !== '••••••') {
      data.whatsappApiToken = tokenVal;
    }

    try {
      await PMTS.db.saveAppSettings(data);
      PMTS.toast.success('Settings saved');
    } catch(e) {
      console.error('Save settings error:', e);
      PMTS.toast.error('Failed to save settings');
    }
  }
};
