/**
 * PMTS Create Ticket Modal
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.ticketCreate = {
  _departments: [],
  _categories: [],
  _overlay: null,

  async open(defaults) {
    defaults = defaults || {};

    // Load master data
    const [departments, categories] = await Promise.all([
      PMTS.db.getDepartments(),
      PMTS.db.getDeviceCategories(),
    ]);
    this._departments = departments;
    this._categories = categories;

    const deptOptions = departments.map(d =>
      `<option value="${d.id}" data-name="${PMTS.utils.escapeHtml(d.name)}" data-head-uid="${d.headUserId || ''}" data-head-name="${PMTS.utils.escapeHtml(d.headUserName || '')}">${PMTS.utils.escapeHtml(d.name)}</option>`
    ).join('');

    const catOptions = categories.map(c =>
      `<option value="${c.id}" data-name="${PMTS.utils.escapeHtml(c.name)}">${PMTS.utils.escapeHtml(c.name)}</option>`
    ).join('');

    const isWalkIn = defaults.source === 'walk-in';

    this._overlay = PMTS.modal.open({
      title: 'Create New Ticket',
      content: `
        <form id="create-ticket-form">
          <!-- CUSTOMER SECTION -->
          <div class="form-section-title" style="margin-top:0">Customer</div>

          <div class="form-group mb-md">
            <label class="form-label">Type</label>
            <div class="flex gap-lg">
              <label class="form-checkbox">
                <input type="radio" name="customerType" value="individual" checked> Individual
              </label>
              <label class="form-checkbox">
                <input type="radio" name="customerType" value="organization"> Organization
              </label>
            </div>
          </div>

          <div class="form-group mb-md hidden" id="org-name-group">
            <label class="form-label" for="tc-org">Organization Name</label>
            <input type="text" id="tc-org" class="form-input" placeholder="Organization name">
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-name">Contact Person <span class="required">*</span></label>
              <input type="text" id="tc-name" class="form-input" placeholder="Full name" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-phone">Phone <span class="required">*</span></label>
              <div class="flex gap-xs">
                <input type="tel" id="tc-phone" class="form-input" placeholder="+91XXXXXXXXXX" required style="flex:1">
                <button type="button" class="btn btn-ghost btn-sm" id="tc-phone-lookup" title="Lookup customer">
                  <i data-lucide="search" style="width:14px;height:14px"></i>
                </button>
              </div>
              <div id="tc-customer-match" class="text-sm mt-sm hidden"></div>
            </div>
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-phone-alt">Alt Phone</label>
              <input type="tel" id="tc-phone-alt" class="form-input" placeholder="Alternative phone">
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-email">Email</label>
              <input type="email" id="tc-email" class="form-input" placeholder="email@example.com">
            </div>
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-address">Address</label>
              <textarea id="tc-address" class="form-textarea" rows="2" placeholder="Address"></textarea>
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-gst">GST Number</label>
              <input type="text" id="tc-gst" class="form-input" placeholder="GST number">
            </div>
          </div>

          <!-- DEVICE SECTION -->
          <div class="form-section-title">Device</div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-category">Category <span class="required">*</span></label>
              <select id="tc-category" class="form-select" required>
                <option value="">Select category</option>
                ${catOptions}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-device">Device Name / Brand <span class="required">*</span></label>
              <input type="text" id="tc-device" class="form-input" placeholder="e.g. Dell Inspiron 15" required>
            </div>
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-model">Model</label>
              <input type="text" id="tc-model" class="form-input" placeholder="Model number">
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-serial">Serial Number</label>
              <input type="text" id="tc-serial" class="form-input" placeholder="Serial number">
              <div id="tc-dup-warning" class="text-sm hidden" style="color:var(--color-warning)"></div>
            </div>
          </div>

          <div class="form-group mb-md">
            <label class="form-checkbox">
              <input type="checkbox" id="tc-walkin" ${isWalkIn ? 'checked' : ''}> Walk-in Device (customer leaving device at service center)
            </label>
          </div>

          <div id="walkin-fields" class="${isWalkIn ? '' : 'hidden'}">
            <div class="form-group mb-md">
              <label class="form-label" for="tc-condition">Condition on Receipt</label>
              <textarea id="tc-condition" class="form-textarea" rows="2" placeholder="Scratches, dents, damage notes..."></textarea>
            </div>

            <div class="form-group mb-md">
              <label class="form-label" for="tc-accessories">Accessories Handed Over</label>
              <input type="text" id="tc-accessories" class="form-input" placeholder="Type and press Enter (e.g. Charger, Battery, Bag)">
              <div id="tc-accessories-tags" class="flex gap-xs flex-wrap mt-sm"></div>
            </div>
          </div>

          <!-- SERVICE SECTION -->
          <div class="form-section-title">Service</div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-dept">Department <span class="required">*</span></label>
              <select id="tc-dept" class="form-select" required>
                <option value="">Select department</option>
                ${deptOptions}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-priority">Priority</label>
              <select id="tc-priority" class="form-select">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div class="form-group mb-md">
            <label class="form-label" for="tc-complaint">Nature of Complaint <span class="required">*</span></label>
            <textarea id="tc-complaint" class="form-textarea" rows="3" placeholder="Describe the issue..." required></textarea>
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-basis">Service Basis <span class="required">*</span></label>
              <select id="tc-basis" class="form-select" required>
                <option value="chargeable">Chargeable</option>
                <option value="warranty">Warranty</option>
                <option value="amc">AMC</option>
                <option value="foc">Free of Charge</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-cost">Estimated Cost (₹)</label>
              <input type="number" id="tc-cost" class="form-input" placeholder="0" min="0">
            </div>
          </div>

          <div class="form-row mb-md">
            <div class="form-group">
              <label class="form-label" for="tc-warranty-ref">Warranty/AMC Ref</label>
              <input type="text" id="tc-warranty-ref" class="form-input" placeholder="Contract ID">
            </div>
            <div class="form-group">
              <label class="form-label" for="tc-tags">Tags</label>
              <input type="text" id="tc-tags" class="form-input" placeholder="Type and press Enter">
              <div id="tc-tags-list" class="flex gap-xs flex-wrap mt-sm"></div>
            </div>
          </div>

          <div class="form-group mb-md">
            <label class="form-label">Source</label>
            <div class="flex gap-lg">
              <label class="form-checkbox">
                <input type="radio" name="source" value="phone" ${!isWalkIn ? 'checked' : ''}> Phone
              </label>
              <label class="form-checkbox">
                <input type="radio" name="source" value="walk-in" ${isWalkIn ? 'checked' : ''}> Walk-in
              </label>
              <label class="form-checkbox">
                <input type="radio" name="source" value="email"> Email
              </label>
            </div>
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-secondary" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="tc-submit">
          Create Ticket
        </button>
      `
    });

    if (window.lucide) lucide.createIcons();
    this._bindEvents();
  },

  _tags: [],
  _accessories: [],

  _bindEvents() {
    this._tags = [];
    this._accessories = [];

    // Customer type toggle
    document.querySelectorAll('[name="customerType"]').forEach(radio => {
      radio.addEventListener('change', () => {
        const orgGroup = document.getElementById('org-name-group');
        orgGroup.classList.toggle('hidden', radio.value !== 'organization' || !radio.checked);
      });
    });

    // Walk-in toggle
    document.getElementById('tc-walkin').addEventListener('change', (e) => {
      document.getElementById('walkin-fields').classList.toggle('hidden', !e.target.checked);
      // Auto set source
      const walkInRadio = document.querySelector('[name="source"][value="walk-in"]');
      const phoneRadio = document.querySelector('[name="source"][value="phone"]');
      if (e.target.checked) walkInRadio.checked = true;
      else phoneRadio.checked = true;
    });

    // Phone lookup
    document.getElementById('tc-phone-lookup').addEventListener('click', async () => {
      const phone = document.getElementById('tc-phone').value.trim();
      if (!phone) return;
      const customer = await PMTS.db.searchCustomerByPhone(phone);
      const matchDiv = document.getElementById('tc-customer-match');
      if (customer) {
        matchDiv.innerHTML = `<span class="badge badge-green">Existing customer: ${customer.totalTickets || 0} prev tickets</span>`;
        matchDiv.classList.remove('hidden');
        // Pre-fill fields
        if (customer.contactPersonName) document.getElementById('tc-name').value = customer.contactPersonName;
        if (customer.organizationName) {
          document.getElementById('tc-org').value = customer.organizationName;
          document.querySelector('[name="customerType"][value="organization"]').checked = true;
          document.getElementById('org-name-group').classList.remove('hidden');
        }
        if (customer.email) document.getElementById('tc-email').value = customer.email;
        if (customer.address) document.getElementById('tc-address').value = customer.address;
        if (customer.gstNumber) document.getElementById('tc-gst').value = customer.gstNumber;
      } else {
        matchDiv.innerHTML = '<span class="text-secondary">New customer</span>';
        matchDiv.classList.remove('hidden');
      }
    });

    // Serial number duplicate check
    const serialInput = document.getElementById('tc-serial');
    serialInput.addEventListener('blur', async () => {
      const serial = serialInput.value.trim();
      if (!serial) return;
      const dup = await PMTS.db.checkDuplicate(serial);
      const warn = document.getElementById('tc-dup-warning');
      if (dup) {
        warn.innerHTML = `⚠ A ticket with this serial was created recently (${dup.ticketNumber}). Continue?`;
        warn.classList.remove('hidden');
      } else {
        warn.classList.add('hidden');
      }
    });

    // Tags
    this._setupTagInput('tc-tags', 'tc-tags-list', this._tags);
    this._setupTagInput('tc-accessories', 'tc-accessories-tags', this._accessories);

    // Submit
    document.getElementById('tc-submit').addEventListener('click', () => this._submit());

    // Ctrl+Enter to submit
    document.getElementById('create-ticket-form').addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        this._submit();
      }
    });
  },

  _setupTagInput(inputId, containerId, array) {
    const input = document.getElementById(inputId);
    const container = document.getElementById(containerId);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const val = input.value.trim().replace(/,/g, '');
        if (val && !array.includes(val)) {
          array.push(val);
          this._renderTags(container, array);
        }
        input.value = '';
      }
    });
  },

  _renderTags(container, array) {
    container.innerHTML = array.map((tag, i) =>
      `<span class="tag">${PMTS.utils.escapeHtml(tag)} <span class="tag-remove" data-idx="${i}">×</span></span>`
    ).join('');
    container.querySelectorAll('.tag-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        array.splice(Number(btn.dataset.idx), 1);
        this._renderTags(container, array);
      });
    });
  },

  async _submit() {
    const btn = document.getElementById('tc-submit');
    const form = document.getElementById('create-ticket-form');

    // Basic validation
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Creating...';

    try {
      const customerType = document.querySelector('[name="customerType"]:checked').value;
      const source = document.querySelector('[name="source"]:checked').value;
      const isWalkIn = document.getElementById('tc-walkin').checked;

      const deptSelect = document.getElementById('tc-dept');
      const deptOption = deptSelect.options[deptSelect.selectedIndex];
      const catSelect = document.getElementById('tc-category');
      const catOption = catSelect.options[catSelect.selectedIndex];

      const ticketData = {
        source,
        isWalkIn,
        customer: {
          customerType,
          organizationName: customerType === 'organization' ? document.getElementById('tc-org').value.trim() : null,
          contactPersonName: document.getElementById('tc-name').value.trim(),
          phone: document.getElementById('tc-phone').value.trim(),
          phoneAlt: document.getElementById('tc-phone-alt').value.trim() || null,
          email: document.getElementById('tc-email').value.trim() || null,
          address: document.getElementById('tc-address').value.trim() || null,
          gstNumber: document.getElementById('tc-gst').value.trim() || null,
        },
        device: {
          categoryId: catSelect.value,
          categoryName: catOption ? catOption.dataset.name : null,
          deviceName: document.getElementById('tc-device').value.trim(),
          model: document.getElementById('tc-model').value.trim() || null,
          serialNumber: document.getElementById('tc-serial').value.trim() || null,
          conditionOnReceipt: isWalkIn ? document.getElementById('tc-condition').value.trim() : null,
          accessoriesHandedOver: [...this._accessories],
        },
        departmentId: deptSelect.value,
        departmentName: deptOption ? deptOption.dataset.name : null,
        natureOfComplaint: document.getElementById('tc-complaint').value.trim(),
        priority: document.getElementById('tc-priority').value,
        serviceBasis: document.getElementById('tc-basis').value,
        warrantyAmcRef: document.getElementById('tc-warranty-ref').value.trim() || null,
        estimatedCost: document.getElementById('tc-cost').value ? Number(document.getElementById('tc-cost').value) : null,
        tags: [...this._tags],

        // Auto-assign to dept head
        assignedTo: deptOption && deptOption.dataset.headUid ? {
          uid: deptOption.dataset.headUid,
          displayName: deptOption.dataset.headName
        } : null,
        assignedToDeptHead: deptOption && deptOption.dataset.headUid ? {
          uid: deptOption.dataset.headUid,
          displayName: deptOption.dataset.headName
        } : null,
      };

      const result = await PMTS.db.createTicket(ticketData);

      PMTS.modal.close(this._overlay);
      PMTS.toast.success(`Ticket ${result.ticketNumber} created`);

    } catch (err) {
      console.error('Create ticket error:', err);
      PMTS.toast.error('Failed to create ticket: ' + err.message);
      btn.disabled = false;
      btn.textContent = 'Create Ticket';
    }
  }
};
