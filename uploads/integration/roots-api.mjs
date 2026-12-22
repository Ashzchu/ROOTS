/**
 * ROOTS browser API client — RECONSTRUCTED.
 *
 * The original `integration/roots-api.mjs` was not present in the uploaded
 * bundle, although `site.js` imports `createRootsClient` from it and every
 * page depends on the returned `api` object. This replacement was written
 * from the method call-sites in `site.js`, `app.js` and `workspace.js`
 * (method names and payload shapes), and matches the reconstructed
 * FastAPI backend in `backend/main.py` exactly.
 *
 * Same-origin by default: the backend serves this client and the API from
 * one origin, so no base URL is configured here. All requests send
 * credentials (the session cookie). Errors are thrown as `Error` with the
 * backend's own message, which the shell's `errorText()` displays.
 */

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    const detail = data && data.detail;
    if (typeof detail === 'string') message = detail;
    else if (Array.isArray(detail) && detail.length) {
      const first = detail[0];
      message = (first && (first.msg || first.message)) || message;
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

function query(params = {}) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== false) {
      q.set(key, String(value));
    }
  }
  const text = q.toString();
  return text ? `?${text}` : '';
}

export function createRootsClient() {
  return {
    /* Session */
    async me() {
      try {
        return await request('/api/me');
      } catch (e) {
        if (e.status === 401) return null;
        throw e;
      }
    },
    login: (data) => request('/api/auth/login', { method: 'POST', body: data }),
    signup: (data) => request('/api/auth/signup', { method: 'POST', body: data }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    health: () => request('/api/health'),

    /* Public directory + catalogue */
    places: () => request('/api/places'),
    categories: () => request('/api/categories'),
    languages: () => request('/api/languages'),
    items: (params) => request(`/api/items${query(params)}`),
    item: (id) => request(`/api/items/${encodeURIComponent(id)}`),
    graph: (id) => request(`/api/items/${encodeURIComponent(id)}/graph`),
    versions: (id) => request(`/api/items/${encodeURIComponent(id)}/versions`),
    view: (id) => request(`/api/items/${encodeURIComponent(id)}/view`, { method: 'POST' }),
    report: (accountId, data) =>
      request(`/api/accounts/${encodeURIComponent(accountId)}/report`, { method: 'POST', body: data }),

    /* Contributions + review */
    submit: (data) => request('/api/contributions', { method: 'POST', body: data }),
    mine: (params) => request(`/api/contributions/mine${query(params)}`),
    queue: (params) => request(`/api/contributions/queue${query(params)}`),
    contribution: (id) => request(`/api/contributions/${encodeURIComponent(id)}`),
    replace: (id, data) =>
      request(`/api/contributions/${encodeURIComponent(id)}`, { method: 'PATCH', body: data }),
    withdraw: (id) =>
      request(`/api/contributions/${encodeURIComponent(id)}/withdraw`, { method: 'POST' }),
    decide: (id, data) =>
      request(`/api/contributions/${encodeURIComponent(id)}/decide`, { method: 'POST', body: data }),
    analyze: (data) => request('/api/contributions/analyze', { method: 'POST', body: data }),

    /* Correction/removal requests */
    myRequests: () => request('/api/requests/mine'),
    requests: () => request('/api/requests'),
    resolve: (id, data) =>
      request(`/api/requests/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: data }),

    /* Witness Lens */
    lens: (storyId, excludedGroups, includePending) =>
      request(`/api/items/${encodeURIComponent(storyId)}/lens`, {
        method: 'POST',
        body: { excludedGroups, includePending: Boolean(includePending) },
      }),
    corroborate: (storyId) =>
      request(`/api/items/${encodeURIComponent(storyId)}/corroborate`, { method: 'POST' }),

    /* Programmer console */
    status: () => request('/api/programmer/status'),
    users: () => request('/api/programmer/users'),
    createUser: (data) => request('/api/programmer/users', { method: 'POST', body: data }),
    backup: () => request('/api/programmer/backup', { method: 'POST' }),
  };
}
