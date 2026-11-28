// ASHA Saathi API + static web app server.
// One process serves both, so docker-compose needs a single service on port 3000.

import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  seedIfEmpty, resetDemo, getAsha, validateAsha, createAsha, setAshaLanguage,
  listBeneficiaries, getBeneficiary, recentVisits, saveVisit, validateBeneficiary, createBeneficiary, visitsThisMonth,
} from './db.js';
import { checkDanger } from '../shared/danger.js';
import { answerVaccinesDue, answerHighRisk, answerIncentive, answerRecord } from '../shared/answers.js';
import { dueVaccines } from '../shared/vaccines.js';
import { engineStatus } from './engines.js';
import { enhanceWithAI, transcribe, aiAvailable } from './ai.js';
import { parseUtterance } from '../shared/parser.js';
import { buildReadback } from '../shared/readback.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DIST = path.resolve(__dirname, '../dist');

seedIfEmpty();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

const api = express.Router();

api.get('/health', (_req, res) => res.json({ ok: true }));

// ---- ASHA profiles ---------------------------------------------------------
// A prototype profile, not real authentication: the app remembers which ASHA
// is using this phone and sends her id in the X-Asha-Id header.

api.post('/ashas', (req, res) => {
  const { value, errors } = validateAsha(req.body ?? {});
  if (errors) return res.status(422).json({ error: 'invalid_fields', fields: errors });
  res.status(201).json(createAsha(value));
});

api.get('/ashas/:id', (req, res) => {
  const a = getAsha(Number(req.params.id));
  if (!a) return res.status(404).json({ error: 'not_found' });
  res.json(a);
});

api.patch('/ashas/:id', (req, res) => {
  if (!getAsha(Number(req.params.id))) return res.status(404).json({ error: 'not_found' });
  const a = setAshaLanguage(Number(req.params.id), req.body?.language);
  if (!a) return res.status(422).json({ error: 'invalid_language' });
  res.json(a);
});

// Everything below belongs to the ASHA named in X-Asha-Id (demo ASHA = 1)
function withAsha(req, res, next) {
  const id = Number(req.get('x-asha-id')) || 1;
  const asha = getAsha(id);
  if (!asha) return res.status(401).json({ error: 'unknown_asha' });
  req.asha = asha;
  next();
}

api.get('/status', withAsha, (req, res) => {
  res.json({ asha: req.asha, engines: engineStatus() });
});

api.get('/beneficiaries', withAsha, (req, res) => {
  res.json(listBeneficiaries(req.asha.id));
});

// Add a family member who is not on the list yet
api.post('/beneficiaries', withAsha, (req, res) => {
  const { value, errors } = validateBeneficiary(req.body ?? {});
  if (errors) return res.status(422).json({ error: 'invalid_fields', fields: errors });
  res.status(201).json(createBeneficiary(req.asha.id, value));
});

api.get('/beneficiaries/:id', withAsha, (req, res) => {
  const b = getBeneficiary(req.asha.id, Number(req.params.id));
  if (!b) return res.status(404).json({ error: 'not_found' });
  res.json(b);
});

api.get('/visits', withAsha, (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  res.json(recentVisits(req.asha.id, limit));
});

// Understand one spoken note. Returns structured fields + the read-back
// sentence in the ASHA's language (hi / en).
api.post('/parse', withAsha, async (req, res) => {
  const text = String(req.body?.text ?? '').slice(0, 2000);
  const lang = req.body?.lang === 'en' ? 'en' : 'hi';
  const beneficiaries = listBeneficiaries(req.asha.id);
  let result = parseUtterance(text, { beneficiaries });
  // Optional AI (only with a key): fills gaps the built-in parser left
  const ai = aiAvailable();
  if ((ai.groq || ai.gemini) && (result.intent === 'visit' || result.intent === 'unknown')) {
    result = await enhanceWithAI(result, text, beneficiaries);
  }
  const person = result.beneficiary ? beneficiaries.find((b) => b.id === result.beneficiary.id) : null;
  result.readback = result.intent === 'visit' ? buildReadback(result.fields, person, { lang }) : null;
  if (result.intent === 'visit') result.danger = checkDanger(result.fields, person);
  if (result.intent === 'question') result.answer = answer(req.asha.id, result.question, lang, beneficiaries, result.beneficiary?.id);
  res.json(result);
});

function answer(ashaId, question, lang, people, personId) {
  switch (question) {
    case 'vaccines_due': return answerVaccinesDue(people, lang);
    case 'high_risk': return answerHighRisk(people, lang);
    case 'incentive': return answerIncentive(visitsThisMonth(ashaId), lang);
    case 'record': return answerRecord(personId ? getBeneficiary(ashaId, personId) : null, lang);
    default: return null;
  }
}

api.get('/answer/:id', withAsha, (req, res) => {
  const lang = req.query.lang === 'en' ? 'en' : 'hi';
  const a = answer(req.asha.id, req.params.id, lang, listBeneficiaries(req.asha.id), Number(req.query.person) || null);
  if (!a) return res.status(404).json({ error: 'unknown_question' });
  res.json(a);
});

// Numbers for the "this month" tiles on the home screen
api.get('/summary', withAsha, (req, res) => {
  const people = listBeneficiaries(req.asha.id);
  const month = visitsThisMonth(req.asha.id);
  res.json({
    visits_month: month.length,
    high_risk: people.filter((p) => p.high_risk).length,
    vaccines_due: people.filter((p) => p.type === 'child' && dueVaccines(p).length).length,
    incentive: answerIncentive(month, 'en').total,
  });
});

// Speech to text with Groq Whisper (only when GROQ_API_KEY is set; the app
// otherwise uses the browser's own recognition and never calls this).
api.post('/transcribe', withAsha, express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '10mb' }), async (req, res) => {
  if (!aiAvailable().groq) return res.status(503).json({ error: 'key not set' });
  if (!req.body?.length) return res.status(400).json({ error: 'no_audio' });
  try {
    const text = await transcribe(req.body, req.get('content-type') || 'audio/webm', req.query.lang === 'en' ? 'en' : 'hi');
    res.json({ text });
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message });
  }
});

// Validation mirrors the parser's ranges, so a hand-edited value can't sneak
// an impossible number into the record.
function validateFields(fields) {
  const errors = [];
  const v = (k) => fields?.[k]?.value ?? fields?.[k];
  const bp = v('bp');
  if (bp) {
    const s = Number(bp.systolic);
    const d = Number(bp.diastolic);
    if (!(s >= 60 && s <= 250 && d >= 30 && d <= 150 && s > d)) errors.push('bp');
  }
  const ranges = { pregnancy_month: [1, 10], child_age_months: [0, 60], weight_kg: [0.5, 150], hb: [3, 20], temperature_f: [93, 108] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    const x = v(k);
    if (x !== undefined && x !== null && x !== '' && !(Number(x) >= lo && Number(x) <= hi)) errors.push(k);
  }
  return errors;
}

api.post('/visits', withAsha, (req, res) => {
  const { beneficiary_id, fields, raw_text, source, engine, client_id, visit_type } = req.body ?? {};
  if (!beneficiary_id) return res.status(400).json({ error: 'beneficiary_required' });
  const errors = validateFields(fields);
  if (errors.length) return res.status(422).json({ error: 'invalid_fields', fields: errors });
  try {
    const out = saveVisit(req.asha.id, { beneficiary_id: Number(beneficiary_id), fields, raw_text, source, engine, client_id, visit_type });
    res.status(out.duplicate ? 200 : 201).json(out);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

// Demo helper: put this ASHA's sample households back
api.post('/demo/reset', withAsha, (req, res) => {
  resetDemo(req.asha.id);
  res.json({ ok: true });
});

app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

// Static React build + SPA fallback
if (fs.existsSync(DIST)) {
  app.get('/sw.js', (_req, res) => { res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(DIST, 'sw.js')); });
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
} else {
  app.get('/', (_req, res) => res.type('text').send('ASHA Saathi API is running. Build the web app with `npm run build`, or use `npm run dev`.'));
}

app.use((err, _req, res, _next) => {
  // Malformed JSON or an oversized body is the client's mistake, not a crash
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ASHA Saathi running on http://localhost:${PORT}`);
});
