const BASE = '/api';

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request('/health'),
  getMatches: () => request('/matches'),
  getMatch: (id = 'demo') => request(`/matches/${encodeURIComponent(id)}`),
  getBalls: (id = 'demo', since = 0) =>
    request(`/matches/${encodeURIComponent(id)}/balls?since=${encodeURIComponent(since)}`),
  getPredictions: (id = 'demo', clientId) =>
    request(
      `/matches/${encodeURIComponent(id)}/predictions${clientId ? `?clientId=${encodeURIComponent(clientId)}` : ''}`
    ),
  submitPrediction: (id = 'demo', payload) =>
    request(`/matches/${encodeURIComponent(id)}/predictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getLeaderboard: (id = 'demo') => request(`/matches/${encodeURIComponent(id)}/leaderboard`),
  getChat: (id = 'demo') => request(`/matches/${encodeURIComponent(id)}/chat`),
  postChat: (id = 'demo', payload) =>
    request(`/matches/${encodeURIComponent(id)}/chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  askMatch: (id = 'demo', question) =>
    request(`/matches/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  getSummary: (id = 'demo', refresh = false) =>
    request(`/matches/${encodeURIComponent(id)}/summary${refresh ? '?refresh=true' : ''}`),
  getAdminStatus: (token = '') =>
    request('/admin/status', {
      headers: token ? { 'x-admin-token': token } : {},
    }),
  setupAdmin: (passcode) =>
    request('/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  verifyAdmin: (passcode) =>
    request('/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  simulate: (id = 'demo', action, token) =>
    request(`/matches/${encodeURIComponent(id)}/simulate`, {
      method: 'POST',
      headers: token ? { 'x-admin-token': token } : {},
      body: JSON.stringify({ action }),
    }),
};
