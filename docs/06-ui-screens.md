# PMTS — UI Screens & Key Behaviors

---

## 1. Screen Inventory

| # | Screen | Access | MVP |
|---|---|---|---|
| 1 | Login | All | ✅ |
| 2 | Reception Dashboard (Home) | All authenticated | ✅ |
| 3 | Ticket List | All authenticated | ✅ |
| 4 | Ticket Detail | All authenticated | ✅ |
| 5 | Create Ticket (Popup/Modal) | Admin, Reception | ✅ |
| 6 | Service Center Device List | All authenticated | ✅ |
| 7 | Outsourcing Report | All authenticated | ✅ |
| 8 | Print: Goods Receipt | All authenticated | ✅ |
| 9 | Print: Goods Delivery Note | All authenticated | ✅ |
| 10 | Admin: User Management | Admin | ✅ |
| 11 | Admin: Master Data (Depts, Categories, SLA, Outsourcing Cos) | Admin | ✅ |
| 12 | Admin: Status Master | Admin | ✅ |
| 13 | Admin: App Settings | Admin | ✅ |
| 14 | Admin: Audit Log | Admin | ✅ |
| 15 | Admin: SLA Report | Admin | ✅ |
| 16 | Admin: Department Summary Report | Admin | ✅ |
| 17 | Engineer Queue (Phase-2) | Engineer | ❌ |
| 18 | Customer History (Phase-2) | Admin | ❌ |

---

## 2. UI Design Principles

| Principle | Implementation |
|---|---|
| **Simple & professional** | Clean white background, subtle gray borders, blue primary accent (Atlassian-inspired) |
| **Fast for reception** | Ticket creation in popup (no page navigation), keyboard shortcuts |
| **Filters on top** | Horizontal filter bar like JIRA; no sidebar filters |
| **Minimal clicks** | Status change from dropdown on detail page, not a separate form |
| **Consistent layout** | Fixed header with logo/nav → content area → no footer clutter |
| **Responsive but desktop-first** | Optimized for 1280px+ screens; tablet readable; phone minimal |

---

## 3. Screen Details

### 3.1 Login Screen

```
┌─────────────────────────────────────────┐
│                                         │
│           [PMTS Logo]                   │
│        PMTS Service Center              │
│                                         │
│    ┌─────────────────────────┐          │
│    │ Email                    │          │
│    └─────────────────────────┘          │
│    ┌─────────────────────────┐          │
│    │ Password                 │          │
│    └─────────────────────────┘          │
│                                         │
│    [       Sign In        ]             │
│                                         │
│    Forgot password?                     │
│                                         │
└─────────────────────────────────────────┘
```

- No "Sign Up" link
- Error messages inline below fields
- "Forgot password?" sends Firebase password reset email

### 3.2 Reception Dashboard (Home)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [Logo] PMTS Service Center          🔔 Notifications    👤 Priya S. ▾ │
│─────────────────────────────────────────────────────────────────────────│
│ Dashboard │ Tickets │ SC Devices │ Outsourcing │ Reports ▾ │ Admin ▾   │
│─────────────────────────────────────────────────────────────────────────│
│                                                                         │
│ ┌──────────┐ ┌──────────┐ ┌──────────────┐ ┌──────────────┐           │
│ │ Open     │ │ SLA      │ │ At           │ │ Ready to     │  [+ New   │
│ │ Tickets  │ │ Breached │ │ Outsourcing  │ │ Deliver      │   Ticket] │
│ │   47     │ │    3     │ │     8        │ │     5        │           │
│ └──────────┘ └──────────┘ └──────────────┘ └──────────────┘           │
│                                                                         │
│ ═══════════════════ RECENT TICKETS ═════════════════════════            │
│ 🔍 Search │ Status ▾ │ Dept ▾ │ Priority ▾ │ Source ▾ │ Date ▾│ Clear │
│─────────────────────────────────────────────────────────────────────────│
│ # │ Date    │ Customer    │ Device    │ Dept  │ Status    │ SLA  │ ... │
│───┼─────────┼─────────────┼───────────┼───────┼───────────┼──────┼─────│
│ 2026/03/0042│ 01 Mar│ Rajesh K  │ Dell Ins │ COMP │ In-progress│ 🟢 │   │
│ 2026/03/0041│ 01 Mar│ TechCorp  │ HP Pro   │ COMP │ Received   │ 🟢 │   │
│ 2026/03/0040│ 28 Feb│ Anita M   │ UPS 2kVA │ PCON │ SLA ❗     │ 🔴 │   │
│ ...                                                                     │
│─────────────────────────────────────────────────────────────────────────│
│ Showing 1-50 of 47 │ ◀ Prev │ Next ▶                                   │
└─────────────────────────────────────────────────────────────────────────┘
```

**Key Behaviors:**
- Summary cards are clickable → filter ticket list to that subset
- `[+ New Ticket]` button is prominent (top-right, blue) → opens popup
- Ticket rows are clickable → navigate to Ticket Detail
- Real-time updates via Firestore `onSnapshot`

### 3.3 Create Ticket Popup (Modal)

Opens as a **centered modal overlay** (not a new page). Prevents accidental navigation.

```
┌─────────────────────────────────────────────────────────────┐
│ ✕                    Create New Ticket                      │
│─────────────────────────────────────────────────────────────│
│                                                             │
│ ── CUSTOMER ──────────────────────────────────────────────  │
│ Type: (●) Individual  ( ) Organization                      │
│                                                             │
│ Organization Name: [________________] (shown if Org)        │
│ Contact Person:    [________________] *                     │
│ Phone:             [________________] *  [Lookup 🔍]        │
│ Alt Phone:         [________________]                       │
│ Email:             [________________]                       │
│ Address:           [________________________________]        │
│ GST:               [________________]                       │
│                                                             │
│ ── DEVICE ────────────────────────────────────────────────  │
│ Category:          [Laptop           ▾] *                   │
│ Device Name/Brand: [________________] *                     │
│ Model:             [________________]                       │
│ Serial Number:     [________________]  ⚠ Dup warning        │
│ Walk-in Device:    [✓]                                      │
│ Condition:         [________________________________]        │
│ Accessories:       [Charger ✕] [Bag ✕] [+ Add]             │
│ Photos:            [📷 Upload] (max 5)                      │
│                                                             │
│ ── SERVICE ───────────────────────────────────────────────  │
│ Department:        [Computers        ▾] *                   │
│ Complaint:         [________________________________] *     │
│                    [________________________________]        │
│ Priority:          [Medium           ▾]                     │
│ Service Basis:     [Chargeable       ▾] *                   │
│ Warranty/AMC Ref:  [________________]                       │
│ Est. Cost:         [________________]                       │
│ Tags:              [power-issue ✕] [+ Add]                  │
│                                                             │
│─────────────────────────────────────────────────────────────│
│                    [ Cancel ]   [ Create Ticket ]           │
└─────────────────────────────────────────────────────────────┘
```

**Key Behaviors:**
- **Phone Lookup (🔍):** When phone is entered, auto-search `customers` collection. If found, pre-fill name, org, email, address. Shows "Existing customer: 3 previous tickets" badge.
- **Duplicate Warning:** If same serial number has an open ticket within 30 days, show amber warning: "⚠ A ticket with this serial number was created 5 days ago (2026/02/0180). Continue?"
- **Source auto-set:** Based on how the popup was triggered (manual = Phone/Walk-in toggle; WhatsApp auto-create doesn't use this popup).
- **Walk-in checkbox:** When checked, reveals "Condition on Receipt" and "Accessories" fields.
- **Required fields** marked with `*`. Validate on submit, not on blur (less annoying).
- **Keyboard shortcuts:** `Ctrl+Enter` = Create, `Esc` = Cancel.
- **After create:** Show success toast with ticket number, close popup, highlight new row in list.

### 3.4 Ticket Detail Screen

Full-page view of a single ticket.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [Logo] PMTS Service Center           🔔   👤 Priya S. ▾               │
│─────────────────────────────────────────────────────────────────────────│
│ ◀ Back to Tickets                                                       │
│                                                                         │
│ TICKET 2026/03/0042                            Status: [In-progress ▾]  │
│ Created: 01 Mar 2026, 10:15 AM by Priya S.    Priority: 🟠 High       │
│ SLA: 🟡 12h remaining                          Dept: Computers         │
│─────────────────────────────────────────────────────────────────────────│
│                                                                         │
│ ┌─── LEFT PANEL (60%) ────────────────┐ ┌─── RIGHT PANEL (40%) ──────┐│
│ │                                      │ │                            ││
│ │ ── CUSTOMER                          │ │ ── ASSIGNMENT              ││
│ │ Name: Rajesh Kumar                   │ │ Dept Head: Suresh M.       ││
│ │ Phone: +91-98765-43210 [📞][💬]     │ │ Engineer: [Vikram S.    ▾] ││
│ │ Email: rajesh@example.com            │ │                            ││
│ │ Type: Individual                     │ │ ── ACTIONS                 ││
│ │ 📋 3 previous tickets               │ │ [📄 Print Receipt]         ││
│ │                                      │ │ [📄 Print Delivery Note]   ││
│ │ ── DEVICE                            │ │ [🚚 Send to Outsourcing]   ││
│ │ Dell Inspiron 15 (Model: 3520)       │ │ [📥 Received from Outsrc]  ││
│ │ S/N: SN2024XYZ789                    │ │ [🗑 Delete Ticket]         ││
│ │ Category: Laptop                     │ │                            ││
│ │ Condition: Minor scratches on lid    │ │ ── OUTSOURCING             ││
│ │ Accessories: Charger, Bag            │ │ Company: —                 ││
│ │ [📷 photo1] [📷 photo2]             │ │ Sent: —                    ││
│ │                                      │ │ Received: —               ││
│ │ ── SERVICE                           │ │ DN#: —                     ││
│ │ Complaint: Not turning on...         │ │                            ││
│ │ Basis: Chargeable                    │ │ ── SLA DETAILS             ││
│ │ Est. Cost: ₹2,500                   │ │ Rule: High/Computers       ││
│ │ Tags: power-issue, dell              │ │ Due: 02 Mar 10:15 AM      ││
│ │                                      │ │ Elapsed: 12h              ││
│ │ ── TIMELINE / NOTES ────────────     │ │ Paused: 0h                ││
│ │                                      │ │                            ││
│ │ [+ Add Note]  (●) Internal (○) Cust │ │                            ││
│ │                                      │ │                            ││
│ │ 🔧 11:00 AM - Vikram S. (internal)  │ │                            ││
│ │ "Opened device, diagnosing mobo"     │ │                            ││
│ │                                      │ │                            ││
│ │ ⚙ 10:15 AM - System                 │ │                            ││
│ │ "Ticket created by Priya S."         │ │                            ││
│ │ "Status → Received"                  │ │                            ││
│ │                                      │ │                            ││
│ └──────────────────────────────────────┘ └────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────────┘
```

**Key Behaviors:**
- **Status dropdown** on detail page — only shows allowed transitions based on current status + `statusMaster`.
- **Status change** triggers: confirmation prompt → saves → adds to timeline → fires WhatsApp notification (if customer-visible status) → updates SLA.
- **Assignment dropdown** — reception/admin can reassign engineer.
- **"Send to Outsourcing" button** — opens small modal: select outsourcing company → generates delivery note number → prints delivery note → updates status.
- **"Received from Outsourcing" button** — appears only when status is "Sent to Outsourcing Company". Records received date, vendor notes.
- **Timeline/Notes** — reverse chronological. System events (status changes, assignment changes) interspersed with manual notes. Internal notes have a 🔒 icon; customer-visible have 💬.
- **Edit fields** — click on a field to edit inline (or an Edit button that opens edit mode). Saves trigger audit log.
- **Phone links** — `[📞]` opens `tel:` link, `[💬]` opens WhatsApp deep link.
- **Previous tickets** — clickable count opens a flyout/popup showing customer's ticket history.

### 3.5 Service Center Device List Screen

Dedicated view for walk-in devices physically present in the service center.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ SERVICE CENTER DEVICES                              [Export Excel 📊]   │
│─────────────────────────────────────────────────────────────────────────│
│ Status ▾ │ Department ▾ │ Assigned ▾ │ Days in SC ▾ │              Clear│
│─────────────────────────────────────────────────────────────────────────│
│ # │ Received  │ Days │ Customer  │ Phone    │ Device  │ S/N    │Status │
│───┼───────────┼──────┼───────────┼──────────┼─────────┼────────┼───────│
│ 42│ 01 Mar    │ 0d   │ Rajesh K  │ 9876..   │ Dell Ins│ SN20.. │ In-prg│
│ 38│ 27 Feb    │ 2d   │ Anita M   │ 9854..   │ HP Pro  │ SN19.. │ At OS │
│ ...                                                                     │
└─────────────────────────────────────────────────────────────────────────┘
```

**Includes:** All tickets where `isWalkIn == true` AND status is NOT terminal, OR `status == 'brought-to-sc'`.

### 3.6 Outsourcing Report Screen

```
┌─────────────────────────────────────────────────────────────────────────┐
│ DEVICES AT OUTSOURCING                              [Export Excel 📊]   │
│─────────────────────────────────────────────────────────────────────────│
│ Company ▾ │ Department ▾ │ Date Range │ Days > [__] │              Clear│
│─────────────────────────────────────────────────────────────────────────│
│ # │ Sent Date │ Days │ Customer │ Device │ S/N  │ Company    │ DN#    │
│───┼───────────┼──────┼──────────┼────────┼──────┼────────────┼────────│
│ 38│ 27 Feb    │ 2d   │ Anita M  │ HP Pro │SN19..│ ChipFix    │DN-0012│
│ ...                                                                     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Admin Screens

### 4.1 User Management

```
┌─────────────────────────────────────────────────┐
│ USER MANAGEMENT                    [+ Add User] │
│─────────────────────────────────────────────────│
│ Name      │ Email            │ Role    │ Active │
│───────────┼──────────────────┼─────────┼────────│
│ Priya S.  │ rec1@pmts.local  │ recep.  │ ✅     │
│ Meena R.  │ rec2@pmts.local  │ recep.  │ ✅     │
│ Admin     │ admin@pmts.local │ admin   │ ✅     │
│─────────────────────────────────────────────────│
│ Click row to edit / disable                     │
└─────────────────────────────────────────────────┘
```

**Add User modal:** Name, Email, Role dropdown, Temp password → calls Cloud Function → creates Firebase Auth user + Firestore user doc + sets custom claims.

### 4.2 Master Data Screens

Tabbed interface OR separate menu items for:
- **Departments** — CRUD: code, name, department head
- **Device Categories** — CRUD: name, linked department
- **Outsourcing Companies** — CRUD: name, contact, phone, specialties
- **SLA Rules** — CRUD: department × priority = hours, escalation rules
- **Status Master** — CRUD: status ID, label, scope, transitions, color, SLA pause flag
- **WhatsApp Templates** — View registered templates, link to Meta template names

All master data screens follow a consistent pattern:
- Table with search
- "+ Add" button → modal form
- Row click → edit modal
- Soft delete (disable) instead of hard delete

### 4.3 App Settings

Single form:
- Company name, address, phone, email, GST
- Logo upload
- WhatsApp Business Phone ID, Account ID
- Default priority, duplicate check days, idle timeout
- Print settings

---

## 5. Global UI Behaviors

### 5.1 Navigation
- **Top nav bar:** Logo + company name (left), navigation links (center), notifications + user menu (right)
- **User menu (▾):** Profile, Change Password, Logout
- **Admin menu (▾):** Only visible for admin role — Users, Master Data, Settings, Audit Log

### 5.2 Notifications (In-App)
- Bell icon with unread count badge
- Dropdown shows: new ticket assignments, SLA warnings, outsourcing returns
- Click → navigate to relevant ticket
- Stored in Firestore `notifications/{uid}/items/{notifId}`

### 5.3 Toast Messages
- Success (green): "Ticket 2026/03/0042 created"
- Error (red): "Failed to save. Please try again."
- Warning (amber): "Duplicate serial number detected"
- Auto-dismiss after 5 seconds; manual dismiss via ✕

### 5.4 Loading States
- Skeleton screens for initial loads (not spinners)
- Inline spinners for button actions (disable button + show spinner)

### 5.5 Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `N` | Open New Ticket popup (when not in input field) |
| `Ctrl+Enter` | Submit form (in popup/modal) |
| `Esc` | Close popup/modal |
| `/` | Focus search box |

### 5.6 Color Palette
| Element | Color | Hex |
|---|---|---|
| Primary (buttons, links) | Blue | `#0052CC` |
| Success | Green | `#36B37E` |
| Warning | Amber | `#FFAB00` |
| Error / Danger | Red | `#DE350B` |
| Background | White | `#FFFFFF` |
| Surface (cards) | Light gray | `#F4F5F7` |
| Text primary | Dark gray | `#172B4D` |
| Text secondary | Medium gray | `#6B778C` |
| Border | Light border | `#DFE1E6` |

*(Inspired by Atlassian Design System)*

### 5.7 Typography
- Font: `Inter` or `Segoe UI` (system font stack as fallback)
- Headings: 600 weight
- Body: 400 weight, 14px base
- Monospace (ticket numbers): `JetBrains Mono` or `Consolas`

### 5.8 Responsive Behavior
| Breakpoint | Behavior |
|---|---|
| ≥ 1280px | Full layout, all columns visible |
| 1024–1279px | Hide less important columns, compress padding |
| 768–1023px | Stack ticket detail panels vertically |
| < 768px | Simplified read-only view; create ticket via reduced form |
