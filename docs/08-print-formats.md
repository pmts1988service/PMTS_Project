# PMTS — Print Formats (A5: 148.5mm × 210mm)

---

## 1. General Print Rules

| Rule | Detail |
|---|---|
| **Page size** | A5 (148.5mm × 210mm), portrait orientation |
| **Implementation** | HTML + CSS `@media print` with `@page { size: A5; margin: 8mm; }` |
| **Trigger** | Button click on Ticket Detail screen → opens print preview in new tab → `window.print()` |
| **Copies** | Goods Receipt: 2 copies (customer + service center); Delivery Note: 2 copies (outsourcing Co + service center) |
| **Header** | Company logo (left) + Company name + address + phone + email (right) |
| **Footer** | "This is a computer-generated document" + print timestamp |
| **Fonts** | Body: 10pt system font; Headers: 12pt bold; Ticket #: 14pt bold mono |
| **Barcode/QR** | Phase-2: QR code encoding ticket URL for quick lookup |

---

## 2. Goods Receipt (Proof of Device Collection)

**Purpose:** Given to walk-in customer when they leave a device for repair, OR when they collect the repaired device. Serves as proof of custody transfer.

**When printed:**
- When device is left at service center (status: `received` or `in-progress`)
- When device is returned to customer (status: `repaired-and-delivered` or `delivered-without-repair`)

**The title changes based on context:**
- Device drop-off → "GOODS RECEIPT — DEVICE RECEIVED"
- Device pickup → "GOODS RECEIPT — DEVICE RETURNED"

### 2.1 Layout

```
┌──────────────────────────────────────────────────────────────┐  ← A5
│                                                              │
│  [LOGO]  PMTS SERVICE CENTER                                 │
│          123, Industrial Area, Bangalore - 560001            │
│          Ph: +91-98765-00000 | info@pmts.example.com         │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│         GOODS RECEIPT — DEVICE RECEIVED                      │
│                                                              │
│  Ticket No: 2026/03/0042          Date: 01 Mar 2026         │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  CUSTOMER DETAILS                                            │
│  Name:         Rajesh Kumar                                  │
│  Organization: —                                             │
│  Phone:        +91-98765-43210                               │
│  Email:        rajesh@example.com                            │
│  Address:      42, MG Road, Bangalore 560001                 │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  DEVICE DETAILS                                              │
│  Category:     Laptop                                        │
│  Device:       Dell Inspiron 15                              │
│  Model:        3520                                          │
│  Serial No:    SN2024XYZ789                                  │
│  Condition:    Minor scratches on lid, battery not holding   │
│                charge                                        │
│  Accessories:  Charger, Laptop Bag                           │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  SERVICE DETAILS                                             │
│  Department:   Computers                                     │
│  Complaint:    Laptop not turning on. Power LED blinks       │
│                3 times.                                      │
│  Priority:     High                                          │
│  Service Type: Chargeable                                    │
│  Est. Cost:    ₹2,500                                       │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  TERMS & CONDITIONS                                          │
│  1. Device will be handled with care but PMTS is not         │
│     liable for pre-existing damage noted above.              │
│  2. Estimated cost is approximate. Final cost will be        │
│     communicated before repair. Repair proceeds only         │
│     upon approval.                                           │
│  3. Device must be collected within 30 days of               │
│     completion notification. Uncollected devices are         │
│     subject to storage charges.                              │
│  4. Please present this receipt to collect your device.      │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  Received by: ________________    Customer: ________________ │
│  (Service Center)                  (Signature)               │
│                                                              │
│  ────────────────────────────────────────────────────────     │
│  This is a computer-generated document.                      │
│  Printed on: 01 Mar 2026, 10:20 AM                          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### 2.2 Required Fields

| Section | Fields |
|---|---|
| **Header** | Logo, company name, address, phone, email |
| **Document** | Title (DEVICE RECEIVED / DEVICE RETURNED), ticket number, date |
| **Customer** | Name, organization (if applicable), phone, email, address |
| **Device** | Category, device name, model, serial number, condition on receipt, accessories |
| **Service** | Department, nature of complaint, priority, service type, estimated cost |
| **Footer** | Terms & conditions, signature lines, print timestamp |

### 2.3 Print Rules

| Rule | Detail |
|---|---|
| Condition text | Only shown on "DEVICE RECEIVED" version |
| Est. Cost | Only shown if `serviceBasis == 'chargeable'` |
| Accessories | Only shown if any were handed over |
| Terms & Conditions | Configurable in Admin settings (text area) |
| Signature lines | Physical signature on printed copy |
| Copy label | "CUSTOMER COPY" on first print, "SERVICE CENTER COPY" on second (or print 2 pages) |

---

## 3. Goods Delivery Note (To Outsourcing Company)

**Purpose:** Accompanies a device when it is sent to an outsourcing/repair company. Serves as a handover record.

**When printed:** When status changes to "Sent to Outsourcing Company" and user clicks "Print Delivery Note".

### 3.1 Layout

```
┌──────────────────────────────────────────────────────────────┐  ← A5
│                                                              │
│  [LOGO]  PMTS SERVICE CENTER                                 │
│          123, Industrial Area, Bangalore - 560001            │
│          Ph: +91-98765-00000 | info@pmts.example.com         │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│                  GOODS DELIVERY NOTE                         │
│                                                              │
│  DN No:   DN-2026/03/0012             Date: 01 Mar 2026     │
│  Ticket:  2026/03/0042                                       │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  OUTSOURCING COMPANY                                         │
│  Company:  ChipFix Electronics                               │
│  Contact:  Ravi P.                                           │
│  Phone:    +91-98123-45678                                   │
│  Address:  12, SP Road, Bangalore                            │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  DEVICE DETAILS                                              │
│  ┌────┬──────────────┬───────────┬──────────────┬──────────┐ │
│  │ #  │ Device       │ Model     │ Serial No    │ Qty      │ │
│  ├────┼──────────────┼───────────┼──────────────┼──────────┤ │
│  │ 1  │ Dell Inspiron│ 3520      │ SN2024XYZ789 │ 1        │ │
│  │    │ 15           │           │              │          │ │
│  └────┴──────────────┴───────────┴──────────────┴──────────┘ │
│                                                              │
│  Accessories Sent: Charger                                   │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  REPAIR DETAILS                                              │
│  Department:    Computers                                    │
│  Nature of      Laptop not turning on. Power LED blinks      │
│  Complaint:     3 times. Suspected motherboard IC failure.   │
│  Customer:      Rajesh Kumar (+91-98765-43210)               │
│  Service Type:  Chargeable                                   │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  INSTRUCTIONS TO VENDOR                                      │
│  1. Please diagnose and provide cost estimate before         │
│     proceeding with repair.                                  │
│  2. Return device to PMTS Service Center upon completion.    │
│  3. Include repair report and invoice with the device.       │
│  ────────────────────────────────────────────────────────     │
│                                                              │
│  Sent by:  ________________    Received by: ________________ │
│  (PMTS)     Date: ________     (Vendor)      Date: ________ │
│                                                              │
│  ────────────────────────────────────────────────────────     │
│  This is a computer-generated document.                      │
│  Printed on: 01 Mar 2026, 2:05 PM                           │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 Required Fields

| Section | Fields |
|---|---|
| **Header** | Logo, company name, address, phone, email |
| **Document** | Title, DN number (auto-generated), date, linked ticket number |
| **Outsourcing Company** | Company name, contact person, phone, address |
| **Device Table** | Row #, device name, model, serial number, quantity |
| **Accessories** | List of accessories sent with device |
| **Repair Details** | Department, complaint description, customer name + phone, service type |
| **Instructions** | Standard vendor instructions (configurable in Admin) |
| **Signatures** | Sent-by (PMTS staff), Received-by (vendor), dates |
| **Footer** | Print timestamp |

### 3.3 Print Rules

| Rule | Detail |
|---|---|
| DN Number | Auto-generated: `DN-YYYY/MM/XXXX` from `settings/app.deliveryNoteCounter` |
| Device table | Currently single-device; Phase-2 may support multi-device |
| Customer phone | Included so vendor can contact customer if needed |
| Copies | 2: one for outsourcing company, one kept by service center |
| Instructions | Configurable text in Admin → `settings/app.vendorInstructions` |
| Copy label | "VENDOR COPY" / "SERVICE CENTER COPY" |

---

## 4. CSS Print Implementation

```css
/* print.css — loaded only for print pages */

@page {
  size: A5 portrait; /* 148.5mm × 210mm */
  margin: 8mm;
}

@media print {
  body {
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 10pt;
    color: #000;
    line-height: 1.4;
  }

  .print-header {
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 2px solid #333;
    padding-bottom: 6px;
    margin-bottom: 8px;
  }

  .print-header img {
    width: 48px;
    height: 48px;
  }

  .print-header .company-info {
    font-size: 9pt;
    line-height: 1.3;
  }

  .print-header .company-name {
    font-size: 13pt;
    font-weight: 700;
  }

  .print-title {
    text-align: center;
    font-size: 12pt;
    font-weight: 700;
    margin: 8px 0;
    text-transform: uppercase;
    letter-spacing: 1px;
  }

  .print-section {
    margin-bottom: 6px;
  }

  .print-section h3 {
    font-size: 9pt;
    font-weight: 700;
    text-transform: uppercase;
    color: #555;
    margin-bottom: 3px;
    border-bottom: 1px solid #ccc;
  }

  .print-field {
    display: flex;
    gap: 8px;
    font-size: 10pt;
    margin-bottom: 2px;
  }

  .print-field .label {
    font-weight: 600;
    min-width: 100px;
    color: #333;
  }

  .print-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9pt;
  }

  .print-table th, .print-table td {
    border: 1px solid #999;
    padding: 3px 6px;
    text-align: left;
  }

  .print-table th {
    background: #eee;
    font-weight: 600;
  }

  .print-signature {
    display: flex;
    justify-content: space-between;
    margin-top: 20px;
    font-size: 9pt;
  }

  .print-signature .sig-block {
    text-align: center;
    width: 45%;
  }

  .print-signature .sig-line {
    border-bottom: 1px solid #333;
    height: 30px;
    margin-bottom: 4px;
  }

  .print-footer {
    margin-top: 8px;
    font-size: 8pt;
    color: #666;
    text-align: center;
    border-top: 1px solid #ccc;
    padding-top: 4px;
  }

  /* Hide non-print elements */
  .no-print,
  nav,
  .filter-bar,
  button:not(.print-trigger) {
    display: none !important;
  }
}
```

---

## 5. Print Flow (Code)

```javascript
function printGoodsReceipt(ticket, type = 'received') {
  // type: 'received' | 'returned'
  const printWindow = window.open('', '_blank');
  const html = generateGoodsReceiptHTML(ticket, type);
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.print();
    // Don't auto-close — let user decide
  };
}

function printDeliveryNote(ticket, outsourcingRecord) {
  const printWindow = window.open('', '_blank');
  const html = generateDeliveryNoteHTML(ticket, outsourcingRecord);
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.print();
  };
}
```

---

## 6. Phase-2 Print Enhancements

| Enhancement | Description |
|---|---|
| QR code | Encode ticket URL; scan to open ticket detail on phone |
| Digital signature | Capture touch/stylus signature on tablet |
| Auto-print on status change | When status changes to "Ready to Deliver", auto-prompt print |
| Print log | Track which documents were printed, when, by whom |
| Thermal printer support | 80mm receipt printer format (for quick receipts) |
