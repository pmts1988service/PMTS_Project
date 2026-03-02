/**
 * List all users in Firebase Auth
 * Usage: node listUsers.js
 *
 * Requires: GOOGLE_APPLICATION_CREDENTIALS env var set
 */

const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const PROJECT_ID = 'pmts-cc9a5';

let app;
const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (getApps().length === 0) {
  if (credPath) {
    app = initializeApp({ credential: cert(require(credPath)), projectId: PROJECT_ID });
  } else {
    app = initializeApp({ projectId: PROJECT_ID });
  }
}

async function listUsers() {
  const auth = getAuth();
  let allUsers = [];
  let pageToken;

  console.log('\nFetching all users...\n');

  try {
    do {
      const result = await auth.listUsers(100, pageToken);
      allUsers = allUsers.concat(result.users);
      pageToken = result.pageToken;
    } while (pageToken);

    if (allUsers.length === 0) {
      console.log('❌ No users found in this Firebase project!');
      console.log('\nYou may not have auth credentials set up. Do one of:');
      console.log('  1. Download service account key: Firebase Console → Project Settings → Service Accounts → Generate private key');
      console.log('     Then: $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\\path\\to\\serviceAccountKey.json"');
      console.log('  2. Or: firebase login && firebase use pmts-cc9a5\n');
      process.exit(1);
    }

    console.log(`Found ${allUsers.length} user(s):\n`);
    allUsers.forEach((user, i) => {
      console.log(`${i + 1}. Email: ${user.email}`);
      console.log(`   UID:   ${user.uid}`);
      console.log(`   Name:  ${user.displayName || '(not set)'}`);
      console.log(`   Created: ${user.metadata?.creationTime || 'unknown'}`);
      console.log('');
    });

    console.log('Copy a UID from above and run:');
    console.log('  node setAdminClaim.js <UID>\n');
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    if (err.message.includes('credential') || err.code === 'app/invalid-credential') {
      console.error('\nCredentials missing or invalid. Set up:');
      console.error('  $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\\path\\to\\serviceAccountKey.json"');
      console.error('Or run: firebase login\n');
    }
    process.exit(1);
  }
}

listUsers();
