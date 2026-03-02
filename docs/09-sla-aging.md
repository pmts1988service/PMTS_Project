# PMTS — SLA Rules, Aging & Escalation

---

## 1. SLA Master Data

SLA rules are defined as **Department × Priority** combinations, stored in the `slaRules` collection.

### 1.1 Default SLA Matrix (Hours to Resolution)

| Priority \ Department | Computers | T-Com | P-Con | Home Auto | Corporate |
|---|---|---|---|---|---|
| **Critical** | 8h | 8h | 8h | 12h | 4h |
| **High** | 24h | 24h | 24h | 36h | 12h |
| **Medium** | 48h | 48h | 48h | 72h | 24h |
| **Low** | 72h | 72h | 72h | 96h | 48h |

*These are configurable by Admin via the SLA Master Data screen.*

### 1.2 SLA Calculation

```
SLA Due = Ticket Created Time + SLA Hours - Total Pause Time
```

**Business Hours vs Calendar Hours:**
- MVP: **Calendar hours** (24×7). Simpler, suits a service center that gets WhatsApp messages round-the-clock.
- Phase-2 option: Business hours (Mon-Sat 9AM-6PM) if needed.

---

## 2. SLA Pausing

SLA clock **pauses** when the ticket is in a waiting state (customer/vendor dependency, not PMTS delay):

| Pausing Status | Reason |
|---|---|
| `waiting-for-part` | Waiting for spare part delivery |
| `sent-to-outsourcing` | Device at outsourcing company |

**How pausing works:**
1. When ticket enters a pausing status: record `sla.pausedAt = now()`
2. When ticket exits pausing status: `sla.totalPauseMinutes += (now - pausedAt)`, set `pausedAt = null`
3. SLA remaining = `sla.dueDatetime - now() + totalPauseMinutes`

---

## 3. Aging Color Bands

Color-coded SLA indicator shown on ticket list and ticket detail.

| Band | SLA % Consumed | Color | Hex | Badge |
|---|---|---|---|---|
| **Green** | 0–74% | Green | `#36B37E` | 🟢 |
| **Yellow** | 75–89% | Amber | `#FFAB00` | 🟡 |
| **Orange** | 90–99% | Orange | `#FF5630` | 🟠 |
| **Red** | 100%+ (breached) | Red | `#DE350B` | 🔴 |

### Calculation Logic

```javascript
function getSlaStatus(ticket) {
  const now = Date.now();
  const created = ticket.createdAt.toMillis();
  const due = ticket.sla.dueDatetime.toMillis();
  const pauseMs = (ticket.sla.totalPauseMinutes || 0) * 60 * 1000;

  // Effective elapsed = actual elapsed - pause time
  const effectiveElapsed = (now - created) - pauseMs;
  const totalSla = due - created;

  const percentConsumed = (effectiveElapsed / totalSla) * 100;

  if (percentConsumed >= 100) return { band: 'red',    color: '#DE350B', label: 'Breached',      percent: percentConsumed };
  if (percentConsumed >= 90)  return { band: 'orange', color: '#FF5630', label: 'Critical',      percent: percentConsumed };
  if (percentConsumed >= 75)  return { band: 'yellow', color: '#FFAB00', label: 'Warning',       percent: percentConsumed };
  return                             { band: 'green',  color: '#36B37E', label: 'Within SLA',    percent: percentConsumed };
}
```

---

## 4. Escalation Rules

Escalation actions are triggered when SLA thresholds are crossed.

### 4.1 Escalation Matrix

| Threshold | Action | Recipient |
|---|---|---|
| **75% consumed** | In-app notification | Assigned engineer + Department Head |
| **90% consumed** | In-app notification (urgent) | Department Head |
| **100% breached** | In-app notification (critical) + Dashboard highlight | Admin + Department Head |
| **200% breached** (double SLA) | Phase-2: Email alert | Admin |

### 4.2 Implementation

**Cloud Function (Scheduled):** Runs every **15 minutes** via Cloud Scheduler.

```javascript
// Cloud Function: checkSlaBreaches (scheduled every 15 min)
exports.checkSlaBreaches = functions.pubsub
  .schedule('every 15 minutes')
  .onRun(async () => {
    const now = admin.firestore.Timestamp.now();

    // Find tickets approaching or past SLA
    const tickets = await db.collection('tickets')
      .where('isDeleted', '==', false)
      .where('status', 'not-in', terminalStatuses) // Not closed
      .get();

    for (const doc of tickets.docs) {
      const ticket = doc.data();
      const slaStatus = getSlaStatus(ticket);

      // Update breach flag
      if (slaStatus.percent >= 100 && !ticket.sla.isBreached) {
        await doc.ref.update({
          'sla.isBreached': true,
          updatedAt: now,
        });
      }

      // Send notifications at thresholds
      // (Check if notification already sent for this threshold to avoid repeats)
      await checkAndSendEscalation(doc.id, ticket, slaStatus);
    }
  });
```

### 4.3 Escalation Notification Record

To avoid sending the same escalation notification repeatedly:

```json
// Stored on ticket: sla.escalationsSent
{
  "sla": {
    "escalationsSent": {
      "75": true,   // Already notified at 75%
      "90": false,  // Not yet reached
      "100": false
    }
  }
}
```

---

## 5. SLA Display in UI

### 5.1 Ticket List (Column)

Shows a colored dot + remaining time:
- 🟢 `22h left`
- 🟡 `6h left`
- 🟠 `1h left`
- 🔴 `Breached 3h ago`

### 5.2 Ticket Detail (Right Panel)

```
── SLA DETAILS ──
Rule:    High / Computers (24h)
Started: 01 Mar, 10:15 AM
Due:     02 Mar, 10:15 AM
Elapsed: 12h 30m
Paused:  0h
Status:  🟡 Warning (52% consumed)
```

### 5.3 Dashboard Summary Card

```
┌──────────────┐
│ SLA BREACHED │
│     🔴 3     │
│  Click: view │
└──────────────┘
```

Clicking filters ticket list to only show breached tickets.

---

## 6. SLA for Walk-in vs Non-Walk-in

| Aspect | Walk-in | Non-Walk-in |
|---|---|---|
| SLA starts | When ticket is created (device received) | When ticket is created |
| SLA target | Resolution: device ready for delivery | Resolution: issue resolved |
| Pause triggers | Sent to outsourcing | Waiting for part, Sent to outsourcing |
| Terminal status | Repaired and Delivered / Delivered Without Repair | Completed |

---

## 7. Admin Configuration Screen

SLA rules are managed via the Admin → SLA Master Data screen:

```
┌────────────────────────────────────────────────────────────┐
│ SLA RULES                                    [+ Add Rule] │
│────────────────────────────────────────────────────────────│
│ Department │ Priority │ Resolution (h) │ Response (h) │ ⚡│
│────────────┼──────────┼────────────────┼──────────────┼───│
│ Computers  │ Critical │ 8              │ 1            │ ✏ │
│ Computers  │ High     │ 24             │ 4            │ ✏ │
│ Computers  │ Medium   │ 48             │ 8            │ ✏ │
│ Computers  │ Low      │ 72             │ 12           │ ✏ │
│ T-Com      │ Critical │ 8              │ 1            │ ✏ │
│ ...                                                       │
└────────────────────────────────────────────────────────────┘
```

**Response Time (hours):** First response to customer. Phase-2 metric — tracked but not enforced in MVP.
