// Thin fetch wrapper for the ASHA Saathi API.

// The signed-in ASHA (a device-local profile id, not a secret)
let ashaId = null;
export function setAshaId(id) { ashaId = id; }
export function getAshaId() { return ashaId; }

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (ashaId) headers['X-Asha-Id'] = String(ashaId);
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    // No network / server unreachable: callers can fall back to offline mode
    const err = new Error('offline');
    err.offline = true;
    err.cause = e;
    throw err;
  }
  if (res.status >= 502 && res.status <= 504) {
    const err = new Error('offline');
    err.offline = true;
    throw err;
  }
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
  summary: () => request('/summary'),
  answer: (id, lang = 'hi') => request(`/answer/${id}?lang=${lang}`),
  createBeneficiary: (person) => request('/beneficiaries', { method: 'POST', body: person }),
  parse: (text, lang = 'hi') => request('/parse', { method: 'POST', body: { text, lang } }),
  createAsha: (profile) => request('/ashas', { method: 'POST', body: profile }),
  getAsha: (id) => request(`/ashas/${id}`),
  setLanguage: (id, language) => request(`/ashas/${id}`, { method: 'PATCH', body: { language } }),
  saveVisit: (visit) => request('/visits', { method: 'POST', body: visit }),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),
};

/** Send recorded audio for transcription (only used when Groq Whisper is enabled). */
api.transcribe = async (blob, lang = 'hi') => {
  let res;
  try {
    res = await fetch(`/api/transcribe?lang=${lang}`, {
      method: 'POST',
      headers: { 'Content-Type': blob.type || 'audio/webm', ...(ashaId ? { 'X-Asha-Id': String(ashaId) } : {}) },
      body: blob,
    });
  } catch {
    throw Object.assign(new Error('offline'), { offline: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status });
  return data.text || '';
};

export function newClientId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
