/**
 * PMTS Authentication Module
 * Handles Firebase Auth, role management, session
 */
var PMTS = window.PMTS || {};

PMTS.auth = {
  currentUser: null,
  userProfile: null,
  _authListeners: [],

  /**
   * Initialize auth listener
   */
  init() {
    return new Promise((resolve) => {
      firebase.auth().onAuthStateChanged(async (user) => {
        if (user) {
          this.currentUser = user;
          // Get claims (role)
          const tokenResult = await user.getIdTokenResult();
          this.currentUser.role = tokenResult.claims.role || 'reception';

          // Load user profile from Firestore
          try {
            const doc = await firebase.firestore().collection('users').doc(user.uid).get();
            this.userProfile = doc.exists ? doc.data() : {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email,
              role: this.currentUser.role
            };
          } catch (e) {
            console.warn('Could not load user profile:', e);
            this.userProfile = {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email,
              role: this.currentUser.role
            };
          }

          // Update last login
          try {
            await firebase.firestore().collection('users').doc(user.uid).update({
              lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
          } catch (e) { /* ignore if doc doesn't exist yet */ }

          PMTS.utils.startIdleTimer();
        } else {
          this.currentUser = null;
          this.userProfile = null;
          PMTS.utils.stopIdleTimer();
        }

        // Notify listeners
        this._authListeners.forEach(fn => fn(this.currentUser));
        resolve(this.currentUser);
      });
    });
  },

  /**
   * Sign in with email/password
   */
  async signIn(email, password) {
    const cred = await firebase.auth().signInWithEmailAndPassword(email, password);
    // Force token refresh to get latest claims
    await cred.user.getIdToken(true);
    return cred.user;
  },

  /**
   * Sign out
   */
  async signOut() {
    PMTS.utils.stopIdleTimer();
    await firebase.auth().signOut();
    PMTS.router.navigate('/login');
  },

  /**
   * Send password reset email
   */
  async sendPasswordReset(email) {
    await firebase.auth().sendPasswordResetEmail(email);
  },

  /**
   * Register auth state change listener
   */
  onAuthChange(fn) {
    this._authListeners.push(fn);
  },

  /**
   * Check if user is admin
   */
  isAdmin() {
    return this.currentUser && this.currentUser.role === 'admin';
  },

  /**
   * Check if user is reception
   */
  isReception() {
    return this.currentUser && this.currentUser.role === 'reception';
  },

  /**
   * Get display name
   */
  getDisplayName() {
    if (this.userProfile) return this.userProfile.displayName;
    if (this.currentUser) return this.currentUser.displayName || this.currentUser.email;
    return 'Unknown';
  },

  /**
   * Get initials for avatar
   */
  getInitials() {
    const name = this.getDisplayName();
    const parts = name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  }
};
