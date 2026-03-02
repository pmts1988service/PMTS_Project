/**
 * PMTS Print Component
 * Generates A5 print documents:
 *  - Goods Receipt (Device Received / Device Returned)
 *  - Goods Delivery Note (To Outsourcing Company)
 */
var PMTS = window.PMTS || {};

PMTS.print = {
  /**
   * Print Goods Receipt
   * @param {Object} ticket - full ticket document
   * @param {string} type - 'received' | 'returned'
   */
  async goodsReceipt(ticket, type = 'received') {
    const settings = await PMTS.db.getAppSettings() || {};
    const title = type === 'returned' ? 'GOODS RECEIPT — DEVICE RETURNED' : 'GOODS RECEIPT — DEVICE RECEIVED';
    const copies = settings.goodsReceiptCopies || 2;
    const copyLabels = ['CUSTOMER COPY', 'SERVICE CENTER COPY'];

    const pages = [];
    for (let i = 0; i < copies; i++) {
      pages.push(this._goodsReceiptPage(ticket, title, settings, copyLabels[i] || `COPY ${i + 1}`));
    }

    this._openPrintWindow(pages.join('<div class="page-break"></div>'), settings);
  },

  _goodsReceiptPage(ticket, title, settings, copyLabel) {
    const c = ticket.customer || {};
    const d = ticket.device || {};
    const s = ticket.service || {};
    const now = new Date();

    return `
      <div class="print-page">
        <div class="copy-label">${this._esc(copyLabel)}</div>
        ${this._header(settings)}
        <div class="print-title">${this._esc(title)}</div>

        <div class="print-meta">
          <div class="print-field"><span class="label">Ticket No:</span><span class="value text-mono" style="font-size:12pt;font-weight:700">${this._esc(ticket.ticketNumber)}</span></div>
          <div class="print-field"><span class="label">Date:</span><span class="value">${this._formatPrintDate(ticket.createdAt)}</span></div>
        </div>
        <hr>

        <div class="print-section">
          <h3>Customer Details</h3>
          <div class="print-field"><span class="label">Name:</span><span class="value">${this._esc(c.contactPersonName || '—')}</span></div>
          ${c.companyName ? `<div class="print-field"><span class="label">Organization:</span><span class="value">${this._esc(c.companyName)}</span></div>` : ''}
          <div class="print-field"><span class="label">Phone:</span><span class="value">${this._esc(c.phone || '—')}</span></div>
          ${c.email ? `<div class="print-field"><span class="label">Email:</span><span class="value">${this._esc(c.email)}</span></div>` : ''}
          ${c.address ? `<div class="print-field"><span class="label">Address:</span><span class="value">${this._esc(c.address)}</span></div>` : ''}
        </div>
        <hr>

        <div class="print-section">
          <h3>Device Details</h3>
          <div class="print-field"><span class="label">Category:</span><span class="value">${this._esc(d.categoryName || '—')}</span></div>
          <div class="print-field"><span class="label">Device:</span><span class="value">${this._esc(d.deviceName || '—')}</span></div>
          ${d.modelNumber ? `<div class="print-field"><span class="label">Model:</span><span class="value">${this._esc(d.modelNumber)}</span></div>` : ''}
          <div class="print-field"><span class="label">Serial No:</span><span class="value text-mono">${this._esc(d.serialNumber || '—')}</span></div>
          ${title.includes('RECEIVED') && d.conditionOnReceipt ? `<div class="print-field"><span class="label">Condition:</span><span class="value">${this._esc(d.conditionOnReceipt)}</span></div>` : ''}
          ${d.accessories && d.accessories.length ? `<div class="print-field"><span class="label">Accessories:</span><span class="value">${this._esc(d.accessories.join(', '))}</span></div>` : ''}
        </div>
        <hr>

        <div class="print-section">
          <h3>Service Details</h3>
          <div class="print-field"><span class="label">Department:</span><span class="value">${this._esc(ticket.departmentName || '—')}</span></div>
          <div class="print-field"><span class="label">Complaint:</span><span class="value">${this._esc(s.natureOfComplaint || ticket.natureOfComplaint || '—')}</span></div>
          <div class="print-field"><span class="label">Priority:</span><span class="value">${this._esc(ticket.priority || '—')}</span></div>
          <div class="print-field"><span class="label">Service Type:</span><span class="value">${this._esc(s.serviceBasis || ticket.serviceBasis || '—')}</span></div>
          ${(s.serviceBasis || ticket.serviceBasis) === 'chargeable' && (s.estimatedCost || ticket.estimatedCost) ? `<div class="print-field"><span class="label">Est. Cost:</span><span class="value">₹${PMTS.utils.formatCurrency(s.estimatedCost || ticket.estimatedCost)}</span></div>` : ''}
        </div>
        <hr>

        ${settings.goodsReceiptTerms ? `
        <div class="print-section">
          <h3>Terms & Conditions</h3>
          <div style="font-size:8pt;line-height:1.3;white-space:pre-line">${this._esc(settings.goodsReceiptTerms)}</div>
        </div>
        <hr>` : ''}

        <div class="print-signature">
          <div class="sig-block">
            <div class="sig-line"></div>
            <div>Received by (Service Center)</div>
          </div>
          <div class="sig-block">
            <div class="sig-line"></div>
            <div>Customer (Signature)</div>
          </div>
        </div>

        ${this._footer(now)}
      </div>
    `;
  },

  /**
   * Print Delivery Note to outsourcing company
   * @param {Object} ticket - full ticket document
   */
  async deliveryNote(ticket) {
    const settings = await PMTS.db.getAppSettings() || {};
    const os = ticket.outsourcing || {};
    const copies = settings.deliveryNoteCopies || 2;
    const copyLabels = ['VENDOR COPY', 'SERVICE CENTER COPY'];

    const pages = [];
    for (let i = 0; i < copies; i++) {
      pages.push(this._deliveryNotePage(ticket, os, settings, copyLabels[i] || `COPY ${i + 1}`));
    }

    this._openPrintWindow(pages.join('<div class="page-break"></div>'), settings);
  },

  _deliveryNotePage(ticket, os, settings, copyLabel) {
    const d = ticket.device || {};
    const c = ticket.customer || {};
    const now = new Date();

    return `
      <div class="print-page">
        <div class="copy-label">${this._esc(copyLabel)}</div>
        ${this._header(settings)}
        <div class="print-title">GOODS DELIVERY NOTE</div>

        <div class="print-meta">
          <div class="print-field"><span class="label">DN No:</span><span class="value text-mono" style="font-size:11pt;font-weight:700">${this._esc(os.deliveryNoteNumber || '—')}</span></div>
          <div class="print-field"><span class="label">Date:</span><span class="value">${this._formatPrintDate(os.sentDate || new Date())}</span></div>
          <div class="print-field"><span class="label">Ticket:</span><span class="value text-mono">${this._esc(ticket.ticketNumber)}</span></div>
        </div>
        <hr>

        <div class="print-section">
          <h3>Outsourcing Company</h3>
          <div class="print-field"><span class="label">Company:</span><span class="value">${this._esc(os.companyName || '—')}</span></div>
          ${os.contactPerson ? `<div class="print-field"><span class="label">Contact:</span><span class="value">${this._esc(os.contactPerson)}</span></div>` : ''}
          ${os.companyPhone ? `<div class="print-field"><span class="label">Phone:</span><span class="value">${this._esc(os.companyPhone)}</span></div>` : ''}
          ${os.companyAddress ? `<div class="print-field"><span class="label">Address:</span><span class="value">${this._esc(os.companyAddress)}</span></div>` : ''}
        </div>
        <hr>

        <div class="print-section">
          <h3>Device Details</h3>
          <table class="print-table">
            <thead>
              <tr><th>#</th><th>Device</th><th>Model</th><th>Serial No</th><th>Qty</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td>${this._esc(d.deviceName || '—')}</td>
                <td>${this._esc(d.modelNumber || '—')}</td>
                <td class="text-mono">${this._esc(d.serialNumber || '—')}</td>
                <td>1</td>
              </tr>
            </tbody>
          </table>
          ${d.accessories && d.accessories.length ? `<div style="margin-top:4px;font-size:9pt"><strong>Accessories Sent:</strong> ${this._esc(d.accessories.join(', '))}</div>` : ''}
        </div>
        <hr>

        <div class="print-section">
          <h3>Repair Details</h3>
          <div class="print-field"><span class="label">Department:</span><span class="value">${this._esc(ticket.departmentName || '—')}</span></div>
          <div class="print-field"><span class="label">Complaint:</span><span class="value">${this._esc(ticket.service?.natureOfComplaint || ticket.natureOfComplaint || '—')}</span></div>
          <div class="print-field"><span class="label">Customer:</span><span class="value">${this._esc(c.contactPersonName || '—')} (${this._esc(c.phone || '')})</span></div>
          <div class="print-field"><span class="label">Service Type:</span><span class="value">${this._esc(ticket.service?.serviceBasis || ticket.serviceBasis || '—')}</span></div>
        </div>
        <hr>

        ${settings.vendorInstructions ? `
        <div class="print-section">
          <h3>Instructions to Vendor</h3>
          <div style="font-size:8pt;line-height:1.3;white-space:pre-line">${this._esc(settings.vendorInstructions)}</div>
        </div>
        <hr>` : ''}

        <div class="print-signature">
          <div class="sig-block">
            <div class="sig-line"></div>
            <div>Sent by (PMTS)</div>
            <div style="margin-top:2px">Date: _______________</div>
          </div>
          <div class="sig-block">
            <div class="sig-line"></div>
            <div>Received by (Vendor)</div>
            <div style="margin-top:2px">Date: _______________</div>
          </div>
        </div>

        ${this._footer(now)}
      </div>
    `;
  },

  // ========== Helpers ==========

  _header(settings) {
    return `
      <div class="print-header">
        <div class="company-info">
          <div class="company-name">${this._esc(settings.companyName || 'PMTS Service Center')}</div>
          <div>${this._esc(settings.address || '')}</div>
          <div>Ph: ${this._esc(settings.phone || '')} | ${this._esc(settings.email || '')}</div>
        </div>
      </div>
    `;
  },

  _footer(now) {
    return `
      <div class="print-footer">
        This is a computer-generated document.<br>
        Printed on: ${now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
      </div>
    `;
  },

  _formatPrintDate(ts) {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  _esc(str) {
    return PMTS.utils.escapeHtml(str || '');
  },

  _openPrintWindow(bodyHTML, settings) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      PMTS.toast.error('Pop-up blocked. Please allow pop-ups for this site.');
      return;
    }
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>PMTS Print</title>
<style>
  @page { size: A5 portrait; margin: 8mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; color: #000; line-height: 1.4; }
  .print-page { page-break-after: always; padding: 4mm; position: relative; }
  .print-page:last-child { page-break-after: auto; }
  .page-break { page-break-before: always; }
  .copy-label { position: absolute; top: 2mm; right: 4mm; font-size: 8pt; font-weight: 700; color: #888; text-transform: uppercase; letter-spacing: 1px; }
  .print-header { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 8px; }
  .print-header .company-info { font-size: 9pt; line-height: 1.3; }
  .print-header .company-name { font-size: 13pt; font-weight: 700; }
  .print-title { text-align: center; font-size: 12pt; font-weight: 700; margin: 8px 0; text-transform: uppercase; letter-spacing: 1px; }
  .print-meta { margin-bottom: 4px; }
  .print-section { margin-bottom: 6px; }
  .print-section h3 { font-size: 9pt; font-weight: 700; text-transform: uppercase; color: #555; margin-bottom: 3px; border-bottom: 1px solid #ccc; padding-bottom: 2px; }
  .print-field { display: flex; gap: 8px; font-size: 10pt; margin-bottom: 2px; }
  .print-field .label { font-weight: 600; min-width: 100px; color: #333; }
  .print-field .value { flex: 1; }
  .text-mono { font-family: 'Consolas', 'Courier New', monospace; }
  .print-table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 4px; }
  .print-table th, .print-table td { border: 1px solid #999; padding: 3px 6px; text-align: left; }
  .print-table th { background: #eee; font-weight: 600; }
  .print-signature { display: flex; justify-content: space-between; margin-top: 20px; font-size: 9pt; }
  .print-signature .sig-block { text-align: center; width: 45%; }
  .print-signature .sig-line { border-bottom: 1px solid #333; height: 30px; margin-bottom: 4px; }
  .print-footer { margin-top: 8px; font-size: 8pt; color: #666; text-align: center; border-top: 1px solid #ccc; padding-top: 4px; }
  hr { border: none; border-top: 1px solid #ddd; margin: 6px 0; }
  @media screen {
    body { max-width: 148.5mm; margin: 10px auto; background: #f5f5f5; }
    .print-page { background: white; padding: 8mm; margin-bottom: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.15); }
    .no-print-btn { position: fixed; top: 10px; right: 10px; padding: 8px 16px; background: #0052CC; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12pt; z-index: 100; }
    .no-print-btn:hover { background: #0747A6; }
  }
  @media print { .no-print-btn { display: none; } }
</style>
</head>
<body>
  <button class="no-print-btn" onclick="window.print()">🖨️ Print</button>
  ${bodyHTML}
</body>
</html>`;
    printWindow.document.write(html);
    printWindow.document.close();
  }
};
