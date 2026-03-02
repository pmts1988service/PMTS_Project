/**
 * PMTS Ticket Detail Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.ticketDetail = {
  _ticket: null,
  _statusMaster: null,

  async render(params) {
    PMTS.shell.render();
    const content = document.querySelector('.app-content');
    content.innerHTML = '<div class="text-center p-xl text-secondary">Loading ticket...</div>';

    const ticketId = params.id;
    const ticket = await PMTS.db.getTicket(ticketId);

    if (!ticket) {
      content.innerHTML = '<div class="text-center p-xl"><h3>Ticket not found</h3><a href="#/dashboard">Back to Dashboard</a></div>';
      return;
    }

    this._ticket = ticket;

    // Load status master for transitions
    try {
      this._statusMaster = await PMTS.db.getStatusMaster();
    } catch (e) {
      this._statusMaster = this._getDefaultStatusMaster();
    }

    this._renderDetail(content, ticket);
    this._listenToNotes(ticketId);
  },

  _renderDetail(content, t) {
    const sla = PMTS.utils.getSlaStatus(t);
    const allowedStatuses = this._getAllowedTransitions(t.status, t.isWalkIn);

    const statusOptions = allowedStatuses.map(s =>
      `<option value="${s}">${PMTS.utils.statusLabels[s] || s}</option>`
    ).join('');

    content.innerHTML = `
      <div class="mb-lg">
        <a href="#/dashboard" class="btn btn-ghost btn-sm">
          <i data-lucide="arrow-left" style="width:14px;height:14px"></i> Back to Tickets
        </a>
      </div>

      <!-- Ticket Header -->
      <div class="ticket-header">
        <div>
          <div class="ticket-number">${PMTS.utils.escapeHtml(t.ticketNumber)}</div>
          <div class="ticket-meta">
            <span>Created ${PMTS.utils.formatDateTime(t.createdAt)} by ${PMTS.utils.escapeHtml(t.createdByName || '—')}</span>
            <span>${PMTS.utils.getPriorityBadge(t.priority)}</span>
            <span>${PMTS.utils.getStatusBadge(t.status)}</span>
          </div>
        </div>
        <div class="flex gap-sm items-center">
          <span class="text-sm text-secondary">Status:</span>
          <select class="form-select" id="td-status-select" style="width:auto;min-width:180px">
            <option value="${t.status}" selected>${PMTS.utils.statusLabels[t.status] || t.status}</option>
            ${statusOptions}
          </select>
          <span class="sla-dot sla-${sla.band}" title="${sla.label} (${Math.round(sla.percent)}%)" style="width:16px;height:16px"></span>
        </div>
      </div>

      <!-- Two-Column Layout -->
      <div class="ticket-detail-layout mt-lg">
        <!-- LEFT: Main Info -->
        <div class="ticket-detail-main">

          <!-- Customer -->
          <div class="detail-section">
            <div class="detail-section-title">Customer</div>
            <div class="detail-field">
              <span class="detail-field-label">Name</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.customer?.contactPersonName || '—')}</span>
            </div>
            ${t.customer?.organizationName ? `
            <div class="detail-field">
              <span class="detail-field-label">Organization</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.customer.organizationName)}</span>
            </div>` : ''}
            <div class="detail-field">
              <span class="detail-field-label">Phone</span>
              <span class="detail-field-value">
                <a href="tel:${t.customer?.phone || ''}">${PMTS.utils.escapeHtml(t.customer?.phone || '—')}</a>
                ${t.customer?.phone ? `<a href="https://wa.me/${(t.customer.phone || '').replace(/[^0-9]/g, '')}" target="_blank" class="btn btn-ghost btn-sm" style="margin-left:8px" title="WhatsApp"><i data-lucide="message-circle" style="width:14px;height:14px"></i></a>` : ''}
              </span>
            </div>
            ${t.customer?.email ? `
            <div class="detail-field">
              <span class="detail-field-label">Email</span>
              <span class="detail-field-value"><a href="mailto:${t.customer.email}">${PMTS.utils.escapeHtml(t.customer.email)}</a></span>
            </div>` : ''}
            ${t.customer?.address ? `
            <div class="detail-field">
              <span class="detail-field-label">Address</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.customer.address)}</span>
            </div>` : ''}
          </div>

          <!-- Device -->
          <div class="detail-section">
            <div class="detail-section-title">Device</div>
            <div class="detail-field">
              <span class="detail-field-label">Device</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.device?.deviceName || '—')} ${t.device?.model ? '(' + PMTS.utils.escapeHtml(t.device.model) + ')' : ''}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Category</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.device?.categoryName || '—')}</span>
            </div>
            ${t.device?.serialNumber ? `
            <div class="detail-field">
              <span class="detail-field-label">Serial Number</span>
              <span class="detail-field-value text-mono">${PMTS.utils.escapeHtml(t.device.serialNumber)}</span>
            </div>` : ''}
            ${t.device?.conditionOnReceipt ? `
            <div class="detail-field">
              <span class="detail-field-label">Condition</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.device.conditionOnReceipt)}</span>
            </div>` : ''}
            ${t.device?.accessoriesHandedOver?.length ? `
            <div class="detail-field">
              <span class="detail-field-label">Accessories</span>
              <span class="detail-field-value">${t.device.accessoriesHandedOver.map(a => `<span class="tag">${PMTS.utils.escapeHtml(a)}</span>`).join(' ')}</span>
            </div>` : ''}
          </div>

          <!-- Service -->
          <div class="detail-section">
            <div class="detail-section-title">Service</div>
            <div class="detail-field">
              <span class="detail-field-label">Complaint</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.natureOfComplaint || '—')}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Department</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.departmentName || '—')}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Service Basis</span>
              <span class="detail-field-value">${(t.serviceBasis || '—').charAt(0).toUpperCase() + (t.serviceBasis || '').slice(1)}</span>
            </div>
            ${t.estimatedCost ? `
            <div class="detail-field">
              <span class="detail-field-label">Estimated Cost</span>
              <span class="detail-field-value">${PMTS.utils.formatCurrency(t.estimatedCost)}</span>
            </div>` : ''}
            ${t.tags?.length ? `
            <div class="detail-field">
              <span class="detail-field-label">Tags</span>
              <span class="detail-field-value">${t.tags.map(tag => `<span class="tag">${PMTS.utils.escapeHtml(tag)}</span>`).join(' ')}</span>
            </div>` : ''}
          </div>

          <!-- Notes / Timeline -->
          <div class="detail-section">
            <div class="detail-section-title">Notes & Timeline</div>

            <div class="add-note-form">
              <div class="note-type-toggle">
                <label><input type="radio" name="noteType" value="internal" checked> Internal</label>
                <label><input type="radio" name="noteType" value="customer-visible"> Customer Visible</label>
              </div>
              <textarea id="td-note-content" class="form-textarea" rows="2" placeholder="Add a note..."></textarea>
              <div class="flex justify-end">
                <button class="btn btn-primary btn-sm" id="td-add-note">Add Note</button>
              </div>
            </div>

            <div class="timeline" id="td-timeline">
              <div class="text-secondary text-sm p-md">Loading notes...</div>
            </div>
          </div>
        </div>

        <!-- RIGHT: Sidebar -->
        <div class="ticket-detail-sidebar">

          <!-- Assignment -->
          <div class="detail-section">
            <div class="detail-section-title">Assignment</div>
            <div class="detail-field">
              <span class="detail-field-label">Department Head</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.assignedToDeptHead?.displayName || '—')}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Assigned To</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.assignedTo?.displayName || '—')}</span>
            </div>
          </div>

          <!-- Actions -->
          <div class="detail-section">
            <div class="detail-section-title">Actions</div>
            <div class="action-list">
              <button class="btn btn-secondary" id="td-print-receipt">
                <i data-lucide="printer" style="width:14px;height:14px"></i> Print Goods Receipt
              </button>
              ${t.status === 'in-progress' ? `
              <button class="btn btn-secondary" id="td-send-outsourcing">
                <i data-lucide="truck" style="width:14px;height:14px"></i> Send to Outsourcing
              </button>` : ''}
              ${t.status === 'sent-to-outsourcing' ? `
              <button class="btn btn-secondary" id="td-receive-outsourcing">
                <i data-lucide="package" style="width:14px;height:14px"></i> Received from Outsourcing
              </button>` : ''}
              <button class="btn btn-secondary" id="td-print-delivery">
                <i data-lucide="file-text" style="width:14px;height:14px"></i> Print Delivery Note
              </button>
              ${PMTS.auth.isAdmin() ? `
              <button class="btn btn-danger" id="td-delete-ticket">
                <i data-lucide="trash-2" style="width:14px;height:14px"></i> Delete Ticket
              </button>` : ''}
            </div>
          </div>

          <!-- Outsourcing -->
          <div class="detail-section">
            <div class="detail-section-title">Outsourcing</div>
            <div class="detail-field">
              <span class="detail-field-label">Company</span>
              <span class="detail-field-value">${PMTS.utils.escapeHtml(t.outsourcing?.outsourcingCompanyName || '—')}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Sent Date</span>
              <span class="detail-field-value">${PMTS.utils.formatDate(t.outsourcing?.sentDate)}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Received Back</span>
              <span class="detail-field-value">${PMTS.utils.formatDate(t.outsourcing?.receivedBackDate)}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">DN #</span>
              <span class="detail-field-value text-mono">${PMTS.utils.escapeHtml(t.outsourcing?.deliveryNoteNumber || '—')}</span>
            </div>
          </div>

          <!-- SLA -->
          <div class="detail-section">
            <div class="detail-section-title">SLA Details</div>
            <div class="detail-field">
              <span class="detail-field-label">Status</span>
              <span class="detail-field-value">
                <span class="sla-dot sla-${sla.band}" style="width:10px;height:10px;display:inline-block"></span>
                ${sla.label} (${Math.round(sla.percent)}%)
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Due</span>
              <span class="detail-field-value">${PMTS.utils.formatDateTime(t.sla?.dueDatetime)}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">Paused</span>
              <span class="detail-field-value">${t.sla?.totalPauseMinutes || 0} minutes</span>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
    this._bindDetailEvents(t);
  },

  _bindDetailEvents(ticket) {
    // Status change
    const statusSelect = document.getElementById('td-status-select');
    statusSelect.addEventListener('change', async () => {
      const newStatus = statusSelect.value;
      if (newStatus === ticket.status) return;

      const confirmed = await PMTS.modal.confirm(
        `Change status from <strong>${PMTS.utils.statusLabels[ticket.status]}</strong> to <strong>${PMTS.utils.statusLabels[newStatus]}</strong>?`,
        'Confirm Status Change'
      );

      if (confirmed) {
        try {
          await PMTS.db.changeTicketStatus(ticket.id, newStatus);
          PMTS.toast.success(`Status changed to ${PMTS.utils.statusLabels[newStatus]}`);
          // Re-render
          this.render({ id: ticket.id });
        } catch (err) {
          PMTS.toast.error('Failed to change status: ' + err.message);
          statusSelect.value = ticket.status;
        }
      } else {
        statusSelect.value = ticket.status;
      }
    });

    // Add note
    document.getElementById('td-add-note').addEventListener('click', async () => {
      const content = document.getElementById('td-note-content').value.trim();
      if (!content) return;
      const type = document.querySelector('[name="noteType"]:checked').value;
      try {
        await PMTS.db.addNote(ticket.id, { type, content });
        document.getElementById('td-note-content').value = '';
        PMTS.toast.success('Note added');
      } catch (err) {
        PMTS.toast.error('Failed to add note');
      }
    });

    // Print receipt
    const printBtn = document.getElementById('td-print-receipt');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        PMTS.print.goodsReceipt(ticket, 'received');
      });
    }

    // Print delivery note
    const printDnBtn = document.getElementById('td-print-delivery');
    if (printDnBtn) {
      printDnBtn.addEventListener('click', () => {
        PMTS.print.deliveryNote(ticket);
      });
    }

    // Send to outsourcing
    const sendOsBtn = document.getElementById('td-send-outsourcing');
    if (sendOsBtn) {
      sendOsBtn.addEventListener('click', () => this._openOutsourcingModal(ticket));
    }

    // Receive from outsourcing
    const receiveOsBtn = document.getElementById('td-receive-outsourcing');
    if (receiveOsBtn) {
      receiveOsBtn.addEventListener('click', async () => {
        const confirmed = await PMTS.modal.confirm('Mark device as received from outsourcing?');
        if (confirmed) {
          try {
            await PMTS.db.changeTicketStatus(ticket.id, 'received-from-outsourcing');
            PMTS.toast.success('Marked as received from outsourcing');
            this.render({ id: ticket.id });
          } catch (err) {
            PMTS.toast.error('Failed: ' + err.message);
          }
        }
      });
    }

    // Delete
    const deleteBtn = document.getElementById('td-delete-ticket');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        const confirmed = await PMTS.modal.confirm('Delete this ticket? It can be restored by an admin.', 'Delete Ticket');
        if (confirmed) {
          try {
            await PMTS.db.deleteTicket(ticket.id);
            PMTS.toast.success('Ticket deleted');
            PMTS.router.navigate('/dashboard');
          } catch (err) {
            PMTS.toast.error('Failed to delete');
          }
        }
      });
    }
  },

  async _openOutsourcingModal(ticket) {
    const companies = await PMTS.db.getOutsourcingCompanies();
    const companyOptions = companies.map(c =>
      `<option value="${c.id}" data-name="${PMTS.utils.escapeHtml(c.name)}">${PMTS.utils.escapeHtml(c.name)}</option>`
    ).join('');

    const overlay = PMTS.modal.open({
      title: 'Send to Outsourcing',
      size: 'sm',
      content: `
        <div class="form-group mb-md">
          <label class="form-label">Outsourcing Company <span class="required">*</span></label>
          <select class="form-select" id="os-company" required>
            <option value="">Select company</option>
            ${companyOptions}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Notes</label>
          <textarea class="form-textarea" id="os-notes" rows="2" placeholder="Instructions for vendor..."></textarea>
        </div>
      `,
      footer: `
        <button class="btn btn-secondary" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="os-submit">Send & Generate DN</button>
      `
    });

    overlay.querySelector('#os-submit').addEventListener('click', async () => {
      const companySelect = overlay.querySelector('#os-company');
      const companyId = companySelect.value;
      const companyName = companySelect.options[companySelect.selectedIndex]?.dataset?.name;
      if (!companyId) {
        PMTS.toast.warning('Select a company');
        return;
      }

      try {
        const dnNumber = await PMTS.db.generateDeliveryNoteNumber();
        await PMTS.db.changeTicketStatus(ticket.id, 'sent-to-outsourcing', 'Sent to ' + companyName);
        await PMTS.db.updateTicket(ticket.id, {
          'outsourcing.outsourcingCompanyId': companyId,
          'outsourcing.outsourcingCompanyName': companyName,
          'outsourcing.sentDate': firebase.firestore.FieldValue.serverTimestamp(),
          'outsourcing.deliveryNoteNumber': dnNumber,
        });

        PMTS.modal.close(overlay);
        PMTS.toast.success(`Sent to outsourcing. DN: ${dnNumber}`);

        // Refresh and print delivery note
        const updatedTicket = await PMTS.db.getTicket(ticket.id);
        PMTS.print.deliveryNote(updatedTicket);
        this.render({ id: ticket.id });
      } catch (err) {
        PMTS.toast.error('Failed: ' + err.message);
      }
    });
  },

  _listenToNotes(ticketId) {
    PMTS.db.onNotes(ticketId, (notes) => {
      this._renderTimeline(notes);
    });
  },

  _renderTimeline(notes) {
    const timeline = document.getElementById('td-timeline');
    if (!timeline) return;

    // Also include status history from ticket
    const allEvents = [];

    // Notes
    notes.forEach(n => {
      allEvents.push({
        type: n.type,
        content: n.content,
        author: n.createdByName,
        time: n.createdAt,
        icon: n.type === 'internal' ? 'internal' : n.type === 'customer-visible' ? 'customer' : 'system',
      });
    });

    // Status history from ticket
    if (this._ticket && this._ticket.statusHistory) {
      this._ticket.statusHistory.forEach(s => {
        allEvents.push({
          type: 'system',
          content: `Status changed to <strong>${PMTS.utils.statusLabels[s.status] || s.status}</strong>${s.note ? ': ' + PMTS.utils.escapeHtml(s.note) : ''}`,
          author: s.changedByName || 'System',
          time: s.changedAt ? { toDate: () => new Date(s.changedAt) } : null,
          icon: 'system',
          isHtml: true,
        });
      });
    }

    // Sort by time descending
    allEvents.sort((a, b) => {
      const ta = a.time ? (a.time.toDate ? a.time.toDate() : new Date(a.time)) : new Date(0);
      const tb = b.time ? (b.time.toDate ? b.time.toDate() : new Date(b.time)) : new Date(0);
      return tb - ta;
    });

    if (!allEvents.length) {
      timeline.innerHTML = '<div class="text-secondary text-sm p-md">No notes yet</div>';
      return;
    }

    timeline.innerHTML = allEvents.map(e => {
      const iconType = e.icon || 'system';
      const iconChar = iconType === 'system' ? '⚙' : iconType === 'internal' ? '🔒' : '💬';
      return `
        <div class="timeline-item">
          <div class="timeline-icon ${iconType}">${iconChar}</div>
          <div class="timeline-content">
            <div class="timeline-header">
              <span class="timeline-author">${PMTS.utils.escapeHtml(e.author)}</span>
              ${e.type !== 'system' ? `<span class="badge ${e.type === 'internal' ? 'badge-amber' : 'badge-green'}">${e.type}</span>` : ''}
              <span class="timeline-time">${PMTS.utils.formatDateTime(e.time)}</span>
            </div>
            <div class="timeline-body">${e.isHtml ? e.content : PMTS.utils.escapeHtml(e.content)}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  _getAllowedTransitions(currentStatus, isWalkIn) {
    // Walk-in transitions
    const walkInTransitions = {
      'received': ['in-progress'],
      'in-progress': ['sent-to-outsourcing', 'ready-to-deliver', 'delivered-without-repair'],
      'sent-to-outsourcing': ['received-from-outsourcing'],
      'received-from-outsourcing': ['ready-to-deliver', 'delivered-without-repair'],
      'ready-to-deliver': ['repaired-and-delivered'],
    };

    // Non-walk-in transitions
    const nonWalkInTransitions = {
      'received': ['attended'],
      'attended': ['waiting-for-part', 'completed', 'brought-to-sc'],
      'waiting-for-part': ['attended'],
      'brought-to-sc': ['in-progress'],
    };

    if (isWalkIn) {
      return walkInTransitions[currentStatus] || [];
    } else {
      // If brought-to-sc was selected, now follow walk-in flow
      if (walkInTransitions[currentStatus]) {
        return walkInTransitions[currentStatus];
      }
      return nonWalkInTransitions[currentStatus] || [];
    }
  },

  _getDefaultStatusMaster() {
    return Object.entries(PMTS.utils.statusLabels).map(([id, label]) => ({
      statusId: id,
      label,
    }));
  }
};
