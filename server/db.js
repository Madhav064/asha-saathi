// SQLite storage using Node's built-in node:sqlite (no native build step,
// so the Docker image stays small and `docker compose up` just works).

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { ASHA, seedBeneficiaries, pregnancyMonthFromLmp, ageInMonths } from './seed.js';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'asha-saathi.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS beneficiaries (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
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

const json = (s, fallback) => {
  try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
};

function hydrate(row) {
  if (!row) return null;
  return {
    ...row,
    vaccines_given: json(row.vaccines_given, []),
    high_risk: Boolean(row.high_risk),
    pregnancy_month: row.type === 'pregnant' ? pregnancyMonthFromLmp(row.lmp) : null,
    age_months: row.type === 'child' ? ageInMonths(row.dob) : null,
  };
}

function hydrateVisit(row) {
  if (!row) return null;
  return { ...row, fields: json(row.fields, {}) };
}

export function seedIfEmpty() {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM beneficiaries').get();
  if (n > 0) return false;
  const insert = db.prepare(`
    INSERT INTO beneficiaries (name, name_hi, type, sex, age, relation, relation_name, relation_name_hi,
                               lmp, dob, last_bp, vaccines_given, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const b of seedBeneficiaries()) {
    insert.run(b.name, b.name_hi, b.type, b.sex ?? null, b.age ?? null, b.relation ?? null,
      b.relation_name ?? null, b.relation_name_hi ?? null, b.lmp ?? null, b.dob ?? null,
      b.last_bp ?? null, JSON.stringify(b.vaccines_given ?? []), b.notes ?? null);
  }
  return true;
}

export function resetDemo() {
  db.exec('DELETE FROM visits; DELETE FROM beneficiaries; DELETE FROM sqlite_sequence;');
  seedIfEmpty();
}

export function getAsha() {
  return ASHA;
}

export function listBeneficiaries() {
  const rows = db.prepare(`
    SELECT b.*,
           (SELECT MAX(visited_at) FROM visits v WHERE v.beneficiary_id = b.id) AS last_visit_at,
           (SELECT COUNT(*) FROM visits v WHERE v.beneficiary_id = b.id) AS visit_count
    FROM beneficiaries b
    ORDER BY b.high_risk DESC,
             CASE b.type WHEN 'pregnant' THEN 0 WHEN 'child' THEN 1 ELSE 2 END,
             b.name`).all();
  return rows.map(hydrate);
}

export function getBeneficiary(id) {
  const b = hydrate(db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(id));
  if (!b) return null;
  b.visits = db.prepare('SELECT * FROM visits WHERE beneficiary_id = ? ORDER BY visited_at DESC, id DESC LIMIT 50')
    .all(id).map(hydrateVisit);
  return b;
}

export function recentVisits(limit = 10) {
  return db.prepare(`
    SELECT v.*, b.name, b.name_hi, b.type
    FROM visits v JOIN beneficiaries b ON b.id = v.beneficiary_id
    ORDER BY v.visited_at DESC, v.id DESC LIMIT ?`).all(limit).map(hydrateVisit);
}

/**
 * Save a confirmed visit and update the beneficiary's running record
 * (last BP, vaccines given). Idempotent on client_id so an offline retry
 * never creates a duplicate.
 */
export function saveVisit({ beneficiary_id, fields, raw_text, source = 'voice', engine = 'builtin', client_id = null, visit_type = null }) {
  const b = db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(beneficiary_id);
  if (!b) throw Object.assign(new Error('Beneficiary not found'), { status: 404 });

  if (client_id) {
    const dup = db.prepare('SELECT * FROM visits WHERE client_id = ?').get(client_id);
    if (dup) return { visit: hydrateVisit(dup), duplicate: true };
  }

  db.exec('BEGIN');
  try {
    const info = db.prepare(`
      INSERT INTO visits (beneficiary_id, visit_type, fields, raw_text, source, engine, client_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(beneficiary_id, visit_type, JSON.stringify(fields ?? {}), raw_text ?? null, source, engine, client_id);

    const bp = fields?.bp?.value ?? fields?.bp;
    if (bp?.systolic && bp?.diastolic) {
      db.prepare('UPDATE beneficiaries SET last_bp = ? WHERE id = ?').run(`${bp.systolic}/${bp.diastolic}`, beneficiary_id);
    }
    const vax = fields?.vaccines?.value ?? fields?.vaccines;
    if (Array.isArray(vax) && vax.length) {
      const given = new Set(json(b.vaccines_given, []));
      vax.forEach((v) => given.add(v));
      db.prepare('UPDATE beneficiaries SET vaccines_given = ? WHERE id = ?').run(JSON.stringify([...given]), beneficiary_id);
    }
    db.exec('COMMIT');
    const visit = hydrateVisit(db.prepare('SELECT * FROM visits WHERE id = ?').get(info.lastInsertRowid));
    return { visit, duplicate: false };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
