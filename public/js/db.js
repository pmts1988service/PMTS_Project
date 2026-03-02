/**
 * PMTS Database Module
 * Firestore CRUD helpers and real-time listeners
 */
var PMTS = window.PMTS || {};

PMTS.db = {
  _firestore: null,
  _unsubscribers: [],

  get fs() {
    if (!this._firestore) this._firestore = firebase.firestore();
    return this._firestore;
  },

  // ── Ticket Operations ─────────────────────────────────────────

  /**
   * Generate next ticket number via transaction
   */
  async generateTicketNumber() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;
    const counterRef = this.fs.doc('counters/tickets');

    const result = await this.fs.runTransaction(async (t) => {
      const doc = await t.get(counterRef);
      const current = doc.exists && doc.data()[monthKey] ? doc.data()[monthKey] : 0;
      const next = current + 1;
      t.set(counterRef, { [monthKey]: next }, { merge: true });
      return `${year}/${month}/${String(next).padStart(4, '0')}`;
    });

    return result;
  },

  /**
   * Create a ticket
   */
  async createTicket(ticketData) {
    const ticketNumber = await this.generateTicketNumber();
    const now = firebase.firestore.FieldValue.serverTimestamp();
    const user = PMTS.auth.currentUser;
    const profileName = PMTS.auth.getDisplayName();

    const doc = {
      ticketNumber,
      source: ticketData.source || 'phone',
      isWalkIn: ticketData.isWalkIn || false,

      customer: {
        customerId: ticketData.customer.customerId || null,
        customerType: ticketData.customer.customerType || 'individual',
        organizationName: ticketData.customer.organizationName || null,
        contactPersonName: ticketData.customer.contactPersonName,
        phone: ticketData.customer.phone,
        phoneAlt: ticketData.customer.phoneAlt || null,
        email: ticketData.customer.email || null,
        address: ticketData.customer.address || null,
        gstNumber: ticketData.customer.gstNumber || null,
      },

      device: {
        categoryId: ticketData.device.categoryId || null,
        categoryName: ticketData.device.categoryName || null,
        deviceName: ticketData.device.deviceName,
        model: ticketData.device.model || null,
        serialNumber: ticketData.device.serialNumber || null,
        conditionOnReceipt: ticketData.device.conditionOnReceipt || null,
        accessoriesHandedOver: ticketData.device.accessoriesHandedOver || [],
        photos: [],
      },

      departmentId: ticketData.departmentId,
      departmentName: ticketData.departmentName || null,
      natureOfComplaint: ticketData.natureOfComplaint,
      priority: ticketData.priority || 'medium',
      serviceBasis: ticketData.serviceBasis || 'chargeable',
      warrantyAmcRef: ticketData.warrantyAmcRef || null,
      warrantyAmcExpiry: ticketData.warrantyAmcExpiry || null,
      estimatedCost: ticketData.estimatedCost || null,
      tags: ticketData.tags || [],

      assignedTo: ticketData.assignedTo || null,
      assignedToDeptHead: ticketData.assignedToDeptHead || null,

      status: 'received',
      statusHistory: [{
        status: 'received',
        changedAt: new Date().toISOString(),
        changedBy: user.uid,
        changedByName: profileName,
        note: null
      }],

      sla: {
        ruleId: null,
        dueDatetime: null,
        totalPauseMinutes: 0,
        pausedAt: null,
        isBreached: false,
        escalationsSent: { '75': false, '90': false, '100': false }
      },

      outsourcing: {
        isOutsourced: false,
        currentlyAtOutsourcing: false,
        outsourcingCompanyId: null,
        outsourcingCompanyName: null,
        sentDate: null,
        receivedBackDate: null,
        deliveryNoteNumber: null
      },

      partsWaiting: {
        isWaiting: false,
        partName: null,
        supplier: null,
        eta: null,
        orderedDate: null
      },

      resolution: {
        summary: null,
        resolvedAt: null,
        resolvedBy: null,
        resolvedByName: null
      },

      createdAt: now,
      createdBy: user.uid,
      createdByName: profileName,
      updatedAt: now,
      updatedBy: user.uid,
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,

      searchableText: PMTS.utils.buildSearchableText(ticketData),
      monthKey: PMTS.utils.getMonthKey(),
    };

    // Calculate SLA if rules exist
    await this._applySlaRule(doc);

    const ref = await this.fs.collection('tickets').add(doc);

    // Add audit log
    await this.addAuditLog(ref.id, {
      action: 'created',
      field: null,
      oldValue: null,
      newValue: 'received',
    });

    // Upsert customer
    if (ticketData.customer.phone) {
      this._upsertCustomer(ticketData.customer);
    }

    return { id: ref.id, ticketNumber };
  },

  /**
   * Apply SLA rule to a ticket document based on department + priority
   */
  async _applySlaRule(ticketDoc) {
    try {
      const snap = await this.fs.collection('slaRules')
        .where('departmentId', '==', ticketDoc.departmentId)
        .where('priority', '==', ticketDoc.priority)
        .where('isActive', '==', true)
        .limit(1)
        .get();

      if (!snap.empty) {
        const rule = snap.docs[0].data();
        const createdAt = new Date();
        const dueDate = new Date(createdAt.getTime() + rule.resolutionHours * 3600000);
        ticketDoc.sla.ruleId = snap.docs[0].id;
        ticketDoc.sla.dueDatetime = firebase.firestore.Timestamp.fromDate(dueDate);
      }
    } catch (e) {
      console.warn('Could not apply SLA rule:', e);
    }
  },

  /**
   * Update ticket fields
   */
  async updateTicket(ticketId, updates) {
    updates.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    updates.updatedBy = PMTS.auth.currentUser.uid;
    await this.fs.collection('tickets').doc(ticketId).update(updates);
  },

  /**
   * Change ticket status
   */
  async changeTicketStatus(ticketId, newStatus, note) {
    const user = PMTS.auth.currentUser;
    const profileName = PMTS.auth.getDisplayName();
    const ticketRef = this.fs.collection('tickets').doc(ticketId);

    const ticketSnap = await ticketRef.get();
    const ticket = ticketSnap.data();
    const oldStatus = ticket.status;

    const statusEntry = {
      status: newStatus,
      changedAt: new Date().toISOString(),
      changedBy: user.uid,
      changedByName: profileName,
      note: note || null
    };

    const updates = {
      status: newStatus,
      statusHistory: firebase.firestore.FieldValue.arrayUnion(statusEntry),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: user.uid,
    };

    // Handle SLA pausing/unpausing
    const pauseStatuses = ['waiting-for-part', 'sent-to-outsourcing'];
    if (pauseStatuses.includes(newStatus) && !pauseStatuses.includes(oldStatus)) {
      updates['sla.pausedAt'] = firebase.firestore.FieldValue.serverTimestamp();
    } else if (pauseStatuses.includes(oldStatus) && !pauseStatuses.includes(newStatus)) {
      if (ticket.sla.pausedAt) {
        const pausedAt = ticket.sla.pausedAt.toDate ? ticket.sla.pausedAt.toDate() : new Date(ticket.sla.pausedAt);
        const pauseMs = Date.now() - pausedAt.getTime();
        const pauseMins = Math.floor(pauseMs / 60000);
        updates['sla.totalPauseMinutes'] = (ticket.sla.totalPauseMinutes || 0) + pauseMins;
        updates['sla.pausedAt'] = null;
      }
    }

    // Handle outsourcing status changes
    if (newStatus === 'sent-to-outsourcing') {
      updates['outsourcing.currentlyAtOutsourcing'] = true;
      updates['outsourcing.isOutsourced'] = true;
    }
    if (oldStatus === 'sent-to-outsourcing' && newStatus === 'received-from-outsourcing') {
      updates['outsourcing.currentlyAtOutsourcing'] = false;
      updates['outsourcing.receivedBackDate'] = firebase.firestore.FieldValue.serverTimestamp();
    }

    // Handle resolution
    const terminalStatuses = ['repaired-and-delivered', 'delivered-without-repair', 'completed'];
    if (terminalStatuses.includes(newStatus)) {
      updates['resolution.resolvedAt'] = firebase.firestore.FieldValue.serverTimestamp();
      updates['resolution.resolvedBy'] = user.uid;
      updates['resolution.resolvedByName'] = profileName;
    }

    await ticketRef.update(updates);

    // Add audit log
    await this.addAuditLog(ticketId, {
      action: 'status_change',
      field: 'status',
      oldValue: oldStatus,
      newValue: newStatus,
    });

    return updates;
  },

  /**
   * Soft delete a ticket
   */
  async deleteTicket(ticketId) {
    await this.updateTicket(ticketId, {
      isDeleted: true,
      deletedAt: firebase.firestore.FieldValue.serverTimestamp(),
      deletedBy: PMTS.auth.currentUser.uid,
    });
    await this.addAuditLog(ticketId, {
      action: 'field_update',
      field: 'isDeleted',
      oldValue: 'false',
      newValue: 'true',
    });
  },

  /**
   * Restore a deleted ticket
   */
  async restoreTicket(ticketId) {
    await this.updateTicket(ticketId, {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
    });
  },

  /**
   * Get a single ticket
   */
  async getTicket(ticketId) {
    const doc = await this.fs.collection('tickets').doc(ticketId).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  },

  /**
   * Listen to tickets with filters (real-time)
   */
  onTickets(filters, callback) {
    let query = this.fs.collection('tickets')
      .where('isDeleted', '==', false);

    if (filters.status) {
      query = query.where('status', '==', filters.status);
    }
    if (filters.departmentId) {
      query = query.where('departmentId', '==', filters.departmentId);
    }
    if (filters.priority) {
      query = query.where('priority', '==', filters.priority);
    }
    if (filters.isWalkIn !== undefined && filters.isWalkIn !== null) {
      query = query.where('isWalkIn', '==', filters.isWalkIn);
    }
    if (filters.currentlyAtOutsourcing) {
      query = query.where('outsourcing.currentlyAtOutsourcing', '==', true);
    }
    if (filters.slaBreached) {
      query = query.where('sla.isBreached', '==', true);
    }

    query = query.orderBy('createdAt', 'desc');

    if (filters.limit) {
      query = query.limit(filters.limit);
    }

    const unsub = query.onSnapshot((snap) => {
      const tickets = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(tickets);
    }, (err) => {
      console.error('Ticket listener error:', err);
      callback([]);
    });

    this._unsubscribers.push(unsub);
    return unsub;
  },

  /**
   * Get tickets once (for reports/export)
   */
  async getTickets(filters) {
    let query = this.fs.collection('tickets')
      .where('isDeleted', '==', false);

    if (filters.status) query = query.where('status', '==', filters.status);
    if (filters.departmentId) query = query.where('departmentId', '==', filters.departmentId);

    query = query.orderBy('createdAt', 'desc');
    if (filters.limit) query = query.limit(filters.limit);

    const snap = await query.get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // ── Notes ──────────────────────────────────────────────────────

  async addNote(ticketId, noteData) {
    const user = PMTS.auth.currentUser;
    const now = firebase.firestore.FieldValue.serverTimestamp();

    await this.fs.collection('tickets').doc(ticketId).collection('notes').add({
      type: noteData.type || 'internal',
      content: noteData.content,
      attachments: noteData.attachments || [],
      createdAt: now,
      createdBy: user.uid,
      createdByName: PMTS.auth.getDisplayName(),
      createdByRole: PMTS.auth.currentUser.role,
    });

    await this.addAuditLog(ticketId, {
      action: 'note_added',
      field: 'notes',
      oldValue: null,
      newValue: noteData.type,
    });
  },

  onNotes(ticketId, callback) {
    const unsub = this.fs.collection('tickets').doc(ticketId)
      .collection('notes')
      .orderBy('createdAt', 'desc')
      .onSnapshot((snap) => {
        const notes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        callback(notes);
      });
    this._unsubscribers.push(unsub);
    return unsub;
  },

  // ── Audit Log ──────────────────────────────────────────────────

  async addAuditLog(ticketId, logData) {
    const user = PMTS.auth.currentUser;
    await this.fs.collection('tickets').doc(ticketId).collection('auditLog').add({
      action: logData.action,
      field: logData.field || null,
      oldValue: logData.oldValue || null,
      newValue: logData.newValue || null,
      changedAt: firebase.firestore.FieldValue.serverTimestamp(),
      changedBy: user.uid,
      changedByName: PMTS.auth.getDisplayName(),
      metadata: logData.metadata || {},
    });
  },

  async getAuditLog(ticketId) {
    const snap = await this.fs.collection('tickets').doc(ticketId)
      .collection('auditLog')
      .orderBy('changedAt', 'desc')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // ── Customer Operations ────────────────────────────────────────

  async _upsertCustomer(customerData) {
    if (!customerData.phone) return;
    try {
      const snap = await this.fs.collection('customers')
        .where('phone', '==', customerData.phone)
        .limit(1)
        .get();

      if (snap.empty) {
        await this.fs.collection('customers').add({
          customerType: customerData.customerType || 'individual',
          organizationName: customerData.organizationName || null,
          contactPersonName: customerData.contactPersonName,
          phone: customerData.phone,
          phoneAlt: customerData.phoneAlt || null,
          email: customerData.email || null,
          address: customerData.address || null,
          gstNumber: customerData.gstNumber || null,
          whatsappOptIn: false,
          totalTickets: 1,
          lastTicketDate: firebase.firestore.FieldValue.serverTimestamp(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          isDeleted: false,
        });
      } else {
        await snap.docs[0].ref.update({
          totalTickets: firebase.firestore.FieldValue.increment(1),
          lastTicketDate: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
      }
    } catch (e) {
      console.warn('Customer upsert error:', e);
    }
  },

  async searchCustomerByPhone(phone) {
    const snap = await this.fs.collection('customers')
      .where('phone', '==', phone)
      .limit(1)
      .get();
    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
  },

  // ── Master Data Operations ─────────────────────────────────────

  async getDepartments() {
    const snap = await this.fs.collection('departments')
      .where('isActive', '==', true)
      .orderBy('sortOrder')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getDeviceCategories() {
    const snap = await this.fs.collection('deviceCategories')
      .where('isActive', '==', true)
      .orderBy('sortOrder')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getOutsourcingCompanies() {
    const snap = await this.fs.collection('outsourcingCompanies')
      .where('isActive', '==', true)
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getSlaRules() {
    const snap = await this.fs.collection('slaRules')
      .where('isActive', '==', true)
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getStatusMaster() {
    const snap = await this.fs.collection('statusMaster')
      .orderBy('sortOrder')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getUsers() {
    const snap = await this.fs.collection('users')
      .where('isActive', '==', true)
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getAppSettings() {
    const doc = await this.fs.doc('settings/app').get();
    return doc.exists ? doc.data() : {};
  },

  async saveAppSettings(data) {
    await this.fs.doc('settings/app').set(data, { merge: true });
  },

  // ── Generic CRUD for master data ──────────────────────────────

  async addDoc(collection, data) {
    const ref = await this.fs.collection(collection).add({
      ...data,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    return ref.id;
  },

  async updateDoc(collection, docId, data) {
    await this.fs.collection(collection).doc(docId).update({
      ...data,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  },

  async deleteDoc(collection, docId) {
    await this.fs.collection(collection).doc(docId).update({
      isActive: false,
    });
  },

  async getCollection(collection) {
    const snap = await this.fs.collection(collection).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // ── Delivery Note Number ───────────────────────────────────────

  async generateDeliveryNoteNumber() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;
    const settingsRef = this.fs.doc('settings/app');

    const result = await this.fs.runTransaction(async (t) => {
      const doc = await t.get(settingsRef);
      const counters = doc.exists && doc.data().deliveryNoteCounter ? doc.data().deliveryNoteCounter : {};
      const current = counters[monthKey] || 0;
      const next = current + 1;
      t.update(settingsRef, { [`deliveryNoteCounter.${monthKey}`]: next });
      return `DN-${year}/${month}/${String(next).padStart(4, '0')}`;
    });

    return result;
  },

  // ── Duplicate Detection ────────────────────────────────────────

  async checkDuplicate(serialNumber) {
    if (!serialNumber) return null;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const snap = await this.fs.collection('tickets')
      .where('device.serialNumber', '==', serialNumber)
      .where('isDeleted', '==', false)
      .where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(thirtyDaysAgo))
      .limit(1)
      .get();

    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
  },

  // ── Cleanup ────────────────────────────────────────────────────

  unsubscribeAll() {
    this._unsubscribers.forEach(fn => fn());
    this._unsubscribers = [];
  }
};
