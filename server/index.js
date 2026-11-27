// ASHA Saathi API + static web app server.
// One process serves both, so docker-compose needs a single service on port 3000.

import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  seedIfEmpty, resetDemo, getAsha, listBeneficiaries, getBeneficiary, recentVisits, saveVisit,
} from './db.js';
import { engineStatus } from './engines.js';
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

api.get('/status', (_req, res) => {
  res.json({ asha: getAsha(), engines: engineStatus() });
});

api.get('/beneficiaries', (_req, res) => {
  res.json(listBeneficiaries());
});

api.get('/beneficiaries/:id', (req, res) => {
  const b = getBeneficiary(Number(req.params.id));
  if (!b) return res.status(404).json({ error: 'not_found' });
  res.json(b);
});

api.get('/visits', (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  res.json(recentVisits(limit));
});

// Understand one spoken note. Returns structured fields + the Hindi read-back.
api.post('/parse', (req, res) => {
  const text = String(req.body?.text ?? '').slice(0, 2000);
  const beneficiaries = listBeneficiaries();
  const result = parseUtterance(text, { beneficiaries });
  const person = result.beneficiary ? beneficiaries.find((b) => b.id === result.beneficiary.id) : null;
  result.readback = result.intent === 'visit' ? buildReadback(result.fields, person) : null;
  res.json(result);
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

api.post('/visits', (req, res) => {
  const { beneficiary_id, fields, raw_text, source, engine, client_id, visit_type } = req.body ?? {};
  if (!beneficiary_id) return res.status(400).json({ error: 'beneficiary_required' });
  const errors = validateFields(fields);
  if (errors.length) return res.status(422).json({ error: 'invalid_fields', fields: errors });
  try {
    const out = saveVisit({ beneficiary_id: Number(beneficiary_id), fields, raw_text, source, engine, client_id, visit_type });
    res.status(out.duplicate ? 200 : 201).json(out);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

// Demo helper: put the sample data back
api.post('/demo/reset', (_req, res) => {
  resetDemo();
  res.json({ ok: true });
});

app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

// Static React build + SPA fallback
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
} else {
  app.get('/', (_req, res) => res.type('text').send('ASHA Saathi API is running. Build the web app with `npm run build`, or use `npm run dev`.'));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ASHA Saathi running on http://localhost:${PORT}`);
});
