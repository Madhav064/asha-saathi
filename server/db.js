// SQLite storage using Node's built-in node:sqlite (no native build step,
// so the Docker image stays small and `docker compose up` just works).
//
// Each ASHA has her own households. A new ASHA who signs up gets a copy of
// the sample households so she can try the app straight away.

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { DEMO_ASHA, seedBeneficiaries, pregnancyMonthFromLmp, ageInMonths } from './seed.js';
import { nextDose } from '../shared/vaccines.js';
import { checkDanger } from '../shared/danger.js';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'asha-saathi.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS ashas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    name_hi     TEXT,
    village     TEXT NOT NULL,
    village_hi  TEXT,
    district    TEXT,
    state       TEXT,
    phone       TEXT,
    language    TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('hi','en')),
    is_demo     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS beneficiaries (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    asha_id          INTEGER NOT NULL DEFAULT 1 REFERENCES ashas(id) ON DELETE CASCADE,
    name             TEXT NOT NULL,
    name_hi          TEXT,
    type             TEXT NOT NULL CHECK (type IN ('pregnant','child','other')),
    sex              TEXT,
    age              INTEGER,
    relation         TEXT,
    relation_name    TEXT,
    relation_name_hi TEXT,
    lmp              TEXT,
    dob              TEXT,
    last_bp          TEXT,
    vaccines_given   TEXT NOT NULL DEFAULT '[]',
    high_risk        INTEGER NOT NULL DEFAULT 0,
    notes            TEXT,
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS visits (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    beneficiary_id  INTEGER NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    visited_at      TEXT NOT NULL DEFAULT (datetime('now')),
    visit_type      TEXT,
    fields          TEXT NOT NULL,
    raw_text        TEXT,
    source          TEXT NOT NULL DEFAULT 'voice',
    engine          TEXT NOT NULL DEFAULT 'builtin',
    client_id       TEXT UNIQUE
  );

  CREATE INDEX IF NOT EXISTS idx_visits_beneficiary ON visits(beneficiary_id, visited_at DESC);
`);

// Databases created by the first version have no asha_id column yet.
// Columns added after the first release; add them to older databases.
function ensureColumn(table, name, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
}
ensureColumn('beneficiaries', 'asha_id', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('beneficiaries', 'notes_hi', 'TEXT');
ensureColumn('beneficiaries', 'risk_reason', 'TEXT');
ensureColumn('visits', 'danger', "TEXT NOT NULL DEFAULT '[]'");
db.exec('CREATE INDEX IF NOT EXISTS idx_beneficiaries_asha ON beneficiaries(asha_id)');

const json = (s, fallback) => {
  try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
};

function hydrate(row) {
  if (!row) return null;
  return {
    ...row,
    vaccines_given: json(row.vaccines_given, []),
    high_risk: Boolean(row.high_risk),
    risk_reason: json(row.risk_reason, null),
    pregnancy_month: row.type === 'pregnant' ? pregnancyMonthFromLmp(row.lmp) : null,
    age_months: row.type === 'child' ? ageInMonths(row.dob) : null,
  };
}

function hydrateVisit(row) {
  if (!row) return null;
  return { ...row, fields: json(row.fields, {}), danger: json(row.danger, []) };
}

function hydrateAsha(row) {
  if (!row) return null;
  return { ...row, is_demo: Boolean(row.is_demo) };
}

// ---------------------------------------------------------------------------
// ASHA profiles
// ---------------------------------------------------------------------------

function seedHouseholds(ashaId) {
  const insert = db.prepare(`
    INSERT INTO beneficiaries (asha_id, name, name_hi, type, sex, age, relation, relation_name, relation_name_hi,
                               lmp, dob, last_bp, vaccines_given, notes, notes_hi)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const b of seedBeneficiaries()) {
    insert.run(ashaId, b.name, b.name_hi, b.type, b.sex ?? null, b.age ?? null, b.relation ?? null,
      b.relation_name ?? null, b.relation_name_hi ?? null, b.lmp ?? null, b.dob ?? null,
      b.last_bp ?? null, JSON.stringify(b.vaccines_given ?? []), b.notes ?? null, b.notes_hi ?? null);
  }
}

export function seedIfEmpty() {
  const demo = db.prepare('SELECT id FROM ashas WHERE id = 1').get();
  if (!demo) {
    db.prepare(`INSERT INTO ashas (id, name, name_hi, village, village_hi, district, state, language, is_demo)
                VALUES (1, ?, ?, ?, ?, ?, ?, 'hi', 1)`)
      .run(DEMO_ASHA.name, DEMO_ASHA.name_hi, DEMO_ASHA.village, DEMO_ASHA.village_hi, DEMO_ASHA.district, DEMO_ASHA.state);
  }
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM beneficiaries WHERE asha_id = 1').get();
  if (n === 0) seedHouseholds(1);
}

export function getAsha(id) {
  return hydrateAsha(db.prepare('SELECT * FROM ashas WHERE id = ?').get(id));
}

const PHONE_RE = /^[6-9]\d{9}$/;
const LANGS = new Set(['hi', 'en']);

/** Validate signup input. Returns { value } or { errors }. */
export function validateAsha(input) {
  const errors = {};
  const clean = (s, max = 60) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const value = {
    name: clean(input.name),
    village: clean(input.village),
    district: clean(input.district) || null,
    state: clean(input.state) || null,
    phone: String(input.phone ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') || null,
    language: LANGS.has(input.language) ? input.language : 'hi',
  };
  if (value.name.length < 2) errors.name = 'required';
  if (value.village.length < 2) errors.village = 'required';
  if (value.phone && !PHONE_RE.test(value.phone)) errors.phone = 'invalid';
  return Object.keys(errors).length ? { errors } : { value };
}

export function createAsha(value) {
  db.exec('BEGIN');
  try {
    // A name typed in Devanagari is also her Hindi display name
    const dev = (s) => (/[ऀ-ॿ]/.test(s) ? s : null);
    const info = db.prepare(`INSERT INTO ashas (name, name_hi, village, village_hi, district, state, phone, language)
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(value.name, dev(value.name), value.village, dev(value.village), value.district, value.state, value.phone, value.language);
    seedHouseholds(Number(info.lastInsertRowid));
    db.exec('COMMIT');
    return getAsha(Number(info.lastInsertRowid));
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function setAshaLanguage(id, language) {
  if (!LANGS.has(language)) return null;
  db.prepare('UPDATE ashas SET language = ? WHERE id = ?').run(language, id);
  return getAsha(id);
}

/** Put this ASHA's households back to the sample data. */
export function resetDemo(ashaId) {
  db.prepare('DELETE FROM beneficiaries WHERE asha_id = ?').run(ashaId);
  seedHouseholds(ashaId);
}

// ---------------------------------------------------------------------------
// Households & visits (always scoped to one ASHA)
// ---------------------------------------------------------------------------

export function listBeneficiaries(ashaId) {
  const rows = db.prepare(`
    SELECT b.*,
           (SELECT MAX(visited_at) FROM visits v WHERE v.beneficiary_id = b.id) AS last_visit_at,
           (SELECT COUNT(*) FROM visits v WHERE v.beneficiary_id = b.id) AS visit_count
    FROM beneficiaries b
    WHERE b.asha_id = ?
    ORDER BY b.high_risk DESC,
             CASE b.type WHEN 'pregnant' THEN 0 WHEN 'child' THEN 1 ELSE 2 END,
             b.name`).all(ashaId);
  return rows.map(hydrate);
}

const TYPES = new Set(['pregnant', 'child', 'other']);
const RELATION_FOR = { pregnant: 'husband', child: 'mother', other: null };
const isDev = (s) => /[ऀ-ॿ]/.test(s || '');
const DAY_MS = 24 * 60 * 60 * 1000;

/** Validate a new family member. Returns { value } or { errors }. */
export function validateBeneficiary(input) {
  const errors = {};
  const clean = (s, max = 60) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const num = (x) => (x === '' || x === null || x === undefined ? null : Number(x));
  const v = {
    name: clean(input.name),
    type: TYPES.has(input.type) ? input.type : null,
    relation_name: clean(input.relation_name) || null,
    pregnancy_month: num(input.pregnancy_month),
    age_months: num(input.age_months),
    age: num(input.age),
  };
  if (v.name.length < 2) errors.name = 'required';
  if (!v.type) errors.type = 'required';
  if (v.pregnancy_month !== null && !(v.pregnancy_month >= 1 && v.pregnancy_month <= 10)) errors.pregnancy_month = 'invalid';
  if (v.age_months !== null && !(v.age_months >= 0 && v.age_months <= 60)) errors.age_months = 'invalid';
  if (v.age !== null && !(v.age >= 0 && v.age <= 120)) errors.age = 'invalid';
  return Object.keys(errors).length ? { errors } : { value: v };
}

/** Add a new person to this ASHA's list (e.g. a name heard in a visit that wasn't on it). */
export function createBeneficiary(ashaId, v) {
  // Month/age said today -> store dates so they stay correct as time passes
  const lmp = v.type === 'pregnant' && v.pregnancy_month
    ? new Date(Date.now() - ((v.pregnancy_month - 1) * 30.4 + 15) * DAY_MS).toISOString().slice(0, 10) : null;
  const dob = v.type === 'child' && v.age_months !== null
    ? new Date(Date.now() - (v.age_months * 30.4 + 15) * DAY_MS).toISOString().slice(0, 10) : null;
  const info = db.prepare(`
    INSERT INTO beneficiaries (asha_id, name, name_hi, type, age, relation, relation_name, relation_name_hi, lmp, dob)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(ashaId, v.name, isDev(v.name) ? v.name : null, v.type, v.type === 'other' ? v.age : null,
      v.relation_name ? RELATION_FOR[v.type] : null, v.relation_name,
      isDev(v.relation_name) ? v.relation_name : null, lmp, dob);
  return getBeneficiary(ashaId, Number(info.lastInsertRowid));
}

export function getBeneficiary(ashaId, id) {
  const b = hydrate(db.prepare('SELECT * FROM beneficiaries WHERE id = ? AND asha_id = ?').get(id, ashaId));
  if (!b) return null;
  b.visits = db.prepare('SELECT * FROM visits WHERE beneficiary_id = ? ORDER BY visited_at DESC, id DESC LIMIT 50')
    .all(id).map(hydrateVisit);
  return b;
}

/** Visits recorded since the 1st of this month (for the incentive answer and tiles). */
export function visitsThisMonth(ashaId) {
  return db.prepare(`
    SELECT v.*, b.name, b.name_hi, b.type
    FROM visits v JOIN beneficiaries b ON b.id = v.beneficiary_id
    WHERE b.asha_id = ? AND v.visited_at >= date('now', 'start of month')
    ORDER BY v.visited_at DESC`).all(ashaId).map(hydrateVisit);
}

export function recentVisits(ashaId, limit = 10) {
  return db.prepare(`
    SELECT v.*, b.name, b.name_hi, b.type
    FROM visits v JOIN beneficiaries b ON b.id = v.beneficiary_id
    WHERE b.asha_id = ?
    ORDER BY v.visited_at DESC, v.id DESC LIMIT ?`).all(ashaId, limit).map(hydrateVisit);
}

/**
 * Save a confirmed visit and update the beneficiary's running record
 * (last BP, vaccines given). Idempotent on client_id so an offline retry
 * never creates a duplicate.
 */
export function saveVisit(ashaId, { beneficiary_id, fields, raw_text, source = 'voice', engine = 'builtin', client_id = null, visit_type = null }) {
  const b = db.prepare('SELECT * FROM beneficiaries WHERE id = ? AND asha_id = ?').get(beneficiary_id, ashaId);
  if (!b) throw Object.assign(new Error('Beneficiary not found'), { status: 404 });

  if (client_id) {
    const dup = db.prepare('SELECT * FROM visits WHERE client_id = ?').get(client_id);
    if (dup) return { visit: hydrateVisit(dup), duplicate: true };
  }

  // Danger signs are re-checked here so the record never depends on the phone's copy
  const danger = checkDanger(fields, hydrate(b));

  db.exec('BEGIN');
  try {
    const info = db.prepare(`
      INSERT INTO visits (beneficiary_id, visit_type, fields, raw_text, source, engine, client_id, danger)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(beneficiary_id, visit_type, JSON.stringify(fields ?? {}), raw_text ?? null, source, engine, client_id, JSON.stringify(danger));
    if (danger.length) {
      // High risk stays on until the ANM clears it; the reason is the latest sign
      db.prepare('UPDATE beneficiaries SET high_risk = 1, risk_reason = ? WHERE id = ?')
        .run(JSON.stringify({ hi: danger[0].hi, en: danger[0].en }), beneficiary_id);
    }

    const bp = fields?.bp?.value ?? fields?.bp;
    if (bp?.systolic && bp?.diastolic) {
      db.prepare('UPDATE beneficiaries SET last_bp = ? WHERE id = ?').run(`${bp.systolic}/${bp.diastolic}`, beneficiary_id);
    }
    const vax = fields?.vaccines?.value ?? fields?.vaccines;
    if (Array.isArray(vax) && vax.length) {
      const given = json(b.vaccines_given, []);
      for (const v of vax) given.push(nextDose(v, given));
      db.prepare('UPDATE beneficiaries SET vaccines_given = ? WHERE id = ?').run(JSON.stringify([...new Set(given)]), beneficiary_id);
    }
    // The ASHA's latest spoken month is the truth: move the LMP so the
    // household list shows the same month she just reported.
    const month = Number(fields?.pregnancy_month?.value ?? fields?.pregnancy_month);
    if (b.type === 'pregnant' && month >= 1 && month <= 10 && month !== pregnancyMonthFromLmp(b.lmp)) {
      const lmp = new Date(Date.now() - ((month - 1) * 30.4 + 15) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      db.prepare('UPDATE beneficiaries SET lmp = ? WHERE id = ?').run(lmp, beneficiary_id);
    }
    db.exec('COMMIT');
    const visit = hydrateVisit(db.prepare('SELECT * FROM visits WHERE id = ?').get(info.lastInsertRowid));
    return { visit, duplicate: false };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
