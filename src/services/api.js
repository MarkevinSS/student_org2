/**
 * Centralized API Client for StudEval Backend
 * Communicates with Express + Prisma backend (server/src/app.js; on Vercel via api/index.js)
 *
 * Every request automatically sends the login token, and the BACKEND decides
 * what data this user may see (server/src/access.js). The website never
 * receives other organizations' data for a president.
 */

const API_BASE = '/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('auth_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers
  };

  const BACKEND_DOWN =
    'Cannot reach the backend server. Check the terminal running "npm run dev": ' +
    'the [SERVER] part must say "StudEval Backend running" and must NOT say "exited". See the error printed there.';

  try {
    let response;
    try {
      response = await fetch(`${API_BASE}${endpoint}`, config);
    } catch {
      throw new Error(BACKEND_DOWN); // network error: nothing answered
    }
    const data = await response.json().catch(() => ({}));

    // The server ended this login (account reassigned by OSA / login expired) → back to the login page
    const sessionEnded =
      Boolean(token) && !endpoint.startsWith('/auth/login') &&
      (response.status === 401 || (response.status === 403 && data.error === 'Invalid or expired token'));
    if (sessionEnded) {
      const message = data.error || 'Your session has ended. Please log in again.';
      localStorage.removeItem('auth_token');
      sessionStorage.removeItem('program_confirmed');
      sessionStorage.setItem('session_notice', message);
      window.location.reload();
      throw new Error(message);
    }

    // 502/503/504 come from the Vite proxy when the backend is not running or crashed
    if ([502, 503, 504].includes(response.status)) {
      throw new Error(BACKEND_DOWN);
    }

    // 404 with no JSON message = the program answering on the backend port is NOT this project's
    // backend (usually an OLD "npm run dev" still running, or another app using the same port)
    if (response.status === 404 && !data.error) {
      throw new Error(
        'The backend answering on this port does not know this request (404). Close ALL old terminals / node processes, ' +
        'then run "npm run dev" again. If it still happens, set PORT=5050 in the .env file.'
      );
    }

    if (!response.ok) {
      throw new Error(data.error || data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`API Error on [${options.method || 'GET'} ${endpoint}]:`, error);
    throw error;
  }
}

export const api = {
  // Authentication
  auth: {
    login: (username, password) =>
      request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      }),
    me: () => request('/auth/me'),
    // Student sign-up: { name, username, email, password, studentId, program, yearLevel }
    register: (data) =>
      request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    // Student answers "What is your program?" right after login
    saveProgram: (program) =>
      request('/auth/me/program', {
        method: 'PUT',
        body: JSON.stringify({ program })
      }),
    getAccounts: () => request('/auth/accounts') // OSA admin only
  },

  // Organizations
  organizations: {
    getAll: () => request('/organizations'),
    getById: (id) => request(`/organizations/${id}`),
    create: (data) =>
      request('/organizations', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id, data) =>
      request(`/organizations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      }),
    delete: (id) =>
      request(`/organizations/${id}`, {
        method: 'DELETE'
      })
  },

  // Events
  events: {
    getAll: (organizationId) => {
      const q = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
      return request(`/events${q}`);
    },
    getById: (id) => request(`/events/${id}`),
    create: (data) =>
      request('/events', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id, data) =>
      request(`/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      }),
    toggle: (id) =>
      request(`/events/${id}/toggle`, {
        method: 'PATCH'
      }),
    delete: (id) =>
      request(`/events/${id}`, {
        method: 'DELETE'
      })
  },

  // Evaluations
  evaluations: {
    getAll: (params = {}) => {
      const query = new URLSearchParams();
      if (params.organizationId) query.set('organizationId', params.organizationId);
      if (params.eventId) query.set('eventId', params.eventId);
      if (params.studentId) query.set('studentId', params.studentId);
      const qs = query.toString() ? `?${query.toString()}` : '';
      return request(`/evaluations${qs}`);
    },
    getById: (id) => request(`/evaluations/${id}`),
    verify: (code) => request(`/evaluations/verify/${encodeURIComponent(code)}`),
    submit: (data) =>
      request('/evaluations', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id, data) =>
      request(`/evaluations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      }),
    updateStatus: (id, actionPlanStatus, officerRemarks) =>
      request(`/evaluations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ actionPlanStatus, officerRemarks })
      }),
    delete: (id) =>
      request(`/evaluations/${id}`, {
        method: 'DELETE'
      })
  },

  // Action Plans
  actionPlans: {
    getAll: (params = {}) => {
      const query = new URLSearchParams();
      if (params.organizationId) query.set('organizationId', params.organizationId);
      if (params.eventId) query.set('eventId', params.eventId);
      const qs = query.toString() ? `?${query.toString()}` : '';
      return request(`/action-plans${qs}`);
    },
    create: (data) =>
      request('/action-plans', {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id, data) =>
      request(`/action-plans/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      }),
    updateStatus: (id, status) =>
      request(`/action-plans/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }),
    delete: (id) =>
      request(`/action-plans/${id}`, {
        method: 'DELETE'
      })
  },

  // OSA only: end-of-term president handover
  admin: {
    getPresidents: () => request('/admin/presidents'),
    // data: { name, username, email, password, title? }
    transferPresidency: (organizationId, data) =>
      request(`/admin/organizations/${encodeURIComponent(organizationId)}/transfer-presidency`, {
        method: 'POST',
        body: JSON.stringify(data)
      })
  },

  // ECC Key Vaults & Security Audit Logs
  crypto: {
    getVaults: () => request('/crypto/vaults'),
    getVault: (orgId) => request(`/crypto/vaults/${orgId}`),
    saveVault: (orgId, vaultData) =>
      request(`/crypto/vaults/${orgId}`, {
        method: 'PUT',
        body: JSON.stringify(vaultData)
      }),
    getAuditLogs: () => request('/crypto/audit-logs'),
    addAuditLog: (logData) =>
      request('/crypto/audit-logs', {
        method: 'POST',
        body: JSON.stringify(logData)
      })
  }
};

