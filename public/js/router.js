/**
 * PMTS Router
 * Simple hash-based SPA router
 */
var PMTS = window.PMTS || {};

PMTS.router = {
  routes: {},
  currentRoute: null,
  _beforeHooks: [],

  /**
   * Register a route
   */
  on(path, handler) {
    this.routes[path] = handler;
  },

  /**
   * Navigate to a route
   */
  navigate(path) {
    window.location.hash = '#' + path;
  },

  /**
   * Get current hash path
   */
  getPath() {
    return window.location.hash.slice(1) || '/';
  },

  /**
   * Get route params (e.g., /ticket/:id)
   */
  getParams(pattern, path) {
    const patternParts = pattern.split('/');
    const pathParts = path.split('/');
    const params = {};

    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        params[patternParts[i].slice(1)] = pathParts[i];
      }
    }
    return params;
  },

  /**
   * Match a path against registered routes
   */
  match(path) {
    // Exact match first
    if (this.routes[path]) return { handler: this.routes[path], params: {} };

    // Pattern match (:id style params)
    for (const pattern of Object.keys(this.routes)) {
      const patternParts = pattern.split('/');
      const pathParts = path.split('/');

      if (patternParts.length !== pathParts.length) continue;

      let isMatch = true;
      for (let i = 0; i < patternParts.length; i++) {
        if (patternParts[i].startsWith(':')) continue;
        if (patternParts[i] !== pathParts[i]) { isMatch = false; break; }
      }

      if (isMatch) {
        return { handler: this.routes[pattern], params: this.getParams(pattern, path) };
      }
    }

    return null;
  },

  /**
   * Handle route change
   */
  async handleRoute() {
    const path = this.getPath();

    // Auth guard: if not logged in, redirect to login
    if (!PMTS.auth.currentUser && path !== '/login') {
      this.navigate('/login');
      return;
    }

    // If logged in and trying to access login, redirect to dashboard
    if (PMTS.auth.currentUser && path === '/login') {
      this.navigate('/dashboard');
      return;
    }

    // Cleanup previous listeners
    PMTS.db.unsubscribeAll();

    const routeMatch = this.match(path);
    if (routeMatch) {
      this.currentRoute = path;
      await routeMatch.handler(routeMatch.params);
    } else {
      // 404 — redirect to dashboard
      this.navigate('/dashboard');
    }
  },

  /**
   * Initialize router
   */
  init() {
    window.addEventListener('hashchange', () => this.handleRoute());

    // Don't call handleRoute here — let app.js call it after auth init
  },

  /**
   * Start routing (called after auth is ready)
   */
  start() {
    this.handleRoute();
  }
};
