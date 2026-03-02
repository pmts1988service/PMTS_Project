/**
 * PMTS — Main Application Entry Point
 * Initialises Firebase, Auth, Router, Shell and starts the app.
 */
var PMTS = window.PMTS || {};

// ============================================================
// App Shell — top navigation and page container
// ============================================================
PMTS.shell = {
  _rendered: false,

  render() {
    const app = document.getElementById('app');
    const user = PMTS.auth.currentUser;
    if (!user) return;

    // Only re-render shell once per auth session; inner content
    // is replaced by each screen inside .app-content
    if (this._rendered && document.querySelector('.app-shell')) {
      return;
    }

    const profile = PMTS.auth.userProfile || {};
    const role = user.role || profile.role || 'viewer';
    const isAdmin = role === 'admin';
    const canCreate = ['admin', 'reception'].includes(role);
    const initials = PMTS.auth.getInitials();
    const displayName = PMTS.auth.getDisplayName();

    app.innerHTML = `
      <div class="app-shell">
        <nav class="top-nav">
          <div class="nav-brand" onclick="PMTS.router.navigate('/dashboard')" style="cursor:pointer">
            <i data-lucide="cpu" style="width:22px;height:22px"></i>
            <span>PMTS</span>
          </div>

          <div class="nav-links">
            <a href="#/dashboard" class="nav-link" data-route="/dashboard">
              <i data-lucide="layout-dashboard" style="width:16px;height:16px"></i> Dashboard
            </a>
            <a href="#/tickets" class="nav-link" data-route="/tickets">
              <i data-lucide="list" style="width:16px;height:16px"></i> Tickets
            </a>
            <a href="#/sc-devices" class="nav-link" data-route="/sc-devices">
              <i data-lucide="monitor-smartphone" style="width:16px;height:16px"></i> SC Devices
            </a>
            <a href="#/outsourcing" class="nav-link" data-route="/outsourcing">
              <i data-lucide="truck" style="width:16px;height:16px"></i> Outsourcing
            </a>

            ${isAdmin ? `
            <div class="nav-dropdown">
              <a class="nav-link" style="cursor:pointer">
                <i data-lucide="settings" style="width:16px;height:16px"></i> Admin ▾
              </a>
              <div class="nav-dropdown-menu">
                <a href="#/admin/users" class="nav-dropdown-item">Users</a>
                <a href="#/admin/master" class="nav-dropdown-item">Master Data</a>
                <a href="#/admin/settings" class="nav-dropdown-item">Settings</a>
                <a href="#/admin/audit" class="nav-dropdown-item">Audit Log</a>
              </div>
            </div>
            ` : ''}
          </div>

          <div class="nav-right" style="display:flex;align-items:center;gap:var(--space-sm)">
            ${canCreate ? `
            <button class="btn btn-primary btn-sm" id="nav-new-ticket" style="display:flex;align-items:center;gap:4px">
              <i data-lucide="plus" style="width:14px;height:14px"></i> New Ticket
            </button>
            ` : ''}

            <div class="nav-user">
              <div class="nav-user-avatar">${initials}</div>
              <div class="nav-dropdown">
                <a class="nav-link" style="cursor:pointer;font-size:var(--text-sm)">${PMTS.utils.escapeHtml(displayName)} ▾</a>
                <div class="nav-dropdown-menu">
                  <div class="nav-dropdown-item" style="color:var(--neutral-500);font-size:11px">${PMTS.utils.escapeHtml(role.toUpperCase())}</div>
                  <a href="#" class="nav-dropdown-item" id="nav-sign-out">Sign Out</a>
                </div>
              </div>
            </div>
          </div>
        </nav>

        <main class="app-content"></main>
      </div>
    `;

    this._rendered = true;

    // Bind events
    if (window.lucide) lucide.createIcons();

    const newTicketBtn = document.getElementById('nav-new-ticket');
    if (newTicketBtn) {
      newTicketBtn.addEventListener('click', () => {
        PMTS.screens.ticketCreate.open();
      });
    }

    const signOutLink = document.getElementById('nav-sign-out');
    if (signOutLink) {
      signOutLink.addEventListener('click', (e) => {
        e.preventDefault();
        PMTS.auth.signOut();
      });
    }

    // Highlight active nav link
    this._highlightNav();
  },

  _highlightNav() {
    const path = PMTS.router.getPath();
    document.querySelectorAll('.nav-link[data-route]').forEach(link => {
      const route = link.dataset.route;
      if (path === route || path.startsWith(route + '/')) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  },

  /**
   * Force re-render on next navigation (e.g. after role change)
   */
  invalidate() {
    this._rendered = false;
  }
};

// ============================================================
// Route Registration
// ============================================================
function registerRoutes() {
  PMTS.router.on('/login', () => PMTS.screens.login.render());
  PMTS.router.on('/dashboard', () => PMTS.screens.dashboard.render());
  PMTS.router.on('/tickets', () => PMTS.screens.ticketList.render());
  PMTS.router.on('/ticket/:id', (params) => PMTS.screens.ticketDetail.render(params.id));
  PMTS.router.on('/sc-devices', () => PMTS.screens.scDevices.render());
  PMTS.router.on('/outsourcing', () => PMTS.screens.outsourcing.render());
  PMTS.router.on('/admin/users', () => PMTS.screens.adminUsers.render());
  PMTS.router.on('/admin/master', () => PMTS.screens.adminMaster.render());
  PMTS.router.on('/admin/settings', () => PMTS.screens.adminSettings.render());
  PMTS.router.on('/admin/audit', () => PMTS.screens.adminAudit.render());
}

// ============================================================
// Bootstrap
// ============================================================
async function boot() {
  try {
    // 1. Wait for Firebase sdk to be ready
    if (typeof firebase === 'undefined') {
      console.error('Firebase SDK not loaded');
      return;
    }

    // 2. Register routes
    registerRoutes();

    // 3. Init router (listen for hashchange)
    PMTS.router.init();

    // 4. Auth — wait for first auth state
    await PMTS.auth.init();

    // 5. On subsequent auth changes, invalidate shell
    PMTS.auth.onAuthChange((user) => {
      if (!user) {
        PMTS.shell.invalidate();
        PMTS.router.navigate('/login');
      }
    });

    // 6. Start routing — render first screen
    PMTS.router.start();

    console.log('PMTS Application initialized');
  } catch (err) {
    console.error('PMTS boot error:', err);
  }
}

// Start when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
