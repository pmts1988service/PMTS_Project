# PMTS — WhatsApp Business API (Meta Cloud API) Integration Design

---

## 1. Architecture Overview

```
                     ┌─────────────────────┐
                     │    Customer's        │
                     │    WhatsApp App      │
                     └────────┬────────────┘
                              │ (messages)
                              ▼
                     ┌─────────────────────┐
                     │   Meta Cloud API     │
                     │   (graph.facebook)   │
                     └────────┬────────────┘
                              │ Webhook POST
                              ▼
                     ┌─────────────────────┐
                     │  Firebase Cloud      │
                     │  Function:           │
                     │  onWhatsAppWebhook   │
                     └────────┬────────────┘
                              │
                    ┌─────────┴──────────┐
                    ▼                    ▼
            ┌──────────────┐   ┌──────────────────┐
            │  Firestore   │   │  Meta Cloud API   │
            │  (tickets,   │   │  (send reply)     │
            │   customers) │   │                    │
            └──────────────┘   └──────────────────┘
```

---

## 2. Meta Cloud API Setup (Prerequisites)

| Step | Action |
|---|---|
| 1 | Create a Meta Business Account at [business.facebook.com](https://business.facebook.com) |
| 2 | Create a Meta App at [developers.facebook.com](https://developers.facebook.com) |
| 3 | Add **WhatsApp** product to the app |
| 4 | Register a **business phone number** (or use the test number to start) |
| 5 | Get **Phone Number ID** and **WhatsApp Business Account ID** |
| 6 | Generate a **permanent System User token** (never use the temporary token in production) |
| 7 | Submit **message templates** for approval |
| 8 | Configure **webhook** URL pointing to your Cloud Function |
| 9 | Subscribe to webhook fields: `messages`, `message_status` (optional) |

**API Version:** Use `v21.0` or latest stable.

---

## 3. Webhook Configuration

### 3.1 Webhook Verification (GET)

Meta sends a GET request to verify the webhook URL.

```javascript
// Cloud Function: whatsappWebhook (HTTP trigger)
exports.whatsappWebhook = functions.https.onRequest((req, res) => {
  if (req.method === 'GET') {
    // Webhook verification
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === process.env.WA_VERIFY_TOKEN) {
      console.log('Webhook verified');
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }

  if (req.method === 'POST') {
    // Handle incoming messages (see §3.2)
    handleIncomingMessage(req.body);
    return res.sendStatus(200); // Always respond 200 quickly
  }
});
```

### 3.2 Incoming Message Handler (POST)

```javascript
async function handleIncomingMessage(body) {
  const entry = body?.entry?.[0];
  const changes = entry?.changes?.[0];
  const value = changes?.value;

  // Ignore status updates (delivery receipts, read receipts)
  if (!value?.messages) return;

  const message = value.messages[0];
  const contact = value.contacts?.[0];

  const inbound = {
    waMessageId: message.id,                     // Unique Meta message ID
    from: message.from,                          // Phone number (E.164, no +)
    customerName: contact?.profile?.name || 'Unknown',
    timestamp: new Date(parseInt(message.timestamp) * 1000),
    type: message.type,                          // "text", "image", "document", etc.
    textBody: message.text?.body || null,
    mediaId: message.image?.id || message.document?.id || null,
    caption: message.image?.caption || null,
  };

  // Step 1: Idempotency check — have we already processed this message?
  const existing = await db.collection('whatsappMessages')
    .where('waMessageId', '==', inbound.waMessageId).limit(1).get();
  if (!existing.empty) {
    console.log('Duplicate webhook, skipping:', inbound.waMessageId);
    return;
  }

  // Step 2: Store raw message for audit
  await db.collection('whatsappMessages').add({
    ...inbound,
    processedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Step 3: Find or create customer
  const phone = '+' + inbound.from; // Add + prefix for E.164
  let customer = await findCustomerByPhone(phone);
  if (!customer) {
    customer = await createCustomer({
      phone,
      contactPersonName: inbound.customerName,
      customerType: 'individual',
      whatsappOptIn: true,
      whatsappOptInDate: new Date(),
    });
  }

  // Step 4: Check for open ticket with same phone (within 48h)
  const recentTicket = await findRecentOpenTicket(phone, 48);

  if (recentTicket) {
    // Append as note to existing ticket
    await addNoteToTicket(recentTicket.id, {
      type: 'customer-visible',
      content: `WhatsApp message: ${inbound.textBody || '[media]'}`,
      createdBy: 'system',
      createdByName: 'WhatsApp Bot',
    });

    // Send reply: "Added to existing ticket"
    await sendWhatsAppTemplate(phone, 'pmts_message_received', [
      inbound.customerName,
      recentTicket.ticketNumber,
    ]);
  } else {
    // Create new ticket
    const ticket = await createTicket({
      source: 'whatsapp',
      isWalkIn: false,
      customer: {
        customerId: customer.id,
        contactPersonName: inbound.customerName,
        phone,
        customerType: customer.customerType,
      },
      natureOfComplaint: inbound.textBody || 'WhatsApp inquiry (media attached)',
      priority: 'medium',
      status: 'received',
    });

    // If media was sent, download and attach
    if (inbound.mediaId) {
      await downloadAndAttachMedia(inbound.mediaId, ticket.id);
    }

    // Send reply: "Ticket created"
    await sendWhatsAppTemplate(phone, 'pmts_ticket_created', [
      inbound.customerName,
      ticket.ticketNumber,
    ]);
  }
}
```

---

## 4. Outbound Messages (Status Updates)

### 4.1 When to Send WhatsApp Notifications

| Trigger | Template | Audience |
|---|---|---|
| Ticket created (any source) | `pmts_ticket_created` | Customer (if phone exists + opt-in) |
| Status changed to customer-visible status | `pmts_status_update` | Customer |
| Device ready for pickup | `pmts_ready_pickup` | Customer |
| Ticket resolved/closed | `pmts_ticket_resolved` | Customer |
| SLA breach (internal escalation) | — (not WhatsApp) | Dept head via in-app notification |

### 4.2 Sending Messages via Meta Cloud API

```javascript
async function sendWhatsAppTemplate(phone, templateName, parameters) {
  // Remove + prefix for Meta API
  const to = phone.replace('+', '');

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${process.env.WA_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.WA_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: parameters.map(p => ({
                type: 'text',
                text: p,
              })),
            },
          ],
        },
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    console.error('WhatsApp send failed:', result);
    // Log failure but don't block ticket workflow
  }

  return result;
}
```

### 4.3 Firestore Trigger for Status Updates

```javascript
// Cloud Function: onTicketStatusChange
exports.onTicketStatusChange = functions.firestore
  .document('tickets/{ticketId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    if (before.status === after.status) return; // No status change

    const customerPhone = after.customer?.phone;
    if (!customerPhone) return;

    // Check if customer has WhatsApp opt-in
    const customer = await db.doc(`customers/${after.customer.customerId}`).get();
    if (!customer.data()?.whatsappOptIn) return;

    // Map status to customer-friendly message
    const statusMessages = {
      'in-progress': 'Our technician is working on your device.',
      'ready-to-deliver': 'Great news! Your device is ready for pickup.',
      'repaired-and-delivered': 'Your device has been repaired and handed over.',
      'delivered-without-repair': 'Your device is ready for collection.',
      'completed': 'Your service request has been completed.',
      'sent-to-outsourcing': 'Your device has been sent for specialized repair.',
      'received-from-outsourcing': 'Your device is back and being inspected.',
    };

    const message = statusMessages[after.status];
    if (!message) return; // Not a customer-visible status

    await sendWhatsAppTemplate(customerPhone, 'pmts_status_update', [
      after.customer.contactPersonName,
      after.ticketNumber,
      message,
    ]);
  });
```

---

## 5. Message Templates (Submit to Meta for Approval)

### 5.1 `pmts_ticket_created` (UTILITY category)
```
Hello {{1}}!

Your service request has been received.

🎫 Ticket: {{2}}

We will review your request and get back to you shortly.

Thank you,
PMTS Service Center
```

### 5.2 `pmts_status_update` (UTILITY category)
```
Hello {{1}},

Your ticket {{2}} has an update:

{{3}}

For any questions, please reply to this message or call us.

PMTS Service Center
```

### 5.3 `pmts_ready_pickup` (UTILITY category)
```
Hello {{1}},

Great news! Your device is ready for pickup. 🎉

🎫 Ticket: {{2}}

Please visit our service center to collect your device. Bring this ticket number for reference.

Working hours: Mon-Sat, 9 AM - 6 PM

PMTS Service Center
```

### 5.4 `pmts_message_received` (UTILITY category)
```
Hello {{1}},

Your message has been added to your existing ticket {{2}}.

Our team will review and respond.

PMTS Service Center
```

### 5.5 `pmts_ticket_resolved` (UTILITY category)
```
Hello {{1}},

Your service request (Ticket: {{2}}) has been resolved.

{{3}}

If you have any further concerns, please don't hesitate to reach out.

Thank you for choosing PMTS Service Center!
```

---

## 6. Customer Consent / Opt-In

### 6.1 Rules (Meta Policy Compliance)

Meta requires **explicit opt-in** before sending template messages to a customer.

| Scenario | Opt-In Status |
|---|---|
| Customer messages PMTS first on WhatsApp | **Implicit opt-in** — customer initiated conversation. Valid to reply within 24h window. Template messages allowed. |
| Customer provides phone at walk-in / phone call | **Explicit opt-in required** — receptionist must ask: "May we send you service updates on WhatsApp?" and record consent. |
| Customer from email | **No WhatsApp** unless phone collected with opt-in. |

### 6.2 Opt-In Recording

- Checkbox on ticket create popup: "Customer consents to WhatsApp updates" (default: unchecked for phone/walk-in)
- Stored on `customers.whatsappOptIn` and `customers.whatsappOptInDate`
- Once opted-in, stays opted-in until customer requests opt-out
- Opt-out: customer replies "STOP" → Cloud Function sets `whatsappOptIn: false`

### 6.3 Handling Opt-Out

```javascript
// In handleIncomingMessage:
if (inbound.textBody?.trim().toUpperCase() === 'STOP') {
  await db.doc(`customers/${customer.id}`).update({
    whatsappOptIn: false,
  });
  // Send one final message (within 24h window, not template)
  await sendWhatsAppFreeform(phone,
    "You have been unsubscribed from PMTS updates. Reply START to resubscribe."
  );
  return;
}
```

---

## 7. Duplicate / Spam Prevention

### 7.1 Idempotency
- Every incoming webhook has a unique `message.id` from Meta.
- Store in `whatsappMessages` collection.
- Before processing, check if `waMessageId` already exists → skip if duplicate.
- Meta may send the same webhook multiple times (retry on slow response).

### 7.2 Rate Limiting
- If the same phone sends > 5 messages in 5 minutes without a ticket being created, flag as potential spam.
- Cloud Function maintains a simple counter in Firestore:
  ```
  whatsappRateLimit/{phone}: { count: 6, windowStart: timestamp }
  ```
- If rate exceeded: do NOT create ticket, send reply: "We've received your messages. Our team will respond shortly."

### 7.3 Deduplication Window
- If an **open ticket** exists for the same phone in the last 48 hours, do NOT create a new ticket — append as a note instead.
- This prevents: customer sends multiple messages → multiple tickets.

### 7.4 Bot Commands
- `STOP` → Opt-out
- `START` → Opt-in
- `STATUS` → Reply with latest open ticket status (if any)
- Anything else → Normal message processing

---

## 8. Media Handling

When customer sends images, documents, or voice messages:

```javascript
async function downloadAndAttachMedia(mediaId, ticketId) {
  // Step 1: Get media URL from Meta
  const urlResponse = await fetch(
    `https://graph.facebook.com/v21.0/${mediaId}`,
    { headers: { 'Authorization': `Bearer ${process.env.WA_API_TOKEN}` } }
  );
  const { url } = await urlResponse.json();

  // Step 2: Download binary
  const mediaResponse = await fetch(url, {
    headers: { 'Authorization': `Bearer ${process.env.WA_API_TOKEN}` },
  });
  const buffer = await mediaResponse.buffer();

  // Step 3: Upload to Firebase Storage
  const bucket = admin.storage().bucket();
  const filePath = `tickets/${ticketId}/whatsapp/${mediaId}.jpg`;
  const file = bucket.file(filePath);
  await file.save(buffer, { contentType: mediaResponse.headers.get('content-type') });

  // Step 4: Add as attachment to ticket
  await db.collection(`tickets/${ticketId}/notes`).add({
    type: 'customer-visible',
    content: 'Image sent via WhatsApp',
    attachments: [{ name: `${mediaId}.jpg`, url: filePath }],
    createdBy: 'system',
    createdByName: 'WhatsApp Bot',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}
```

---

## 9. 24-Hour Messaging Window

Meta Cloud API enforces a **24-hour customer service window**:

| Scenario | Allowed | Notes |
|---|---|---|
| Customer sent message < 24h ago | Free-form text replies + templates | Can send anything |
| Customer sent message > 24h ago | **Only pre-approved templates** | Must use template with parameters |
| Customer never messaged | **Only pre-approved templates** (with opt-in) | Must have explicit opt-in |

**PMTS Strategy:** Always use **template messages** for outbound notifications. This ensures delivery regardless of the 24h window. Free-form replies are only used for real-time conversation within the window.

---

## 10. Cloud Function Environment Variables

```
WA_VERIFY_TOKEN=<random-secret-for-webhook-verification>
WA_API_TOKEN=<system-user-permanent-token>
WA_PHONE_NUMBER_ID=<from-meta-business-manager>
WA_BUSINESS_ACCOUNT_ID=<from-meta-business-manager>
```

Store via: `firebase functions:config:set whatsapp.verify_token="xxx" whatsapp.api_token="xxx" ...`

Or use Firebase Secret Manager (recommended for tokens):
```bash
firebase functions:secrets:set WA_API_TOKEN
```

---

## 11. Error Handling & Monitoring

| Error | Handling |
|---|---|
| Meta webhook timeout | Always return 200 within 5 seconds; process async |
| Failed to send template | Log error; do NOT block ticket workflow; retry once after 30s |
| Invalid phone number | Log; skip WhatsApp notification; ticket creation continues |
| Rate limit from Meta (429) | Exponential backoff; queue messages |
| Template not approved | Log critical alert; fall back to no notification |

**Monitoring:** Cloud Function logs → Firebase Console or GCP Cloud Logging. Set up alerts for:
- Webhook processing errors > 5% rate
- Template send failures
- Rate limit hits
