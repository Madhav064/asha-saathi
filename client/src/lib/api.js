// Thin fetch wrapper for the ASHA Saathi API.

// The signed-in ASHA (a device-local profile id, not a secret)
let ashaId = null;
export function setAshaId(id) { ashaId = id; }

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (ashaId) headers['X-Asha-Id'] = String(ashaId);
  const res = await fetch(`/api${path}`, {
    method,
    headers,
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
  createBeneficiary: (person) => request('/beneficiaries', { method: 'POST', body: person }),
  parse: (text, lang = 'hi') => request('/parse', { method: 'POST', body: { text, lang } }),
  createAsha: (profile) => request('/ashas', { method: 'POST', body: profile }),
  getAsha: (id) => request(`/ashas/${id}`),
  setLanguage: (id, language) => request(`/ashas/${id}`, { method: 'PATCH', body: { language } }),
  saveVisit: (visit) => request('/visits', { method: 'POST', body: visit }),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),
};

export function newClientId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
