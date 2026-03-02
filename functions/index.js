/**
 * PMTS Cloud Functions
 *
 * 1. createUser       — Admin-only callable to create Firebase Auth users
 * 2. checkSlaBreaches — Scheduled every 15 min to flag SLA breaches
 * 3. onTicketWrite    — Firestore trigger for real-time side-effects
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

// ============================================================
// 1. Create User (callable — admin only)
// ============================================================
exports.createUser = onCall({ region: "asia-south1" }, async (request) => {
  // Only admins can create users
  if (!request.auth || request.auth.token.role !== "admin") {
    throw new HttpsError("permission-denied", "Only admins can create users.");
  }

  const { email, password, displayName, role, departmentId, departmentName, phone } = request.data;
  if (!email || !password || !displayName || !role) {
    throw new HttpsError("invalid-argument", "email, password, displayName, and role are required.");
  }

  const auth = getAuth();
  const db = getFirestore();

  try {
    // Create Firebase Auth user
    const userRecord = await auth.createUser({
      email,
      password,
      displayName,
      disabled: false,
    });

    // Set custom claims (role)
    await auth.setCustomUserClaims(userRecord.uid, { role });

    // Create Firestore user profile
    await db.collection("users").doc(userRecord.uid).set({
      email,
      displayName,
      role,
      departmentId: departmentId || "",
      departmentName: departmentName || "",
      phone: phone || "",
      disabled: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: request.auth.uid,
    });

    return { uid: userRecord.uid, message: "User created successfully" };
  } catch (error) {
    console.error("createUser error:", error);
    throw new HttpsError("internal", error.message);
  }
});

// ============================================================
// 2. Check SLA Breaches (scheduled every 15 minutes)
// ============================================================
exports.checkSlaBreaches = onSchedule(
  { schedule: "every 15 minutes", region: "asia-south1", timeoutSeconds: 120 },
  async () => {
    const db = getFirestore();
    const now = new Date();

    // Get all non-terminal tickets that have SLA due date
    const nonTerminal = [
      "received",
      "in-progress",
      "sent-to-outsourcing",
      "received-from-outsourcing",
      "brought-to-sc",
    ];

    try {
      // Query tickets with SLA due datetime in the past that aren't already breached
      const snapshot = await db
        .collection("tickets")
        .where("isDeleted", "==", false)
        .where("status", "in", nonTerminal)
        .where("sla.breached", "==", false)
        .where("sla.dueDatetime", "<=", now)
        .get();

      if (snapshot.empty) {
        console.log("No new SLA breaches found.");
        return;
      }

      const batch = db.batch();
      let count = 0;

      snapshot.docs.forEach((doc) => {
        batch.update(doc.ref, {
          "sla.breached": true,
          "sla.breachedAt": FieldValue.serverTimestamp(),
        });

        // Add audit log
        const auditRef = doc.ref.collection("auditLog").doc();
        batch.set(auditRef, {
          action: "sla_breached",
          timestamp: FieldValue.serverTimestamp(),
          description: "SLA automatically marked as breached by system",
          userName: "System",
          userId: "system",
          ticketNumber: doc.data().ticketNumber || doc.id,
        });

        count++;
      });

      await batch.commit();
      console.log(`Marked ${count} tickets as SLA breached.`);
    } catch (error) {
      console.error("checkSlaBreaches error:", error);
    }
  }
);

// ============================================================
// 3. On Ticket Write — side-effects on ticket status changes
// ============================================================
exports.onTicketWrite = onDocumentWritten(
  { document: "tickets/{ticketId}", region: "asia-south1" },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    // Skip deletes
    if (!after) return;

    // Skip if no status change
    if (before && before.status === after.status) return;

    const newStatus = after.status;
    const db = getFirestore();

    // Update status counts in a summary doc (useful for dashboard)
    try {
      const summaryRef = db.doc("stats/ticketSummary");
      const update = {};

      if (before) {
        update[`statusCounts.${before.status}`] = FieldValue.increment(-1);
      }
      update[`statusCounts.${newStatus}`] = FieldValue.increment(1);
      update["lastUpdated"] = FieldValue.serverTimestamp();

      await summaryRef.set(update, { merge: true });
    } catch (error) {
      console.error("onTicketWrite stats error:", error);
    }
  }
);
