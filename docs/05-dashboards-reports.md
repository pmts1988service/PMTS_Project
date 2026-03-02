# PMTS — Dashboards & Reports

---

## 1. Dashboard Views

### 1.1 Reception Dashboard (Home Screen)

The primary screen reception staff see after login. Designed for at-a-glance awareness.

**Layout:** 4 summary cards on top → Ticket list below

#### Summary Cards (Top Row)
| Card | Value | Color Logic |
|---|---|---|
| **Open Tickets** | Count of non-terminal tickets | Blue |
| **SLA Breached** | Count of `sla.isBreached == true` | Red if > 0, green if 0 |
| **Devices at Outsourcing** | Count of `outsourcing.currentlyAtOutsourcing == true` | Orange if > 0 |
| **Ready to Deliver** | Count of `status == 'ready-to-deliver'` | Green |

#### Ticket List (Below Cards)
- Default sort: `createdAt` descending (newest first)
- Columns: see §2.1
- Filters: see §3.1
- Pagination: 50 per page

### 1.2 Admin Dashboard

Everything in Reception Dashboard plus:

**Additional Summary Cards:**
| Card | Value |
|---|---|
| **Tickets Today** | Count created today |
| **Avg. Resolution Time (7d)** | Rolling 7-day avg |
| **SLA Compliance (30d)** | % closed within SLA |
| **Pending Assignment** | Department = unassigned |

**Additional Sections:**
- Department-wise open ticket count (horizontal bar)
- SLA aging breakdown (pie chart: Green/Yellow/Orange/Red)
- Recent audit log entries (last 10)

---

## 2. Reports

### 2.1 Ticket List Report (All Tickets)

**Columns:**
| # | Column | Width | Sortable |
|---|---|---|---|
| 1 | Ticket # | 120px | ✅ |
| 2 | Date | 100px | ✅ |
| 3 | Customer Name | 180px | ✅ |
| 4 | Phone | 130px | ❌ |
| 5 | Device | 150px | ❌ |
| 6 | Department | 110px | ✅ |
| 7 | Status | 150px | ✅ |
| 8 | Priority | 80px | ✅ |
| 9 | Assigned To | 130px | ✅ |
| 10 | SLA | 80px | ✅ |
| 11 | Source | 80px | ✅ |
| 12 | Age | 60px | ✅ |

**SLA column** shows a colored dot:
- 🟢 Green: < 75% SLA consumed
- 🟡 Yellow: 75–90% consumed
- 🟠 Orange: 90–100% consumed
- 🔴 Red: SLA breached

**Age column:** Shows `2h`, `1d`, `3d`, etc. — time since creation.

### 2.2 Outsourcing Report (Devices at Outsourcing)

Shows all tickets where `outsourcing.currentlyAtOutsourcing == true`.

**Columns:**
| # | Column |
|---|---|
| 1 | Ticket # |
| 2 | Date Sent |
| 3 | Days at Outsourcing |
| 4 | Customer Name |
| 5 | Device |
| 6 | Serial Number |
| 7 | Outsourcing Company |
| 8 | Delivery Note # |
| 9 | Department |

**Filters:**
- Outsourcing Company (dropdown)
- Department (dropdown)
- Date range (sent date)
- Days at outsourcing (> X days)

**Export:** Excel

### 2.3 Service Center Device List

Shows all walk-in devices currently in the service center (status is NOT a terminal status and `isWalkIn == true` OR `status == 'brought-to-sc'`).

**Columns:**
| # | Column |
|---|---|
| 1 | Ticket # |
| 2 | Received Date |
| 3 | Days in Service Center |
| 4 | Customer Name |
| 5 | Phone |
| 6 | Device |
| 7 | Serial Number |
| 8 | Status |
| 9 | Assigned To |
| 10 | Priority / SLA |

**Filters:**
- Status (dropdown)
- Department (dropdown)
- Days in SC (> X days)
- Assigned To (dropdown)

**Export:** Excel

### 2.4 SLA Compliance Report

Shows SLA performance over a date range.

**Columns:**
| # | Column |
|---|---|
| 1 | Ticket # |
| 2 | Created Date |
| 3 | Closed Date |
| 4 | Department |
| 5 | Priority |
| 6 | SLA Target (hours) |
| 7 | Actual Resolution (hours) |
| 8 | SLA Met? (✅/❌) |
| 9 | Overshoot (hours) |

**Summary Row:**
- Total tickets, % SLA met, avg resolution time

**Filters:**
- Date range
- Department
- Priority
- SLA Met (Yes/No)

**Export:** Excel

### 2.5 Department-wise Summary Report

Aggregated view per department.

**Columns:**
| # | Column |
|---|---|
| 1 | Department |
| 2 | Open Tickets |
| 3 | Closed (period) |
| 4 | SLA Breached (period) |
| 5 | Avg. Resolution Time |
| 6 | Devices at Outsourcing |
| 7 | Devices in SC |

**Filters:**
- Date range

### 2.6 Engineer Workload Report (Phase-2)

**Columns:**
| # | Column |
|---|---|
| 1 | Engineer Name |
| 2 | Department |
| 3 | Open Tickets Assigned |
| 4 | In-Progress |
| 5 | Closed This Week |
| 6 | Avg. Resolution Time |
| 7 | SLA Breaches |

### 2.7 Customer History Report (Phase-2)

**Columns:**
| # | Column |
|---|---|
| 1 | Customer Name |
| 2 | Organization |
| 3 | Phone |
| 4 | Total Tickets |
| 5 | Open Tickets |
| 6 | Last Ticket Date |
| 7 | Contract Type |
| 8 | Contract Expiry |

### 2.8 Audit Log Report (Admin Only)

**Columns:**
| # | Column |
|---|---|
| 1 | Timestamp |
| 2 | Ticket # |
| 3 | Action |
| 4 | Field Changed |
| 5 | Old Value |
| 6 | New Value |
| 7 | Changed By |

**Filters:**
- Date range
- User
- Action type
- Ticket #

---

## 3. Filter System (All Reports)

### 3.1 Global Ticket List Filters (Top Bar)

Positioned as a **horizontal filter bar** at the top of the ticket list (JIRA-style).

```
╔══════════════════════════════════════════════════════════════════════════╗
║ 🔍 Search  │  Status ▾  │  Dept ▾  │  Priority ▾  │  Source ▾  │     ║
║            │            │          │              │            │      ║
║ Date From [___] To [___]│ Assigned ▾│ Walk-in ▾   │ SLA ▾     │ Clear║
╚══════════════════════════════════════════════════════════════════════════╝
```

| Filter | Type | Options |
|---|---|---|
| **Search** | Text input | Searches ticket #, customer name, phone, serial number, device name |
| **Status** | Multi-select dropdown | All active statuses from `statusMaster` |
| **Department** | Multi-select dropdown | From `departments` master |
| **Priority** | Multi-select dropdown | Low, Medium, High, Critical |
| **Source** | Multi-select dropdown | WhatsApp, Email, Phone, Walk-in |
| **Date Range** | Date pickers | From-To; defaults to last 30 days |
| **Assigned To** | Dropdown | Users list |
| **Walk-in** | Toggle | All / Walk-in only / Non-walk-in only |
| **SLA Status** | Multi-select | Within SLA / Warning / Breached |
| **Clear** | Button | Resets all filters |

### 3.2 Filter Behavior
- Filters apply instantly on selection (no "Apply" button needed)
- Active filters show as **chips** below the filter bar with an ✕ to remove
- Filter state persists in URL query params (shareable links)
- Filter state survives page refresh (stored in `sessionStorage`)

---

## 4. Export Functionality

### 4.1 Export to Excel
- Available on all report screens
- Exports **filtered data** (not all data)
- Uses SheetJS (client-side) — no server round-trip
- Filename: `PMTS_{ReportName}_{Date}.xlsx`
- Includes filter criteria as header row in the sheet

### 4.2 Print Summary (Phase-2)
- Browser print with `@media print` CSS
- Optimized for A4 landscape

---

## 5. Dashboard Refresh

- **Real-time:** Ticket list uses Firestore `onSnapshot` — updates automatically when tickets change.
- **Summary cards:** Re-computed on snapshot change.
- **Reports (historical):** On-demand query; no real-time listener (cost optimization).
