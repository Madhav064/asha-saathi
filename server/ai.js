// Optional AI engines. The app is complete without them: the built-in parser
// and the browser's speech recognition always work. When a free key is set:
//   * GROQ_API_KEY   -> Whisper speech-to-text (better on dialects) + LLM extraction
//   * GEMINI_API_KEY -> LLM extraction
// The AI only FILLS GAPS the built-in parser left. Its numbers go through the
// same range checks and are shown as "unsure" until the ASHA confirms them.

import { G } from '../shared/glossary.js';
import { matchBeneficiary } from '../shared/parser.js';
import { normalize } from '../shared/normalize.js';

const env = (k, d) => (process.env[k] && !/^your-.*-here$/.test(process.env[k]) ? process.env[k] : d);
const GROQ_KEY = () => env('GROQ_API_KEY');
const GEMINI_KEY = () => env('GEMINI_API_KEY');
const GROQ_LLM = () => env('GROQ_LLM_MODEL', 'openai/gpt-oss-20b');
const GROQ_STT = () => env('GROQ_STT_MODEL', 'whisper-large-v3');
const GEMINI_MODEL = () => env('GEMINI_MODEL', 'gemini-3.6-flash');
const TIMEOUT_MS = 8000;

export const aiAvailable = () => ({ groq: Boolean(GROQ_KEY()), gemini: Boolean(GEMINI_KEY()) });

async function withTimeout(promise, ms = TIMEOUT_MS) {
  let timer;
  const t = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('ai_timeout')), ms); });
  try { return await Promise.race([promise, t]); } finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------------------
// Speech to text (Groq Whisper)
// ---------------------------------------------------------------------------

/** @param {Buffer} audio  webm/ogg/mp4 audio from the browser's MediaRecorder */
export async function transcribe(audio, mimeType = 'audio/webm', lang = 'hi') {
  if (!GROQ_KEY()) throw Object.assign(new Error('key not set'), { status: 503 });
  const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'mp4' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([audio], { type: mimeType }), `visit.${ext}`);
  form.append('model', GROQ_STT());
  form.append('language', lang === 'en' ? 'en' : 'hi');
  form.append('response_format', 'json');
  // A short prompt with the words ASHAs use improves recognition of them
  form.append('prompt', 'ASHA home visit: BP, mahina, iron ki goli, calcium, tika, penta, polio, sujan, bukhar, PHC.');
  const res = await withTimeout(fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${GROQ_KEY()}` },
    body: form,
  }), 20000);
  if (!res.ok) throw Object.assign(new Error(`groq_stt_${res.status}`), { status: 502 });
  const data = await res.json();
  return String(data.text || '').trim();
}

// ---------------------------------------------------------------------------
// LLM extraction (Groq or Gemini)
// ---------------------------------------------------------------------------

function ids(list) { return list.map((c) => c.id).join(', '); }

function prompt(text, people) {
  return `You extract structured data from an Indian ASHA health worker's spoken home-visit note.
The note may be Hindi, Bhojpuri, Awadhi or English, mixed, in Devanagari or Roman script.
Numbers may be words ("ek sau chalis" = 140, "one forty by ninety" = 140/90).

Known people (id: name / Hindi name):
${people.map((p) => `${p.id}: ${p.name}${p.name_hi ? ' / ' + p.name_hi : ''}`).join('\n')}

Allowed ids:
medicines: ${ids(G.medicines)}
vaccines: ${ids(G.vaccines)}
symptoms: ${ids(G.symptoms)}
referred_to: phc, chc, hospital

Return ONLY a JSON object with these keys (use null or [] when not said):
{"beneficiary_id": number|null, "pregnancy_month": number|null, "child_age_months": number|null,
 "bp_systolic": number|null, "bp_diastolic": number|null, "weight_kg": number|null, "hb": number|null,
 "temperature_f": number|null, "medicines": [], "medicines_not_given": [], "vaccines": [],
 "symptoms": [], "symptoms_absent": [], "referred_to": string|null}

Rules: NEVER guess a number that was not clearly said. Only use the allowed ids.
"X nahi" / "no X" means X goes in the *_absent / *_not_given list.

Note: ${JSON.stringify(text)}`;
}

function parseJson(s) {
  try { return JSON.parse(s); } catch { /* fall through */ }
  const m = /\{[\s\S]*\}/.exec(s || '');
  if (m) { try { return JSON.parse(m[0]); } catch { /* ignore */ } }
  return null;
}

async function askGroq(p) {
  const res = await withTimeout(fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${GROQ_KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: GROQ_LLM(),
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: p }],
    }),
  }));
  if (!res.ok) throw new Error(`groq_llm_${res.status}`);
  const data = await res.json();
  return parseJson(data.choices?.[0]?.message?.content);
}

async function askGemini(p) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL())}:generateContent`;
  const res = await withTimeout(fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: p }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' },
    }),
  }));
  if (!res.ok) throw new Error(`gemini_${res.status}`);
  const data = await res.json();
  return parseJson(data.candidates?.[0]?.content?.parts?.map((x) => x.text).join(''));
}

const RANGES = { pregnancy_month: [1, 10], child_age_months: [0, 60], weight_kg: [0.5, 150], hb: [3, 20], temperature_f: [93, 108] };
const ALLOWED = {
  medicines: new Set(G.medicines.map((c) => c.id)),
  medicines_not_given: new Set(G.medicines.map((c) => c.id)),
  vaccines: new Set(G.vaccines.map((c) => c.id)),
  symptoms: new Set(G.symptoms.map((c) => c.id)),
  symptoms_absent: new Set(G.symptoms.map((c) => c.id)),
};

/**
 * Ask the AI and merge what it found into the built-in result, only where the
 * built-in parser found nothing. Never throws: on any failure the built-in
 * result is returned unchanged with `ai_error` set.
 */
export async function enhanceWithAI(result, text, people) {
  const which = GROQ_KEY() ? 'groq' : GEMINI_KEY() ? 'gemini' : null;
  if (!which || !text.trim()) return result;
  try {
    const ai = await (which === 'groq' ? askGroq : askGemini)(prompt(text, people));
    if (!ai || typeof ai !== 'object') throw new Error('ai_bad_json');
    const f = result.fields;
    const unsure = (value) => ({ value, confidence: 'medium', source: which });
    let added = 0;

    // Person: only if the built-in matcher found nobody, and the id is real
    if (!result.beneficiary && !result.candidates.length && ai.beneficiary_id) {
      const p = people.find((x) => x.id === Number(ai.beneficiary_id));
      // double-check the AI's pick with our own matcher before trusting it
      const check = p && matchBeneficiary(normalize(text).tokens, [p]);
      if (check?.match) {
        result.beneficiary = { id: p.id, name: p.name, confidence: 'medium', source: which };
        result.warnings = result.warnings.filter((w) => w.field !== 'beneficiary');
        added++;
      }
    }
    const s = Number(ai.bp_systolic);
    const d = Number(ai.bp_diastolic);
    if (!f.bp && s >= 60 && s <= 250 && d >= 30 && d <= 150 && s > d) { f.bp = unsure({ systolic: s, diastolic: d }); added++; }
    for (const [k, [lo, hi]] of Object.entries(RANGES)) {
      const v = Number(ai[k]);
      if (!f[k] && ai[k] !== null && ai[k] !== undefined && v >= lo && v <= hi) { f[k] = unsure(v); added++; }
    }
    for (const [k, allowed] of Object.entries(ALLOWED)) {
      const extra = (Array.isArray(ai[k]) ? ai[k] : []).filter((x) => allowed.has(x) && !(f[k]?.value || []).includes(x));
      if (extra.length) { f[k] = { ...(f[k] || unsure([])), value: [...(f[k]?.value || []), ...extra] }; added++; }
    }
    if (!f.referred_to && ['phc', 'chc', 'hospital'].includes(ai.referred_to)) { f.referred_to = unsure(ai.referred_to); added++; }
    // A field the AI filled resolves the matching "ask again" warning
    result.warnings = result.warnings.filter((w) => !f[w.field]);
    if (added && result.intent === 'unknown') result.intent = 'visit';
    result.engine = `builtin+${which}`;
    result.ai_added = added;
  } catch (err) {
    result.ai_error = String(err.message || err);
  }
  return result;
}
