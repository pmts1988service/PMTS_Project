# PMTS — End-to-End Workflows

---

## 1. WhatsApp Inbound → Auto-Ticket

```
Customer sends WhatsApp message to PMTS business number
        │
        ▼
Meta Cloud API webhook fires → Cloud Function: onWhatsAppInbound
        │
        ▼
Parse message: extract phone, name, text body, media (if any)
        │
        ▼
Duplicate check: open ticket with same phone in last 48 hours?
        ├── YES → Append message as note to existing ticket
        │         Send auto-reply: "Your message has been added to ticket {number}"
        │
        └── NO  → Create new ticket:
                   - Source: WhatsApp
                   - Phone: from message
                   - Customer Name: WhatsApp profile name
                   - Nature of Complaint: message body
                   - Status: received
                   - Priority: Medium (default)
                   - Department: unassigned (or auto-classify in Phase-2)
                   - isWalkIn: false
                   │
                   ▼
                   Send auto-reply template:
                   "Hello {name}! Your service request has been received.
                    Ticket: {ticketNumber}
                    We will get back to you shortly."
                   │
                   ▼
                   Notify reception dashboard (real-time Firestore listener)
                   │
                   ▼
                   Reception assigns department → Department head notified
```

---

## 2. Email Inbound → Auto-Ticket (Phase-2)

```
Customer sends email to support@pmts.example.com
        │
        ▼
Email provider (SendGrid/Mailgun) inbound parse webhook → Cloud Function: onEmailInbound
        │
        ▼
Parse: from-email, from-name, subject, body (plain text), attachments
        │
        ▼
Duplicate check: open ticket with same email in last 48 hours?
        ├── YES → Append as note to existing ticket
        │         Send auto-reply email: "Added to ticket {number}"
        │
        └── NO  → Create new ticket:
                   - Source: Email
                   - Email: from-email
                   - Customer Name: from-name
                   - Nature of Complaint: subject + body
                   - Attachments: stored in Firebase Storage
                   - Status: received
                   │
                   ▼
                   Send auto-reply email with ticket number
                   Notify reception dashboard
```

---

## 3. Phone Call → Manual Ticket

```
Customer calls service center
        │
        ▼
Receptionist answers, gathers info verbally
        │
        ▼
Clicks "New Ticket" button → popup form opens
        │
        ▼
Fills in:
  - Customer info (name, phone, email, org)
  - Device info (category, brand, model, serial)
  - Nature of Complaint
  - Source: auto-set to "Phone"
  - Priority, Department, Service Basis
        │
        ▼
Clicks "Create" → ticket saved to Firestore
        │
        ▼
Ticket number generated (YYYY/MM/XXXX)
        │
        ▼
Auto-assign to department head
        │
        ▼
(Optional) Send WhatsApp confirmation to customer phone
  → Only if customer has WhatsApp opted-in
        │
        ▼
Ticket appears in ticket list and department view
```

---

## 4. Walk-in → Manual Ticket + Device Handling

This is the most complex workflow. Walk-in devices have physical custody concerns.

```
Customer walks into service center with defective device
        │
        ▼
Receptionist clicks "New Ticket" → popup form opens
        │
        ▼
Fills in:
  - All standard fields
  - Source: auto-set to "Walk-in"
  - isWalkIn: true (auto-checked)
  - Device condition notes
  - Accessories handed over (charger, bag, etc.)
  - Photos of device (scratches, damage) ← CRITICAL for disputes
        │
        ▼
Clicks "Create" → ticket saved
        │
        ▼
Ticket number generated, status = "Received"
        │
        ▼
        ├─── SCENARIO A: Quick Repair (same visit)
        │    Engineer diagnoses and fixes on the spot
        │    Status: Received → In-progress → Repaired and Delivered
        │    Print Goods Receipt if customer wants proof
        │    DONE
        │
        ├─── SCENARIO B: Chip-Level / Extended Repair (in-house)
        │    Customer leaves device
        │    Status: Received → In-progress → Ready to Deliver
        │    │
        │    ▼
        │    Customer returns later
        │    Status: Ready to Deliver → Repaired and Delivered
        │    Print Goods Receipt (proof of return)
        │    DONE
        │
        ├─── SCENARIO C: Outsourcing Required
        │    Status: Received → In-progress → Sent to Outsourcing Company
        │    │
        │    ▼
        │    Print Goods Delivery Note (A5) — device details + outsourcing company
        │    Record: outsourcingCompany, sentDate, deliveryNoteNumber
        │    │
        │    ▼
        │    Device returns from outsourcing company
        │    Status: Sent to Outsourcing Company → Received from Outsourcing Company
        │    Record: receivedBackDate, repairNotes from vendor
        │    │
        │    ▼
        │    In-house final check / testing
        │    Status: Received from Outsourcing Company → Ready to Deliver
        │    │
        │    ▼
        │    Customer picks up device
        │    Status: Ready to Deliver → Repaired and Delivered
        │    Print Goods Receipt (proof of return)
        │    DONE
        │
        └─── SCENARIO D: Cannot Repair
             Status: In-progress → Delivered Without Repair
             Reason recorded in notes
             Print Goods Receipt (proof of return)
             DONE
```

---

## 5. Non-Walk-in Remote Service Workflow

For cases where the engineer visits the customer site or provides remote support.

```
Ticket created (WhatsApp / Email / Phone)
  Status: Received
        │
        ▼
Department head reviews, assigns to engineer
  Status: Received → Attended
  Engineer contacts customer, schedules visit/remote session
        │
        ├── Needs a part
        │   Status: Attended → Waiting for Part
        │   Record: partName, supplier, ETA
        │   │
        │   ▼ (Part arrives)
        │   Status: Waiting for Part → Attended
        │
        ├── Needs device at service center
        │   Status: Attended → Brought to Service Center
        │   │
        │   ▼
        │   Device enters Service Center Device List
        │   From here: follows Walk-in workflow (Scenarios B/C/D)
        │
        └── Resolved remotely
            Status: Attended → Completed
            Resolution notes added
            DONE
```

---

## 6. Status Transition Rules

### 6.1 Walk-in Ticket Statuses

```
                    ┌──────────────────────────────────┐
                    │           Received                │ (initial)
                    └──────────┬───────────────────────┘
                               │
                    ┌──────────▼───────────────────────┐
                    │        In-progress                │
                    └──┬───────┬──────────┬────────────┘
                       │       │          │
          ┌────────────▼─┐  ┌──▼────────┐ │
          │ Sent to       │  │ Ready to  │ │
          │ Outsourcing   │  │ Deliver   │ │
          └──────┬────────┘  └─────┬─────┘ │
                 │                 │        │
          ┌──────▼────────┐       │ ┌──────▼───────────┐
          │ Received from │       │ │ Delivered Without │
          │ Outsourcing   │       │ │ Repair            │
          └──────┬────────┘       │ └──────────────────┘
                 │                │
          ┌──────▼────────┐      │
          │ Ready to      │◄─────┘
          │ Deliver       │
          └──────┬────────┘
                 │
          ┌──────▼────────────────┐
          │ Repaired and Delivered│
          └───────────────────────┘
```

**Allowed Transitions (Walk-in):**
| From | To |
|---|---|
| Received | In-progress |
| In-progress | Sent to Outsourcing Company |
| In-progress | Ready to Deliver |
| In-progress | Delivered Without Repair |
| Sent to Outsourcing Company | Received from Outsourcing Company |
| Received from Outsourcing Company | Ready to Deliver |
| Received from Outsourcing Company | Delivered Without Repair |
| Ready to Deliver | Repaired and Delivered |

### 6.2 Non-Walk-in Ticket Statuses

**Allowed Transitions (Non-Walk-in):**
| From | To |
|---|---|
| Received | Attended |
| Attended | Waiting for Part |
| Attended | Completed |
| Attended | Brought to Service Center |
| Waiting for Part | Attended |
| Brought to Service Center | *(enters walk-in flow)* |

### 6.3 Future Statuses (Extensible)

The status system is **master-data driven**. Statuses and transitions are stored in a Firestore collection `statusMaster`, not hard-coded. To add a new status:

1. Admin adds status to `statusMaster` collection
2. Admin defines allowed transitions (from → to)
3. UI dynamically reads allowed next-statuses based on current status
4. No code change needed

---

## 7. Assignment Flow

```
Ticket created
    │
    ▼
Auto-assigned to Department Head (from department master)
    │
    ▼
Department Head reviews in dashboard
    │
    ▼
Manually reassigns to specific Engineer
    │
    ▼
Engineer sees ticket in their queue
    │
    ▼
(Phase-2) Workload balancing view for Department Head
```

---

## 8. SLA & Escalation Flow

```
Ticket created at T=0
    │
    ▼
SLA clock starts (based on priority + department SLA rule)
    │
    ├── Within SLA     → Green badge
    ├── 75% of SLA     → Yellow badge
    ├── 90% of SLA     → Orange badge + notify dept head
    ├── SLA breached    → Red badge + notify admin
    │
    ▼
SLA paused when status = "Waiting for Part" or "Sent to Outsourcing Company"
SLA resumes when status changes to next active state
```

---

## 9. Device Handover Tracking (Walk-in)

Every physical handover is logged:

| Event | Logged Fields | Document |
|---|---|---|
| Customer drops device | condition, accessories, photos | Ticket + receipt print |
| Sent to outsourcing | company, date, delivery note # | Ticket sub-doc `outsourcing` + print |
| Received from outsourcing | date, vendor notes, condition | Ticket sub-doc `outsourcing` update |
| Customer picks up device | date, collected-by name, signature (Phase-2) | Ticket + receipt print |
