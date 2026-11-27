// Thin fetch wrapper for the ASHA Saathi API.

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  status: () => request('/status'),
  beneficiaries: () => request('/beneficiaries'),
  beneficiary: (id) => request(`/beneficiaries/${id}`),
  recentVisits: (limit = 10) => request(`/visits?limit=${limit}`),
  parse: (text) => request('/parse', { method: 'POST', body: { text } }),
  saveVisit: (visit) => request('/visits', { method: 'POST', body: visit }),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),
};

export function newClientId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
