/**
 * PMTS Login Screen
 */
var PMTS = window.PMTS || {};
PMTS.screens = PMTS.screens || {};

PMTS.screens.login = {
  render() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-logo">
            <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="64" height="64" rx="16" fill="#0052CC"/>
              <text x="32" y="42" text-anchor="middle" fill="white" font-size="24" font-weight="bold" font-family="Inter, sans-serif">PM</text>
            </svg>
          </div>
          <h1 class="login-title">PMTS Service Center</h1>
          <p class="login-subtitle">Product Management & Ticketing System</p>

          <div id="login-error" class="login-error hidden"></div>

          <form id="login-form" class="login-form">
            <div class="form-group">
              <label class="form-label" for="login-email">Email</label>
              <input type="email" id="login-email" class="form-input" placeholder="you@pmts.local" required autocomplete="email" autofocus>
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Password</label>
              <input type="password" id="login-password" class="form-input" placeholder="Enter password" required autocomplete="current-password">
            </div>
            <button type="submit" class="btn btn-primary" id="login-btn">
              Sign In
            </button>
          </form>

          <div class="login-forgot">
            <a href="#" id="forgot-password-link">Forgot password?</a>
          </div>
        </div>
      </div>
    `;

    this._bindEvents();
  },

  _bindEvents() {
    const form = document.getElementById('login-form');
    const errorDiv = document.getElementById('login-error');
    const btn = document.getElementById('login-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorDiv.classList.add('hidden');

      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;

      if (!email || !password) {
        errorDiv.textContent = 'Please enter email and password';
        errorDiv.classList.remove('hidden');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Signing in...';

      try {
        await PMTS.auth.signIn(email, password);
        // Auth state change will trigger navigation
      } catch (err) {
        console.error('Login error:', err);
        let msg = 'Login failed. Please try again.';
        if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
          msg = 'Invalid email or password.';
        } else if (err.code === 'auth/user-disabled') {
          msg = 'Account disabled. Contact administrator.';
        } else if (err.code === 'auth/too-many-requests') {
          msg = 'Too many attempts. Try again later.';
        }
        errorDiv.textContent = msg;
        errorDiv.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    });

    document.getElementById('forgot-password-link').addEventListener('click', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      if (!email) {
        errorDiv.textContent = 'Enter your email address first, then click Forgot Password.';
        errorDiv.classList.remove('hidden');
        return;
      }
      try {
        await PMTS.auth.sendPasswordReset(email);
        PMTS.toast.success('Password reset email sent. Check your inbox.');
      } catch (err) {
        PMTS.toast.error('Could not send reset email. Check the address.');
      }
    });
  }
};
