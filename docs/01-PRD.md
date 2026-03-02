# PMTS — Product Requirements Document (PRD)

**Product Name:** PMTS (Product Management & Ticketing System)  
**Version:** 1.0  
**Date:** 2026-03-01  
**Firebase Project:** `pmts-cc9a5`

---

## 1. Executive Summary

PMTS is a lightweight, professional service-center ticketing application built on **Firebase** (Hosting, Firestore, Auth, Cloud Functions, Storage) with **WhatsApp Business API (Meta Cloud API)** integration. It replaces manual registers and spreadsheets with an always-on, browser-based system that any reception staff can operate in under 30 seconds per ticket.

**Target users:** A single-location sales & service center handling Computers, Telecommunications, Power-Conditioning (UPS), Home Automation, and Corporate IT contracts.

**Customers served:** Organizations (AMC/warranty contracts) and walk-in individuals.

---

## 2. Problem Statement

| Pain Point | Impact |
|---|---|
| Inquiries arrive via WhatsApp, email, phone, and walk-ins — no single view | Tickets lost, duplicate work |
| No tracking of devices left for chip-level repair | Disputes on device custody |
| No SLA visibility | Customers escalate, reputation suffers |
| No outsourcing tracking | Devices stuck at third-party vendors unnoticed |
| Engineers have no queue view | Uneven workload, idle time |
| No automated customer updates | Repeated "what's the status?" calls |

---

## 3. Goals & Success Metrics

| Goal | Metric | Target (6-month) |
|---|---|---|
| All inquiries captured | % of inquiries with a ticket | ≥ 95% |
| Fast reception workflow | Avg. ticket creation time | < 60 seconds |
| SLA compliance | % tickets closed within SLA | ≥ 85% |
| Customer satisfaction | Repeat "status?" calls per ticket | < 1 |
| Device accountability | Devices unaccounted for | 0 |

---

## 4. Departments & Service Lines

### 4.1 Departments (configurable master data)
| Code | Name | Description |
|---|---|---|
| `COMP` | Computers | Desktops, laptops, peripherals |
| `TCOM` | T-Com | Telecom equipment, EPABX, IP phones |
| `PCON` | P-Con | UPS, voltage stabilizers, power panels |
| `HAUTO` | Home Automation | Smart switches, controllers, panels |
| `CORP` | Corporate | IT infrastructure, managed contracts |

### 4.2 Service Basis
| Code | Label | Description |
|---|---|---|
| `WARRANTY` | Warranty | Under manufacturer/vendor warranty |
| `AMC` | AMC | Annual Maintenance Contract with PMTS |
| `CHARGEABLE` | Chargeable | Pay-per-service |
| `FOC` | Free of Charge | Goodwill / promotional |

---

## 5. Ticket Numbering

**Format:** `YYYY/MM/XXXX`

- `YYYY` = 4-digit year
- `MM` = 2-digit month (01–12)
- `XXXX` = 4-digit zero-padded sequential counter

**Reset cadence: Monthly** (recommended).

**Justification:**
- Monthly reset keeps numbers short (rarely exceeding 4 digits for a single-center operation handling < 500 tickets/month).
- The `YYYY/MM` prefix provides instant context on ticket age without looking up created-date.
- Yearly reset would yield numbers like `2026/4821` — harder to scan and offers no month signal.
- The counter lives in a Firestore document `counters/tickets` with an atomic `increment` per month key, eliminating race conditions.

**Examples:** `2026/03/0001`, `2026/03/0002`, `2026/04/0001`

---

## 6. Inquiry Sources & Ticket Creation Modes

| Source | Creation Mode | Actor |
|---|---|---|
| WhatsApp | **Automatic** — webhook ➜ Cloud Function ➜ ticket | System (bot) |
| Email | **Automatic** — email parsing ➜ Cloud Function ➜ ticket | System (bot) |
| Phone call | **Manual** — receptionist opens popup, fills form | Reception |
| Walk-in | **Manual** — receptionist opens popup, fills form, marks `isWalkIn: true` | Reception |

---

## 7. Ticket Fields (Create-Ticket Popup)

### 7.1 Customer Section
| Field | Type | Required | Notes |
|---|---|---|---|
| Customer Type | Toggle | Yes | `Organization` / `Individual` |
| Organization Name | Text | Cond. | Required if Org; auto-suggest from customer master |
| Contact Person Name | Text | Yes | |
| Phone (primary) | Phone | Yes | E.164 validated; WhatsApp lookup |
| Phone (alt) | Phone | No | |
| Email | Email | No | |
| Address | Textarea | No | Pre-fill from customer master |
| GST Number | Text | No | For organizations |

### 7.2 Device Section
| Field | Type | Required | Notes |
|---|---|---|---|
| Device Category | Dropdown | Yes | Master data (Laptop, Desktop, CCTV, UPS, …) |
| Device Name / Brand | Text | Yes | |
| Model | Text | No | |
| Serial Number | Text | No | Duplicate check: same serial within 30 days triggers warning |
| Is Walk-in Device | Checkbox | Yes | Default false; auto-true if source = Walk-in |
| Condition on Receipt | Textarea | No | Scratch marks, damage notes |
| Accessories Handed Over | Tag-chips | No | Charger, Battery, Bag, etc. |
| Photos | File upload | No | Max 5 images, 5 MB each |

### 7.3 Service Section
| Field | Type | Required | Notes |
|---|---|---|---|
| Department | Dropdown | Yes | Linked to master; auto-selects head |
| Nature of Complaint | Textarea | Yes | Free text |
| Priority | Dropdown | Yes | `Low` / `Medium` / `High` / `Critical`; default `Medium` |
| Service Basis | Dropdown | Yes | Warranty / AMC / Chargeable / FOC |
| Warranty/AMC Ref | Text | No | Contract ID or warranty claim number |
| Warranty/AMC Expiry | Date | No | Validation against master |
| Estimated Cost | Number | No | For chargeable; shown on receipt |
| Source | Auto-set | Yes | WhatsApp / Email / Phone / Walk-in |
| Tags | Tag-chips | No | Free-form |

### 7.4 Auto-Generated on Create
| Field | Value |
|---|---|
| Ticket Number | `YYYY/MM/XXXX` |
| Status | `received` |
| Created At | Server timestamp |
| Created By | Auth UID |
| Assigned To (initial) | Department Head (from master) |

---

## 8. MVP Scope vs Phase-2 Scope

### MVP (Weeks 1–8)
| # | Feature | Notes |
|---|---|---|
| M1 | Firebase Auth (email/password) — Admin + 4 Reception users | No self-signup |
| M2 | Ticket CRUD with popup create form | All fields in §7 |
| M3 | Ticket list with top filters (status, dept, date range, search) | Paginated, 50/page |
| M4 | Walk-in statuses + non-walk-in statuses | Full state machine |
| M5 | Outsourcing flow: send, receive back, delivery note print | A5 print |
| M6 | Goods Receipt print (A5) | From ticket detail |
| M7 | WhatsApp inbound webhook ➜ auto-ticket creation | Meta Cloud API |
| M8 | WhatsApp auto-reply on ticket create + status change | Approved templates |
| M9 | Internal notes + customer-visible notes (timeline) | |
| M10 | Assignment: auto to dept head, manual re-assign to engineer | |
| M11 | SLA timer + aging color bands (Green/Yellow/Orange/Red) | Master SLA days |
| M12 | Dashboard: open count by dept, SLA breaches, outsourcing list | |
| M13 | Audit log (who changed what/when) | Automatic |
| M14 | Duplicate detection (serial + customer within 30 days) | Warning, not block |
| M15 | Attachments (photos, docs) via Firebase Storage | |
| M16 | Export ticket list to Excel | |
| M17 | Soft delete (archive) + role-based deletion rules | |
| M18 | Branding: logo, company name, address on UI header + prints | |
| M19 | Role-based access control (Admin full, Reception limited) | |
| M20 | Service Center Device List (devices with status "Brought to SC") | |

### Phase 2 (Weeks 9–16)
| # | Feature | Notes |
|---|---|---|
| P1 | Email inbound ➜ auto-ticket creation | Mailgun/SendGrid webhook |
| P2 | Email notifications (ticket created, status change) | |
| P3 | Engineer workload / queue view | Kanban per engineer |
| P4 | Customer history & repeat-issue detection | |
| P5 | Warranty/AMC master data with auto-validation on create | |
| P6 | Part tracking (waiting for part, supplier, ETA) | Minimal inventory |
| P7 | PDF export: ticket detail, summary report | |
| P8 | Multi-device per ticket | Rarely needed; park for Ph2 |
| P9 | Advanced dashboards: trend charts, MTTR, engineer perf | |
| P10 | Offline/low-bandwidth mode (Service Worker + IndexedDB cache) | |
| P11 | Multi-branch readiness (branch field, branch-scoped views) | |
| P12 | Issue templates (pre-filled complaint for common issues) | |
| P13 | Sub-category / category tree for device issues | |
| P14 | Customer satisfaction survey via WhatsApp post-closure | |
| P15 | Backup/export full Firestore data (scheduled Cloud Function) | |
| P16 | Data retention policy (auto-archive tickets > 2 years) | |

---

## 9. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Page load (reception dashboard) | < 2 seconds on 4G |
| Ticket create form (popup open → submit) | < 3 seconds |
| Print generation | < 1 second |
| Concurrent users | 10 (sufficient for single branch) |
| Data retention | 5 years minimum |
| Browser support | Chrome 90+, Edge 90+, Safari 15+ |
| Mobile responsive | Tablet-optimized; phone read-only |
| Uptime | 99.9% (Firebase SLA) |

---

## 10. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML/CSS/JS (vanilla or lightweight framework — Alpine.js or Vue 3 SPA) |
| Hosting | Firebase Hosting |
| Database | Cloud Firestore |
| Auth | Firebase Authentication (email/password) |
| File Storage | Firebase Storage (Cloud Storage bucket) |
| Backend Logic | Firebase Cloud Functions (Node.js 18+) |
| WhatsApp API | Meta Cloud API (webhooks + REST) |
| Print | Browser `window.print()` with CSS `@media print` for A5 |
| Export | Client-side XLSX generation (SheetJS) |

---

## 11. Constraints & Assumptions

1. **Single branch** for MVP; multi-branch is Phase-2.
2. **No customer-facing portal** — customers interact only via WhatsApp/Email/Phone.
3. **No payment processing** — cost estimation only; invoicing is out of scope.
4. **Admin creates all users** — no self-registration.
5. **WhatsApp Business API** requires a verified Meta Business account and approved message templates before go-live.
6. **Internet required** for all operations in MVP; offline mode is Phase-2.
7. **Single currency** (INR assumed).
8. **Print** targets a standard A5 thermal/inkjet printer; no special hardware.
9. **Firestore** free tier supports ~50K reads/day, ~20K writes/day — sufficient for single-branch; monitor usage.
