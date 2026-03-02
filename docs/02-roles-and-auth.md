# PMTS — User Roles, Permissions & Firebase Auth

---

## 1. User Roles

| Role | Count | Description |
|---|---|---|
| `admin` | 1–2 | Full system access. Creates users, manages master data, views all reports, configures SLA rules. |
| `reception` | Up to 4 | Creates/edits tickets, prints receipts/delivery notes, updates statuses, adds notes. Cannot manage users or master data. |
| `engineer` | Future (Phase-2) | Views assigned queue, updates status/notes on assigned tickets only. Read-only on others. |

---

## 2. Permission Matrix

| Action | Admin | Reception | Engineer (Ph2) |
|---|---|---|---|
| **Tickets** | | | |
| Create ticket | ✅ | ✅ | ❌ |
| View all tickets | ✅ | ✅ | ❌ |
| View assigned tickets only | — | — | ✅ |
| Edit ticket fields | ✅ | ✅ (own dept or all) | ✅ (assigned only) |
| Change status | ✅ | ✅ | ✅ (limited transitions) |
| Delete (soft) | ✅ | ❌ | ❌ |
| Restore deleted | ✅ | ❌ | ❌ |
| Permanently delete | ❌ (nobody) | ❌ | ❌ |
| **Notes** | | | |
| Add internal note | ✅ | ✅ | ✅ |
| Add customer-visible note | ✅ | ✅ | ❌ |
| **Printing** | | | |
| Print Goods Receipt | ✅ | ✅ | ❌ |
| Print Goods Delivery Note | ✅ | ✅ | ❌ |
| **Reports** | | | |
| View dashboards | ✅ | ✅ (limited) | ❌ |
| Export Excel | ✅ | ✅ | ❌ |
| View audit log | ✅ | ❌ | ❌ |
| **Master Data** | | | |
| Manage departments | ✅ | ❌ | ❌ |
| Manage SLA rules | ✅ | ❌ | ❌ |
| Manage device categories | ✅ | ❌ | ❌ |
| Manage outsourcing companies | ✅ | ❌ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| Manage WhatsApp templates | ✅ | ❌ | ❌ |
| **User Management** | | | |
| Create user account | ✅ | ❌ | ❌ |
| Disable user account | ✅ | ❌ | ❌ |
| Reset password | ✅ | ❌ | ❌ |

---

## 3. Firebase Auth Approach

### 3.1 Authentication Method
**Email/Password** via Firebase Authentication.

- No Google sign-in, no social login, no self-signup.
- Admin creates accounts via an Admin Panel screen → calls a Cloud Function `createUser` that uses Firebase Admin SDK.
- Each user gets: `email`, `displayName`, `customClaims: { role: "admin" | "reception" }`.

### 3.2 Custom Claims (Role Storage)

```javascript
// Cloud Function: setUserRole
const admin = require('firebase-admin');
await admin.auth().setCustomUserClaims(uid, {
  role: 'admin',       // or 'reception'
  departmentId: null,   // optional: scope to department
  branchId: null        // Phase-2: multi-branch
});
```

### 3.3 Token Refresh
After Admin sets claims, the user must refresh their ID token. The client calls:
```javascript
await firebase.auth().currentUser.getIdToken(true);
```

### 3.4 Firestore Security Rules (Role-Based)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper: get user role from auth token
    function userRole() {
      return request.auth.token.role;
    }
    function isAdmin() {
      return userRole() == 'admin';
    }
    function isReception() {
      return userRole() == 'reception';
    }
    function isAuthenticated() {
      return request.auth != null;
    }

    // Tickets
    match /tickets/{ticketId} {
      allow read: if isAuthenticated();
      allow create: if isAdmin() || isReception();
      allow update: if isAdmin() || isReception();
      allow delete: if false; // No hard delete ever

      // Sub-collections: notes, auditLog
      match /notes/{noteId} {
        allow read: if isAuthenticated();
        allow create: if isAuthenticated();
        allow update, delete: if false;
      }
      match /auditLog/{logId} {
        allow read: if isAdmin();
        allow create: if isAuthenticated();
        allow update, delete: if false;
      }
    }

    // Master Data (departments, categories, SLA, etc.)
    match /master/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }
    match /departments/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }
    match /deviceCategories/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }
    match /outsourcingCompanies/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }
    match /slaRules/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }
    match /customers/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin() || isReception();
    }
    match /users/{userId} {
      allow read: if isAuthenticated();
      allow write: if isAdmin();
    }

    // Counters (ticket numbering)
    match /counters/{counterId} {
      allow read: if isAuthenticated();
      allow write: if isAuthenticated(); // Cloud Functions handle atomic increment
    }
  }
}
```

### 3.5 User Document in Firestore

Kept in `/users/{uid}` for profile info (Auth custom claims hold the role, Firestore holds display data):

```json
{
  "uid": "abc123",
  "email": "reception1@pmts.local",
  "displayName": "Priya S.",
  "role": "reception",
  "departmentId": null,
  "phone": "+91XXXXXXXXXX",
  "isActive": true,
  "createdAt": "2026-03-01T10:00:00Z",
  "createdBy": "admin-uid",
  "lastLogin": "2026-03-01T14:30:00Z"
}
```

### 3.6 Login Flow

```
1. User opens app → login screen (email + password)
2. firebase.auth().signInWithEmailAndPassword(email, password)
3. On success → getIdTokenResult() → read token.claims.role
4. Route to appropriate dashboard:
   - admin → Admin Dashboard
   - reception → Reception Dashboard
5. On auth state change (logout/session expire) → redirect to login
```

### 3.7 Session Management

- Firebase Auth tokens auto-refresh (1-hour expiry, silent refresh).
- No "remember me" — session persists in `LOCAL` persistence (survives tab close).
- Admin can disable a user account via Admin SDK; next token refresh fails → forced logout.
- Maximum idle timeout: **30 minutes** (client-side timer → `signOut()`).

### 3.8 Password Policy

- Minimum 8 characters (Firebase default).
- Admin sets initial password and shares securely.
- Password reset: Admin triggers reset email via Admin panel, or user uses "Forgot password" link on login screen.
