# PMTS — Firestore Data Model

---

## 1. Collection Architecture Overview

```
Firestore Root
├── tickets/{ticketId}                  ← Core collection
│   ├── notes/{noteId}                  ← Sub-collection: timeline notes
│   ├── auditLog/{logId}               ← Sub-collection: change history
│   └── outsourcing/{outsourcingId}     ← Sub-collection: outsourcing records
│
├── customers/{customerId}              ← Customer master
├── counters/tickets                    ← Ticket number sequence
│
├── departments/{departmentId}          ← Department master
├── deviceCategories/{categoryId}       ← Device category master
├── outsourcingCompanies/{companyId}    ← Outsourcing vendor master
├── slaRules/{ruleId}                  ← SLA configuration
├── statusMaster/{statusId}            ← Status definitions & transitions
├── whatsappTemplates/{templateId}     ← Message template registry
│
├── users/{uid}                         ← App user profiles
└── settings/app                        ← Global app settings (branding, etc.)
```

---

## 2. Collection: `tickets/{ticketId}`

**Document ID:** Auto-generated Firestore ID (not the ticket number — ticket number is a field for readability).

```json
{
  // ── Identity ──
  "ticketId": "auto-generated-firestore-id",
  "ticketNumber": "2026/03/0042",
  "source": "walk-in",                    // "whatsapp" | "email" | "phone" | "walk-in"
  "isWalkIn": true,

  // ── Customer ──
  "customer": {
    "customerId": "cust_abc123",           // Reference to customers collection (null if new)
    "customerType": "individual",          // "organization" | "individual"
    "organizationName": null,
    "contactPersonName": "Rajesh Kumar",
    "phone": "+919876543210",
    "phoneAlt": null,
    "email": "rajesh@example.com",
    "address": "42, MG Road, Bangalore 560001",
    "gstNumber": null
  },

  // ── Device ──
  "device": {
    "categoryId": "cat_laptop",
    "categoryName": "Laptop",              // Denormalized for read speed
    "deviceName": "Dell Inspiron 15",
    "model": "3520",
    "serialNumber": "SN2024XYZ789",
    "conditionOnReceipt": "Minor scratches on lid, battery not holding charge",
    "accessoriesHandedOver": ["Charger", "Laptop Bag"],
    "photos": [
      "gs://pmts-cc9a5.appspot.com/tickets/abc123/photo1.jpg",
      "gs://pmts-cc9a5.appspot.com/tickets/abc123/photo2.jpg"
    ]
  },

  // ── Service ──
  "departmentId": "dept_comp",
  "departmentName": "Computers",           // Denormalized
  "natureOfComplaint": "Laptop not turning on. Power LED blinks 3 times.",
  "priority": "high",                      // "low" | "medium" | "high" | "critical"
  "serviceBasis": "chargeable",            // "warranty" | "amc" | "chargeable" | "foc"
  "warrantyAmcRef": null,
  "warrantyAmcExpiry": null,
  "estimatedCost": 2500,
  "tags": ["power-issue", "dell"],

  // ── Assignment ──
  "assignedTo": {
    "uid": "user_eng01",
    "displayName": "Vikram S."
  },
  "assignedToDeptHead": {
    "uid": "user_dh_comp",
    "displayName": "Suresh M."
  },

  // ── Status ──
  "status": "in-progress",
  "statusHistory": [
    {
      "status": "received",
      "changedAt": "2026-03-01T10:15:00Z",
      "changedBy": "user_rec01",
      "changedByName": "Priya S.",
      "note": null
    },
    {
      "status": "in-progress",
      "changedAt": "2026-03-01T11:00:00Z",
      "changedBy": "user_eng01",
      "changedByName": "Vikram S.",
      "note": "Opened device, diagnosing motherboard"
    }
  ],

  // ── SLA ──
  "sla": {
    "ruleId": "sla_high_comp",
    "dueDatetime": "2026-03-02T10:15:00Z",  // Computed on create
    "totalPauseMinutes": 0,                   // Accumulated pause time
    "pausedAt": null,                         // Timestamp when SLA was paused
    "isBreached": false
  },

  // ── Outsourcing (summary; detail in sub-collection) ──
  "outsourcing": {
    "isOutsourced": false,
    "currentlyAtOutsourcing": false,
    "outsourcingCompanyId": null,
    "outsourcingCompanyName": null,
    "sentDate": null,
    "receivedBackDate": null,
    "deliveryNoteNumber": null
  },

  // ── Parts (Phase-2 basic) ──
  "partsWaiting": {
    "isWaiting": false,
    "partName": null,
    "supplier": null,
    "eta": null,
    "orderedDate": null
  },

  // ── Resolution ──
  "resolution": {
    "summary": null,
    "resolvedAt": null,
    "resolvedBy": null,
    "resolvedByName": null
  },

  // ── Metadata ──
  "createdAt": "2026-03-01T10:15:00Z",      // Firestore server timestamp
  "createdBy": "user_rec01",
  "createdByName": "Priya S.",
  "updatedAt": "2026-03-01T11:00:00Z",
  "updatedBy": "user_eng01",
  "isDeleted": false,                         // Soft delete flag
  "deletedAt": null,
  "deletedBy": null,

  // ── Search helpers ──
  "searchableText": "rajesh kumar dell inspiron 3520 sn2024xyz789 laptop not turning on",
  "monthKey": "2026-03"                       // For counter querying
}
```

### Key Design Decisions

| Decision | Rationale |
|---|---|
| Denormalize `departmentName`, `categoryName`, `assignedTo.displayName` | Avoid extra reads on list views; master data changes rarely |
| `statusHistory` as array in document | Status changes are few per ticket (~5-10); avoids sub-collection reads on detail view |
| `outsourcing` as both summary field + sub-collection | Summary avoids sub-collection read for list view; sub-collection holds full history if device is outsourced multiple times |
| `searchableText` lowercase concatenated field | Firestore has no native full-text search; this enables `>=` / `<=` prefix matching |

### Indexes Required

```json
// firestore.indexes.json
{
  "indexes": [
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "departmentId", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "assignedTo.uid", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "outsourcing.currentlyAtOutsourcing", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "isWalkIn", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "tickets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isDeleted", "order": "ASCENDING" },
        { "fieldPath": "sla.isBreached", "order": "ASCENDING" },
        { "fieldPath": "sla.dueDatetime", "order": "ASCENDING" }
      ]
    }
  ]
}
```

---

## 3. Sub-collection: `tickets/{ticketId}/notes/{noteId}`

```json
{
  "noteId": "auto-id",
  "type": "internal",                        // "internal" | "customer-visible" | "system"
  "content": "Checked motherboard — IC U42 burnt. Need chip-level rework.",
  "attachments": [
    {
      "name": "motherboard_photo.jpg",
      "url": "gs://pmts-cc9a5.appspot.com/tickets/abc123/notes/note1/photo.jpg",
      "size": 245000
    }
  ],
  "createdAt": "2026-03-01T11:30:00Z",
  "createdBy": "user_eng01",
  "createdByName": "Vikram S.",
  "createdByRole": "reception"
}
```

---

## 4. Sub-collection: `tickets/{ticketId}/auditLog/{logId}`

```json
{
  "logId": "auto-id",
  "action": "status_change",                 // "created" | "status_change" | "field_update" | "assignment_change" | "note_added" | "outsourcing_sent" | "outsourcing_received"
  "field": "status",
  "oldValue": "received",
  "newValue": "in-progress",
  "changedAt": "2026-03-01T11:00:00Z",
  "changedBy": "user_eng01",
  "changedByName": "Vikram S.",
  "metadata": {}                              // Extra context if needed
}
```

---

## 5. Sub-collection: `tickets/{ticketId}/outsourcing/{outsourcingId}`

For devices outsourced multiple times:

```json
{
  "outsourcingId": "auto-id",
  "outsourcingCompanyId": "oc_chipfix",
  "outsourcingCompanyName": "ChipFix Electronics",
  "deliveryNoteNumber": "DN-2026/03/0012",
  "sentDate": "2026-03-01T14:00:00Z",
  "sentBy": "user_rec01",
  "sentByName": "Priya S.",
  "receivedBackDate": null,
  "receivedBackBy": null,
  "vendorNotes": null,
  "vendorInvoiceNumber": null,
  "vendorCost": null,
  "status": "sent"                            // "sent" | "received_back"
}
```

---

## 6. Collection: `customers/{customerId}`

```json
{
  "customerId": "cust_abc123",
  "customerType": "organization",
  "organizationName": "TechCorp Solutions Pvt Ltd",
  "contactPersonName": "Anil Sharma",
  "phone": "+919876543210",
  "phoneAlt": "+919876543211",
  "email": "anil@techcorp.in",
  "address": "Plot 5, Electronics City, Bangalore 560100",
  "gstNumber": "29AABCT1234F1Z5",
  "whatsappOptIn": true,                      // Customer consented to WhatsApp messages
  "whatsappOptInDate": "2026-02-15T10:00:00Z",
  "contracts": [
    {
      "type": "amc",
      "contractId": "AMC-2026-0042",
      "startDate": "2026-01-01",
      "endDate": "2026-12-31",
      "departmentId": "dept_comp",
      "devices": ["SN2024XYZ789", "SN2024ABC456"]
    }
  ],
  "totalTickets": 5,
  "lastTicketDate": "2026-03-01T10:15:00Z",
  "createdAt": "2026-01-15T09:00:00Z",
  "updatedAt": "2026-03-01T10:15:00Z",
  "isDeleted": false
}
```

---

## 7. Collection: `counters/tickets`

Single document holding sequential counters per month:

```json
{
  "2026-03": 42,
  "2026-02": 187,
  "2026-01": 203
}
```

**Usage:** Cloud Function uses `FieldValue.increment(1)` atomically on the current month key.

```javascript
// In Cloud Function
const counterRef = db.doc('counters/tickets');
const monthKey = '2026-03';

await db.runTransaction(async (t) => {
  const doc = await t.get(counterRef);
  const current = doc.data()?.[monthKey] || 0;
  const next = current + 1;
  t.update(counterRef, { [monthKey]: admin.firestore.FieldValue.increment(1) });
  const ticketNumber = `2026/03/${String(next).padStart(4, '0')}`;
  return ticketNumber;
});
```

---

## 8. Collection: `departments/{departmentId}`

```json
{
  "departmentId": "dept_comp",
  "code": "COMP",
  "name": "Computers",
  "description": "Desktops, laptops, peripherals",
  "headUserId": "user_dh_comp",
  "headUserName": "Suresh M.",
  "isActive": true,
  "sortOrder": 1,
  "createdAt": "2026-01-01T00:00:00Z"
}
```

---

## 9. Collection: `deviceCategories/{categoryId}`

```json
{
  "categoryId": "cat_laptop",
  "name": "Laptop",
  "departmentId": "dept_comp",
  "isActive": true,
  "sortOrder": 1
}
```

---

## 10. Collection: `outsourcingCompanies/{companyId}`

```json
{
  "companyId": "oc_chipfix",
  "name": "ChipFix Electronics",
  "contactPerson": "Ravi P.",
  "phone": "+919812345678",
  "email": "ravi@chipfix.in",
  "address": "12, SP Road, Bangalore",
  "specialties": ["Laptop motherboard", "UPS repair"],
  "isActive": true,
  "createdAt": "2026-01-01T00:00:00Z"
}
```

---

## 11. Collection: `slaRules/{ruleId}`

```json
{
  "ruleId": "sla_high_comp",
  "departmentId": "dept_comp",
  "priority": "high",
  "resolutionHours": 24,
  "responseHours": 4,
  "escalationRules": [
    {
      "thresholdPercent": 75,
      "action": "notify_dept_head",
      "colorCode": "#FFC107"
    },
    {
      "thresholdPercent": 90,
      "action": "notify_dept_head",
      "colorCode": "#FF9800"
    },
    {
      "thresholdPercent": 100,
      "action": "notify_admin",
      "colorCode": "#F44336"
    }
  ],
  "pauseOnStatuses": ["waiting-for-part", "sent-to-outsourcing"],
  "isActive": true
}
```

---

## 12. Collection: `statusMaster/{statusId}`

```json
{
  "statusId": "in-progress",
  "label": "In-progress",
  "scope": "walk-in",                        // "walk-in" | "non-walk-in" | "both"
  "color": "#2196F3",
  "icon": "wrench",
  "sortOrder": 2,
  "isFinal": false,                          // True for "Repaired and Delivered", "Completed", etc.
  "pausesSla": false,
  "allowedTransitions": [
    "sent-to-outsourcing",
    "ready-to-deliver",
    "delivered-without-repair"
  ],
  "isActive": true
}
```

**Full Walk-in Status Master:**
| statusId | label | transitions |
|---|---|---|
| `received` | Received | `in-progress` |
| `in-progress` | In-progress | `sent-to-outsourcing`, `ready-to-deliver`, `delivered-without-repair` |
| `sent-to-outsourcing` | Sent to Outsourcing Company | `received-from-outsourcing` |
| `received-from-outsourcing` | Received from Outsourcing Company | `ready-to-deliver`, `delivered-without-repair` |
| `ready-to-deliver` | Ready to Deliver | `repaired-and-delivered` |
| `delivered-without-repair` | Delivered Without Repair | *(terminal)* |
| `repaired-and-delivered` | Repaired and Delivered | *(terminal)* |

**Full Non-Walk-in Status Master:**
| statusId | label | transitions |
|---|---|---|
| `received` | Received | `attended` |
| `attended` | Attended | `waiting-for-part`, `completed`, `brought-to-sc` |
| `waiting-for-part` | Waiting for Part | `attended` |
| `completed` | Completed | *(terminal)* |
| `brought-to-sc` | Brought to Service Center | *(enters walk-in flow at `received`)* |

---

## 13. Collection: `whatsappTemplates/{templateId}`

```json
{
  "templateId": "ticket_created",
  "metaTemplateName": "pmts_ticket_created",
  "language": "en",
  "category": "UTILITY",
  "bodyTemplate": "Hello {{1}}! Your service request has been received.\n\nTicket: {{2}}\nWe will get back to you shortly.\n\nThank you,\nPMTS Service Center",
  "parameters": ["customerName", "ticketNumber"],
  "isApproved": true,
  "metaTemplateId": "123456789"
}
```

---

## 14. Collection: `users/{uid}`

```json
{
  "uid": "user_rec01",
  "email": "reception1@pmts.local",
  "displayName": "Priya S.",
  "role": "reception",
  "departmentId": null,
  "phone": "+919876500001",
  "isActive": true,
  "createdAt": "2026-01-15T09:00:00Z",
  "createdBy": "admin-uid",
  "lastLogin": "2026-03-01T08:30:00Z"
}
```

---

## 15. Document: `settings/app`

```json
{
  "companyName": "PMTS Service Center",
  "companyAddress": "123, Industrial Area, Bangalore - 560001",
  "companyPhone": "+919876500000",
  "companyEmail": "info@pmts.example.com",
  "companyGST": "29AABCP1234F1Z5",
  "logoUrl": "gs://pmts-cc9a5.appspot.com/branding/logo.png",
  "whatsappBusinessPhoneId": "1234567890",
  "whatsappBusinessAccountId": "0987654321",
  "whatsappApiToken": "*** stored in Cloud Function env, not here ***",
  "defaultPriority": "medium",
  "duplicateCheckDays": 30,
  "idleTimeoutMinutes": 30,
  "printPageSize": "A5",
  "deliveryNotePrefix": "DN",
  "deliveryNoteCounter": {
    "2026-03": 12
  }
}
```

---

## 16. Delivery Note Counter

Follows same pattern as ticket numbering:
- Format: `DN-YYYY/MM/XXXX`
- Stored in `settings/app.deliveryNoteCounter`

---

## 17. Data Lifecycle & Retention

| Data | Retention | Action |
|---|---|---|
| Active tickets | Indefinite | Always available |
| Closed tickets (> 2 years) | Archive (Phase-2) | Move to `archivedTickets` collection |
| Audit logs | 5 years | Required for disputes |
| Attachments (photos) | Same as ticket | Linked to ticket lifecycle |
| Soft-deleted tickets | 90 days | Admin can restore; auto-purge after 90 days (Phase-2) |
| Customer data | Indefinite | Active customer records never auto-deleted |
