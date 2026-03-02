# PMTS — Risks, Edge Cases & Open Questions

---

## 1. Risks

### 1.1 Technical Risks

| # | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R1 | **WhatsApp template rejection** by Meta | Cannot send automated notifications | Medium | Submit templates early (2+ weeks before go-live). Use generic UTILITY templates. Have fallback: manual follow-up. |
| R2 | **Meta API changes/deprecation** | Integration breaks | Low | Pin API version (v21.0). Subscribe to Meta developer changelog. Abstract API calls behind a service layer. |
| R3 | **Firestore read/write limits exceeded** | Real-time dashboard stops updating; ticket creation fails | Low (single branch) | Monitor usage in Firebase Console. Optimize: batch reads, minimize `onSnapshot` listeners, use pagination. Free tier: 50K reads/20K writes per day. |
| R4 | **Cloud Function cold starts** | WhatsApp webhook response > 5s → Meta retries → duplicates | Medium | Use `min_instances: 1` to keep one instance warm. Respond 200 immediately, process async. |
| R5 | **Data inconsistency** from concurrent edits | Two receptionists edit same ticket simultaneously | Low | Use Firestore transactions for critical updates (status changes). Show "last updated X ago" on detail page. Phase-2: optimistic locking with `updatedAt` check. |
| R6 | **Firebase Auth token not refreshed** after role change | User sees stale permissions | Medium | Force `getIdToken(true)` on every app load. Show "Your permissions have changed, please re-login" if token claims mismatch. |
| R7 | **Print formatting varies** across browsers/printers | Goods Receipt / Delivery Note layout broken | Medium | Test on Chrome + Edge. Use `@page` CSS with fixed mm units. Provide a "Print looks wrong?" help link. Consider PDF generation (Phase-2). |
| R8 | **Internet outage at service center** | Cannot create tickets, look up history | High impact, Low freq | Phase-2: Service Worker + IndexedDB for offline queue. MVP: manual paper fallback (print blank forms). |

### 1.2 Business Risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R9 | **Reception staff resistance** to new system | Low adoption, data gaps | Keep UI ultra-simple. Train with real scenarios. Show time-saving benefits early (search, history). |
| R10 | **Customer sends WhatsApp in non-English** | Auto-ticket has garbled complaint text | Store as-is. Reception reviews and corrects. Phase-2: language detection. |
| R11 | **Customer sends spam/irrelevant WhatsApp messages** | Junk tickets created | Rate limiting (5 msgs/5min). Duplicate check (48h window). Reception can quickly close junk tickets. |
| R12 | **Device dispute** — customer claims device was damaged by service center | Legal/reputation risk | Photos on receipt (MVP), condition notes, printed Goods Receipt with accessories list. Phase-2: digital signature. |
| R13 | **Outsourcing company loses device** | Customer loss, liability | Goods Delivery Note as proof. Outsourcing report with aging highlights. Alert for devices at outsourcing > 7 days. |

---

## 2. Edge Cases

### 2.1 Ticket Creation

| # | Edge Case | Handling |
|---|---|---|
| E1 | **Same customer, same device, within 30 days** | Show warning: "Duplicate detected — Ticket 2026/02/0180 (same serial, 5 days ago). Create anyway?" Allow creation (not block). |
| E2 | **Customer has no phone number** (email only) | Phone is required for walk-in/phone tickets. For WhatsApp auto-tickets, phone always exists. For email auto-tickets (Phase-2), allow no phone. |
| E3 | **Serial number format varies** (spaces, dashes, case) | Normalize: strip spaces/dashes, uppercase, before duplicate check. Store original user input. |
| E4 | **Multiple devices per walk-in visit** | MVP: Create one ticket per device. Link them by customer ID. Receptionist understands "2 tickets for same customer". Phase-2: Multi-device ticket. |
| E5 | **WhatsApp message with only media, no text** | Create ticket with complaint = "WhatsApp inquiry — media attached". Attach media. Reception fills in details. |
| E6 | **WhatsApp message from unknown number** (no contact name) | Create customer with name = "Unknown" + phone. Reception updates on review. |

### 2.2 Status Transitions

| # | Edge Case | Handling |
|---|---|---|
| E7 | **Trying to move status backwards** (e.g., In-progress → Received) | Block in UI — only forward transitions allowed per `statusMaster`. Admin can override if needed (admin bypass flag). |
| E8 | **"Brought to SC" for non-walk-in ticket** | Changes `isWalkIn` behavior: add device to SC device list. Walk-in statuses become available. Ticket retains original source. |
| E9 | **Outsourcing company returns device unrepairable** | Status: Received from Outsourcing → Delivered Without Repair. Vendor notes: "Unrepairable — reason". |
| E10 | **Device sent to outsourcing twice** (first vendor failed) | Multiple entries in `outsourcing` sub-collection. Each has own DN#, dates. `outsourcing.currentlyAtOutsourcing` tracks latest state. |
| E11 | **Ticket closed but customer calls back about same issue** | Create a new ticket. Reference previous ticket in notes. Link via customer history. |

### 2.3 WhatsApp

| # | Edge Case | Handling |
|---|---|---|
| E12 | **Customer sends 10 messages rapidly** | First message creates ticket. Messages 2-10 append as notes to same ticket (48h dedup window). Rate limit warning at 5+ messages. |
| E13 | **Customer sends message to old number / wrong number** | Only the registered WhatsApp Business number receives webhooks. Old numbers: setup redirect or auto-reply. |
| E14 | **Meta webhook is down / not delivered** | No ticket created. Customer has no acknowledgment. Mitigation: monitor Cloud Function invocation frequency; alert if drops to zero. |
| E15 | **WhatsApp reply to "DEVICE READY" leads to conversation** | Within 24h window: free-form replies work. After 24h: only templates. Store all exchanges as notes. |

### 2.4 Printing

| # | Edge Case | Handling |
|---|---|---|
| E16 | **Long complaint text overflows A5 page** | CSS: `overflow-wrap: break-word`. If text exceeds ~300 chars, truncate with "..." on print. Full text in notes. |
| E17 | **Printing without a connected printer** | Browser print dialog handles this. Show user message: "Connect printer and try again." |
| E18 | **Reprinting Goods Receipt / Delivery Note** | Allow reprint any time from ticket detail. Show "Reprint" button. Log reprint in audit. |

---

## 3. Open Questions for Stakeholder Confirmation

### 3.1 Critical — Must Confirm Before Build

| # | Question | Options/Context | Default Assumption |
|---|---|---|---|
| Q1 | **Ticket number reset: monthly or yearly?** | Monthly `2026/03/0042` vs yearly `2026/04821`. Monthly recommended (shorter numbers, instant month context). | Monthly |
| Q2 | **How many reception users initially?** | Drives Firebase Auth plan. You mentioned 4. | 4 reception + 1 admin |
| Q3 | **Currency for estimated cost?** | Assuming INR (`₹`). | INR |
| Q4 | **Business hours for SLA?** | 24×7 calendar hours (simpler) vs Mon-Sat 9-6 (accurate but complex). | 24×7 calendar hours |
| Q5 | **Terms & conditions text for Goods Receipt?** | Need exact legal text for print. | Generic placeholder provided; you supply final text |
| Q6 | **Vendor instructions text for Delivery Note?** | Need exact text. | Generic placeholder provided |
| Q7 | **Company logo file?** | PNG/SVG for UI header and print. Supply before UI build. | Placeholder |
| Q8 | **Company address, phone, email?** | For branding in UI and printouts. | Placeholder values |

### 3.2 Important — Confirm Before Go-Live

| # | Question | Options/Context | Default Assumption |
|---|---|---|---|
| Q9 | **Department heads — who are they?** | Need names/emails to create accounts and assign as default heads. | Will be provided during setup |
| Q10 | **List of outsourcing companies?** | Names, contacts, specialties. Need for master data. | Will be seeded during setup |
| Q11 | **Device categories — complete list?** | Laptop, Desktop, CCTV Camera, EPABX, UPS, Smart Switch, etc. | Basic list provided; refine with stakeholder |
| Q12 | **WhatsApp Business number — which number?** | Must be a number not already registered on regular WhatsApp. Needs Meta Business verification. | To be registered |
| Q13 | **Meta Business verification status?** | Required for WhatsApp API access. Takes 2–14 days. Start now. | Not yet started |
| Q14 | **Email domain for user accounts?** | `@pmts.local`? `@company.com`? Or generic `@gmail.com`? | `@company.com` or any email |
| Q15 | **Walk-in signature on receipt — physical or digital?** | Physical (pen on paper) is MVP. Digital (touch signature) is Phase-2. | Physical in MVP |

### 3.3 Nice to Know — Can Decide Later

| # | Question | Options/Context |
|---|---|---|
| Q16 | **Do you want SMS fallback** for customers without WhatsApp? | Adds SMS gateway cost. Phase-2. |
| Q17 | **Multi-branch plans?** | If yes, design branch-scoping into data model now (add `branchId` field). If no, skip. |
| Q18 | **Customer feedback survey** via WhatsApp after ticket closure? | Phase-2 feature. Quick yes/no to confirm it's desired. |
| Q19 | **Integration with accounting software** (Tally, Zoho, etc.)? | For invoicing from chargeable tickets. Out of scope but good to know if planned. |
| Q20 | **Data export / backup schedule?** | Daily automated Firestore export to GCS bucket? Weekly? |

---

## 4. Dependencies & Blockers

| # | Dependency | Required By | Status |
|---|---|---|---|
| D1 | Firebase project `pmts-cc9a5` | Immediately | ✅ Created |
| D2 | Meta Business Account + verification | Before WhatsApp integration | ⬜ Needed |
| D3 | WhatsApp Business number registration | Before WhatsApp integration | ⬜ Needed |
| D4 | Message template approval | Before WhatsApp auto-replies | ⬜ Needed |
| D5 | Company branding assets (logo, text) | Before UI build | ⬜ Needed |
| D6 | GitHub repo `pmts1988service/PMTS_Project` | Immediately | ✅ Created |
| D7 | Firebase Hosting setup | Immediately | ✅ Done |
| D8 | Service account for GitHub Actions | For CI/CD | ❌ Blocked (original error) |
| D9 | Domain name (optional) | For custom URL | ⬜ Optional |
| D10 | SSL certificate | Auto-provided by Firebase Hosting | ✅ Automatic |

---

## 5. Recommended Immediate Actions

| # | Action | Who | Timeline |
|---|---|---|---|
| 1 | **Start Meta Business verification** | Product owner | Today (takes 2-14 days) |
| 2 | **Register WhatsApp Business number** | Product owner | After Meta verification |
| 3 | **Submit message templates** to Meta | Developer | After number registration |
| 4 | **Provide company branding** (logo, address, T&C text) | Product owner | Within 1 week |
| 5 | **Confirm open questions Q1–Q8** | Product owner | Within 2 days |
| 6 | **Fix GitHub Actions service account** (original error) | Developer | Today |
| 7 | **Begin MVP development** | Developer | After Q1–Q8 confirmed |
