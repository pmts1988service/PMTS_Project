/**
 * One-time utility: set custom claims (role) for a Firebase Auth user.
 *
 * Usage (from the functions/ directory):
 *   node setAdminClaim.js <uid> [role]
 *
 * Examples:
 *   node setAdminClaim.js abc123xyz           <- sets role='admin'
 *   node setAdminClaim.js abc123xyz reception <- sets role='reception'
 *
 * Requirements:
 *   1. firebase-admin is installed (npm install already done)
 *   2. Either:
 *      a) Set GOOGLE_APPLICATION_CREDENTIALS env var to service account JSON path, OR
 *      b) Be logged in via Firebase CLI / gcloud (Application Default Credentials)
 *
 * To get service account JSON:
 *   Firebase Console → Project Settings → Service Accounts → Generate new private key
 * Then run:
 *   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\serviceAccountKey.json"
 *   node setAdminClaim.js <uid>
 */

const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const PROJECT_ID = 'pmts-cc9a5';

// --- Init ---
let app;
const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (getApps().length === 0) {
  if (credPath) {
    app = initializeApp({ credential: cert(require(credPath)), projectId: PROJECT_ID });
  } else {
    // Use Application Default Credentials (works if logged in via gcloud/Firebase CLI)
    app = initializeApp({ projectId: PROJECT_ID });
  }
}

// --- Main ---
const [,, uid, roleArg] = process.argv;

if (!uid) {
  console.error('\nUsage: node setAdminClaim.js <uid> [role]\n');
  console.error('  role options: admin | reception | technician | department-head | viewer');
  console.error('  Default role: admin\n');
  process.exit(1);
}

const role = roleArg || 'admin';
const validRoles = ['admin', 'reception', 'technician', 'department-head', 'viewer'];
if (!validRoles.includes(role)) {
  console.error(`Invalid role "${role}". Valid roles: ${validRoles.join(', ')}`);
  process.exit(1);
}

async function run() {
  const auth = getAuth();
  const db = getFirestore();

  // 1. Get user from Auth
  let userRecord;
  try {
    userRecord = await auth.getUser(uid);
  } catch (err) {
    console.error(`\nUser not found: ${uid}`);
    console.error('Make sure the UID is correct. Find it in Firebase Console → Authentication → Users.\n');
    process.exit(1);
  }

  console.log(`\nFound user: ${userRecord.displayName || userRecord.email} (${uid})`);

  // 2. Set custom claim
  await auth.setCustomUserClaims(uid, { role });
  console.log(`✓ Custom claim set: { role: '${role}' }`);

  // 3. Update Firestore user profile
  const userRef = db.collection('users').doc(uid);
  const userDoc = await userRef.get();

  if (userDoc.exists) {
    await userRef.update({ role, updatedAt: FieldValue.serverTimestamp() });
    console.log(`✓ Firestore user profile updated`);
  } else {
    await userRef.set({
      email: userRecord.email,
      displayName: userRecord.displayName || userRecord.email,
      role,
      disabled: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    console.log(`✓ Firestore user profile created`);
  }

  console.log(`\nDone! User "${userRecord.email}" now has role: ${role}`);
  console.log('They must sign out and sign back in for the new role to take effect.\n');
  process.exit(0);
}

run().catch(err => {
  console.error('\nError:', err.message);
  if (err.message.includes('credential') || err.message.includes('CREDENTIALS')) {
    console.error('\nCredentials not found. Options:');
    console.error('  1. Download service account key from Firebase Console → Project Settings → Service Accounts');
    console.error('  2. Set env var: $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\\path\\to\\key.json"');
    console.error('  3. Or run: firebase login then try again\n');
  }
  process.exit(1);
});
