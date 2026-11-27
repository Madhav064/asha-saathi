// ASHA Saathi built-in parser.
//
// Turns one spoken visit note into structured fields, with no AI key and no
// network. Example:
//   "Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai"
//   -> beneficiary: Meena Devi, pregnancy_month: 7, bp: 140/90,
//      medicines: [ifa], symptoms: [swelling]
//
// Design rules (from the product brief):
//   * Never guess a medical number. If a value is unclear or impossible it is
//     left empty and flagged so the app asks again for just that field.
//   * Every field carries a confidence, so the UI can highlight weak ones.

import { normalize, foldWord } from './normalize.js';
import { wordsToNumbers, ordinalValue } from './numbers.js';
import { G, NON_NAME_WORDS } from './glossary.js';
import { similarity } from './fuzzy.js';

const isNum = (t) => /^\d+(\.\d+)?$/.test(t ?? '');

// ---------------------------------------------------------------------------
// Phrase matching
// ---------------------------------------------------------------------------

function tokenMatches(tok, part, isLast, multiWord) {
  if (tok === part) return true;
  // Prefix matching lets "tika" match "tike"/"tikakaran", "khun a" match "khun aya"
  if (part.length >= 4 && tok.startsWith(part)) return true;
  if (multiWord && isLast && tok.startsWith(part)) return true;
  return false;
}

/** All [start, end) spans where `phrase` (folded, space separated) occurs. */
function findPhrase(tokens, phrase) {
  const parts = phrase.split(' ');
  const spans = [];
  for (let i = 0; i + parts.length <= tokens.length; i++) {
    let ok = true;
    for (let k = 0; k < parts.length; k++) {
      if (!tokenMatches(tokens[i + k], parts[k], k === parts.length - 1, parts.length > 1)) { ok = false; break; }
    }
    if (ok) spans.push([i, i + parts.length]);
  }
  return spans;
}

function anyPhrase(tokens, phrases) {
  return phrases.some((p) => findPhrase(tokens, p).length > 0);
}

// Hindi negates after the word ("sujan nahi hai", "iron nahi di").
// English negates before the word ("no bleeding", "does not have fever"),
// except "<medicine> not given".
const NEG = new Set(['nahi', 'nahin', 'nai', 'na', 'no', 'not', 'mat']);
const NEG_AFTER = new Set(['nahi', 'nahin', 'nai', 'na', 'mat']);
const NOT_DONE = new Set(['given', 'giving', 'taken', 'taking', 'done', 'received', 'applied', 'available', 'gave', 'take']);
const HAVE = new Set(['have', 'has', 'having', 'feel', 'feeling', 'complain', 'complaining', 'any']);
const CLAUSE_BREAK = new Set(['aur', 'lekin', 'par', 'magar', 'but', 'and', 'or']);

function isNegated(tokens, start, end) {
  // after: "sujan nahi", "iron not given"
  for (let k = end; k < Math.min(tokens.length, end + 3); k++) {
    if (CLAUSE_BREAK.has(tokens[k])) break;
    if (NEG_AFTER.has(tokens[k])) return true;
    if (tokens[k] === 'not' && NOT_DONE.has(tokens[k + 1])) return true;
  }
  // before: "no bleeding", "without fever", "does not have fever", "no any pain"
  const p1 = tokens[start - 1];
  const p2 = tokens[start - 2];
  if (['no', 'without', 'never', 'denies'].includes(p1)) return true;
  if (p1 === 'not' && !NOT_DONE.has(tokens[start - 2])) return true;
  if (HAVE.has(p1) && (p2 === 'not' || p2 === 'no' || p2 === 'dont' || p2 === 'doesnt')) return true;
  // "doesn't have fever" arrives as "doesn t have fever" once the apostrophe is dropped
  if (HAVE.has(p1) && p2 === 't' && ['doesn', 'don', 'didn'].includes(tokens[start - 3])) return true;
  return false;
}

/**
 * Find glossary concepts. Returns { present: [ids], absent: [ids], spans }.
 * "sujan nahi hai" puts swelling in `absent`, not `present`.
 */
function findConcepts(tokens, concepts) {
  const present = [];
  const absent = [];
  const spans = [];
  for (const c of concepts) {
    let hit = null;
    for (const p of c.folded) {
      const s = findPhrase(tokens, p);
      if (s.length) { hit = { span: s[0], phraseHasNeg: p.split(' ').some((w) => NEG.has(w)) }; break; }
    }
    if (!hit) continue;
    spans.push(hit.span);
    if (!hit.phraseHasNeg && isNegated(tokens, hit.span[0], hit.span[1])) absent.push(c.id);
    else present.push(c.id);
  }
  return { present, absent, spans };
}

function nearestNumberAfter(tokens, idx, maxDist = 3) {
  for (let k = idx; k < Math.min(tokens.length, idx + maxDist + 1); k++) {
    if (isNum(tokens[k])) return { value: Number(tokens[k]), index: k };
  }
  return null;
}

function indicesOf(tokens, words) {
  const out = [];
  tokens.forEach((t, i) => {
    if (words.some((w) => !w.includes(' ') && (t === w))) out.push(i);
  });
  for (const w of words.filter((x) => x.includes(' '))) {
    for (const [s] of findPhrase(tokens, w)) out.push(s);
  }
  return out.sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// Field extractors
// ---------------------------------------------------------------------------

const BP_SEP = new Set(G.bpSep);
const WEAK_SEP = new Set(['aur', 'and']);

function extractBP(tokens) {
  const bpIdx = indicesOf(tokens, G.bp);
  const nearBp = (i) => bpIdx.some((b) => i - b >= 0 && i - b <= 4);

  for (let i = 0; i < tokens.length; i++) {
    if (!isNum(tokens[i])) continue;
    const a = Number(tokens[i]);
    // Patterns: "140 by 90", "140 / 90", "140 bata 90", "bp 140 90"
    let b = null;
    let sep = null;
    if (BP_SEP.has(tokens[i + 1]) && isNum(tokens[i + 2])) { sep = tokens[i + 1]; b = Number(tokens[i + 2]); }
    else if (isNum(tokens[i + 1]) && nearBp(i)) { sep = ' '; b = Number(tokens[i + 1]); }
    if (b === null) continue;
    if (WEAK_SEP.has(sep) && !nearBp(i)) continue;
    // Plausibility of shape: systolic is 2-3 digits and above diastolic
    if (a < 40 || a > 400 || b < 20 || b > 300) continue;
    const confidence = nearBp(i) ? 'high' : 'medium';
    if (a > 250 || a < 60 || b > 150 || b < 30 || b >= a) {
      return { value: null, raw: `${a}/${b}`, confidence: 'low', invalid: true };
    }
    return { value: { systolic: a, diastolic: b }, confidence };
  }
  // "BP 140" alone -> only half a reading; ask for the rest
  for (const b of bpIdx) {
    const n = nearestNumberAfter(tokens, b + 1, 2);
    if (n) return { value: null, raw: String(n.value), confidence: 'low', partial: true };
  }
  if (bpIdx.length) {
    const after = tokens.slice(bpIdx[0] + 1, bpIdx[0] + 4);
    if (after.some((t) => ['thik', 'normal', 'sahi', 'fine', 'ok', 'bariya', 'badhiya'].includes(t))) {
      return { value: null, note: 'normal', confidence: 'low', mentionedNormal: true };
    }
  }
  return null;
}

function extractMonth(tokens) {
  const monthIdx = indicesOf(tokens, G.month);
  for (const m of monthIdx) {
    // "7 mahina", "saatvaan mahina", "7 th month", "do mahine"
    for (let k = m - 1; k >= Math.max(0, m - 3); k--) {
      const t = tokens[k];
      if (t === 'th' || t === 'ka' || t === 'ki' || t === 'ke' || t === 'se') continue;
      if (isNum(t)) return { value: Number(t), index: k, confidence: 'high' };
      const o = ordinalValue(t);
      if (o) return { value: o, index: k, confidence: 'high' };
      break;
    }
    // "mahina 7" / "month 7"
    const n = nearestNumberAfter(tokens, m + 1, 1);
    if (n) return { value: n.value, index: n.index, confidence: 'medium' };
    // ordinal right after month word
    const o = ordinalValue(tokens[m + 1]);
    if (o) return { value: o, index: m + 1, confidence: 'medium' };
  }
  // ordinal without the month word: "saatvaan chal raha hai"
  for (let k = 0; k < tokens.length; k++) {
    const o = ordinalValue(tokens[k]);
    if (o && ['chal', 'chalu', 'lag'].includes(tokens[k + 1])) return { value: o, index: k, confidence: 'medium' };
  }
  return null;
}

function extractByKeyword(tokens, words, { units = [], maxDist = 3 } = {}) {
  for (const i of indicesOf(tokens, words)) {
    const n = nearestNumberAfter(tokens, i + 1, maxDist);
    if (n) return { value: n.value, confidence: 'high' };
  }
  if (units.length) {
    for (let i = 1; i < tokens.length; i++) {
      if (units.includes(tokens[i]) && isNum(tokens[i - 1])) return { value: Number(tokens[i - 1]), confidence: 'high' };
    }
  }
  return null;
}

// "38 degree bukhar", "101 fever": the number comes before the word
function extractTempBefore(tokens) {
  const DEGREE = new Set(['degree', 'degrees', 'digri', 'diggri', 'f', 'c', 'farenhait', 'fahrenheit', 'celsius'].map(foldWord));
  for (let i = 0; i < tokens.length; i++) {
    if (!isNum(tokens[i])) continue;
    const n1 = tokens[i + 1];
    if (DEGREE.has(n1) || G.temp.includes(n1)) {
      const v = Number(tokens[i]);
      if (v >= 35) return { value: v, confidence: 'high' };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Name matching
// ---------------------------------------------------------------------------

// Health words ("goli", "tika", "sujan"...) are never names, even if they
// sound close to one ("goli" ~ "Golu").
const VOCAB_WORDS = new Set(
  [
    ...G.medicines, ...G.vaccines, ...G.symptoms, ...G.questions,
  ].flatMap((c) => c.folded.flatMap((p) => p.split(' ')))
    .concat(G.pregnancy.flatMap((p) => p.split(' ')), G.child, G.month, G.bp, G.weight, G.hb, G.temp, G.weightUnits)
    .concat(['goli', 'dava', 'davai', 'tika', 'tike', 'injection', 'sui', 'drop', 'mahina', 'kilo', 'ghar']),
);

function prepBeneficiary(b) {
  const roman = normalize(b.name).tokens;
  const hindi = b.name_hi ? normalize(b.name_hi).tokens : [];
  const relation = b.relation_name ? normalize(b.relation_name).tokens : [];
  return { b, first: roman[0], rest: roman.slice(1), firstHi: hindi[0], restHi: hindi.slice(1), relationFirst: relation[0] };
}

function bestSim(tok, ...targets) {
  return Math.max(0, ...targets.filter(Boolean).map((t) => similarity(tok, t)));
}

/**
 * Score every beneficiary against the spoken tokens.
 * Returns { match, candidates, confidence } where candidates is non-empty when
 * two people fit equally well (e.g. "Meena" when there is a Meena Devi and a
 * Meena Kumari) so the app can ask "which one?".
 */
export function matchBeneficiary(tokens, beneficiaries) {
  if (!beneficiaries?.length) return { match: null, candidates: [], confidence: null };
  const usable = tokens.map((t) => (t.length >= 3 && !NON_NAME_WORDS.has(t) && !VOCAB_WORDS.has(t) && !isNum(t) ? t : null));
  const scored = [];

  for (const raw of beneficiaries) {
    const p = prepBeneficiary(raw);
    let firstScore = 0;
    let firstAt = -1;
    usable.forEach((t, i) => {
      if (!t) return;
      const s = bestSim(t, p.first, p.firstHi);
      if (s > firstScore) { firstScore = s; firstAt = i; }
    });
    const threshold = (p.first?.length ?? 0) <= 4 ? 0.74 : 0.7;
    if (firstScore < threshold) continue;

    // surname right after the first name ("Meena Devi" vs "Meena Kumari")
    let surname = 0;
    const next = tokens[firstAt + 1];
    if (next && (p.rest.length || p.restHi.length)) surname = bestSim(next, p.rest[0], p.restHi[0]);
    // husband's / mother's name anywhere ("Ramu ki patni")
    let relation = 0;
    if (p.relationFirst) {
      usable.forEach((t, i) => {
        if (t && i !== firstAt) relation = Math.max(relation, similarity(t, p.relationFirst));
      });
    }
    const score = firstScore + (surname >= 0.8 ? 0.5 : 0) + (relation >= 0.8 ? 0.6 : 0);
    scored.push({ b: raw, score, firstScore, surname: surname >= 0.8, relation: relation >= 0.8, tokenIndex: firstAt });
  }

  if (!scored.length) return { match: null, candidates: [], confidence: null };
  scored.sort((x, y) => y.score - x.score);
  const [top, second] = scored;
  if (second && top.score - second.score < 0.3) {
    return { match: null, candidates: scored.slice(0, 3).map((s) => s.b), confidence: 'low', tokenIndex: top.tokenIndex };
  }
  const confidence = top.firstScore >= 0.95 ? 'high' : top.firstScore >= 0.82 ? 'medium' : 'low';
  return { match: top.b, candidates: [], confidence, score: Number(top.score.toFixed(2)), tokenIndex: top.tokenIndex };
}

// ---------------------------------------------------------------------------
// Intent
// ---------------------------------------------------------------------------

function detectIntent(tokens) {
  const short = tokens.length <= 4;
  if (short && anyPhrase(tokens, G.no) && !anyPhrase(tokens, ['thik', 'sahi hai'])) return { type: 'confirm_no' };
  if (short && anyPhrase(tokens, G.yes)) return { type: 'confirm_yes' };
  for (const q of G.questions) {
    if (q.folded.some((p) => findPhrase(tokens, p).length)) return { type: 'question', question: q.id };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

const RANGES = {
  pregnancy_month: [1, 10],
  child_age_months: [0, 60],
  weight_kg: [0.5, 150],
  hb: [3, 20],
  temperature_f: [93, 108],
};

const ASK_AGAIN_HI = {
  bp: 'बीपी कितना था? ऊपर वाला और नीचे वाला दोनों बताइए।',
  pregnancy_month: 'कौन सा महीना चल रहा है?',
  weight_kg: 'वज़न कितना था?',
  hb: 'एचबी कितना था?',
  temperature_f: 'बुखार कितना था?',
  child_age_months: 'बच्चा कितने महीने का है?',
};

const ASK_AGAIN_EN = {
  bp: 'What was the BP? Tell me both the upper and lower numbers.',
  pregnancy_month: 'Which month of pregnancy is it?',
  weight_kg: 'What was the weight?',
  hb: 'What was the Hb?',
  temperature_f: 'What was the temperature?',
  child_age_months: 'How many months old is the baby?',
};

/** English version of a warning, built from its code (the Hindi one is set inline). */
function englishMessage(w, result) {
  const label = { bp: 'BP', pregnancy_month: 'month', weight_kg: 'weight', hb: 'Hb', temperature_f: 'temperature', child_age_months: 'age' }[w.field];
  switch (w.code) {
    case 'empty': return "I couldn't hear clearly. Please say it again.";
    case 'out_of_range': return `${label ? label + ' ' : ''}${w.heard} doesn't look right. ${ASK_AGAIN_EN[w.field] ?? ''}`.trim();
    case 'partial': return `I heard BP ${w.heard}. ${ASK_AGAIN_EN.bp}`;
    case 'not_found': return 'Whose house did you visit? Please say the name again.';
    case 'ambiguous': return `${result.candidates.slice(0, 2).map((c) => c.name).join(' or ')}?`;
    default: return w.message_hi;
  }
}

function field(value, confidence, extra = {}) {
  return { value, confidence, ...extra };
}

/**
 * Parse one utterance.
 * @param {string} raw transcript (Devanagari, Roman or mixed)
 * @param {{ beneficiaries?: object[] }} ctx
 */
export function parseUtterance(raw, ctx = {}) {
  const { tokens: folded } = normalize(raw);
  const tokens = wordsToNumbers(folded);
  const result = {
    engine: 'builtin',
    raw: String(raw ?? ''),
    normalized: tokens.join(' '),
    intent: 'unknown',
    question: null,
    beneficiary: null,
    candidates: [],
    fields: {},
    warnings: [],
  };

  if (!tokens.length) {
    result.warnings.push({ field: null, code: 'empty', message_hi: 'आवाज़ साफ़ नहीं आई, फिर से बोलिए।' });
    return withEnglish(result);
  }

  const intent = detectIntent(tokens);
  if (intent) {
    result.intent = intent.type;
    result.question = intent.question ?? null;
  }

  // Who was visited
  const who = matchBeneficiary(folded, ctx.beneficiaries || []);
  if (who.match) result.beneficiary = { id: who.match.id, name: who.match.name, confidence: who.confidence, score: who.score };
  result.candidates = who.candidates.map((b) => ({ id: b.id, name: b.name, name_hi: b.name_hi, relation_name: b.relation_name, type: b.type }));
  const person = who.match || null;

  // Keywords
  const saysPregnant = anyPhrase(tokens, G.pregnancy);
  const saysChild = anyPhrase(tokens, G.child);

  const meds = findConcepts(tokens, G.medicines);
  const vax = findConcepts(tokens, G.vaccines);
  const sym = findConcepts(tokens, G.symptoms);

  // Visit type
  let visitType = null;
  if (person?.type === 'pregnant' || saysPregnant) visitType = 'pregnancy';
  else if (person?.type === 'child') visitType = 'child';
  else if (saysChild || vax.present.some((v) => v !== 'td')) visitType = 'child';
  else if (person) visitType = 'other';
  if (visitType) result.fields.visit_type = field(visitType, person ? 'high' : 'medium');

  // Numbers
  const bp = extractBP(tokens);
  if (bp) {
    if (bp.value) result.fields.bp = field(bp.value, bp.confidence);
    else if (bp.invalid) result.warnings.push({ field: 'bp', code: 'out_of_range', heard: bp.raw, message_hi: `बीपी ${bp.raw} सही नहीं लगता। ${ASK_AGAIN_HI.bp}` });
    else if (bp.partial) result.warnings.push({ field: 'bp', code: 'partial', heard: bp.raw, message_hi: `बीपी ${bp.raw} सुना। ${ASK_AGAIN_HI.bp}` });
    else if (bp.mentionedNormal) result.fields.bp_note = field('normal', 'medium');
  }

  const month = extractMonth(tokens);
  if (month) {
    const isChildAge = visitType === 'child' || (saysChild && !saysPregnant && person?.type !== 'pregnant');
    const key = isChildAge ? 'child_age_months' : 'pregnancy_month';
    const [lo, hi] = RANGES[key];
    if (month.value < lo || month.value > hi) {
      result.warnings.push({ field: key, code: 'out_of_range', heard: String(month.value), message_hi: `${month.value} महीना सही नहीं लगता। ${ASK_AGAIN_HI[key]}` });
    } else {
      result.fields[key] = field(month.value, month.confidence);
      if (!isChildAge && !result.fields.visit_type) result.fields.visit_type = field('pregnancy', 'medium');
    }
  }

  const checks = [
    ['weight_kg', extractByKeyword(tokens, G.weight, { units: G.weightUnits })],
    ['hb', extractByKeyword(tokens, G.hb, { maxDist: 2 })],
    ['temperature_f', extractByKeyword(tokens, G.temp, { maxDist: 3 }) || extractTempBefore(tokens)],
  ];
  for (const [key, got] of checks) {
    if (!got) continue;
    let v = got.value;
    if (key === 'temperature_f' && v >= 35 && v <= 42) v = Math.round((v * 9) / 5 + 32); // Celsius said aloud
    const [lo, hi] = RANGES[key];
    if (v < lo || v > hi) {
      // a stray number near "bukhar" (e.g. "2 din se bukhar") is not a temperature
      if (key === 'temperature_f' && v < 20) continue;
      result.warnings.push({ field: key, code: 'out_of_range', heard: String(v), message_hi: `${v} सही नहीं लगता। ${ASK_AGAIN_HI[key]}` });
    } else {
      result.fields[key] = field(v, got.confidence);
    }
  }

  // "dava di" / "medicine given" without naming it: still record that medicine was given
  if (!meds.present.length && anyPhrase(tokens, G.genericMedicine)) meds.present.push('medicine_general');
  if (meds.present.length) result.fields.medicines = field(meds.present, 'high');

  // Referral: a place (PHC / CHC / hospital) together with "bheja / refer / recommended"
  const place = findConcepts(tokens, G.referralPlaces).present[0];
  if (place && anyPhrase(tokens, G.referralVerbs)) result.fields.referred_to = field(place, 'high');
  if (meds.absent.length) result.fields.medicines_not_given = field(meds.absent, 'medium');
  if (vax.present.length) result.fields.vaccines = field(vax.present, 'high');
  // "bukhar 101" is a temperature reading; still a symptom, so keep both
  if (sym.present.length) result.fields.symptoms = field(sym.present, 'high');
  if (sym.absent.length) result.fields.symptoms_absent = field(sym.absent, 'medium');

  // Intent if nothing else decided it
  const hasClinical = Object.keys(result.fields).some((k) => k !== 'visit_type');
  // "nahi, 130 by 80" is a correction, not a plain "no"
  if (result.intent === 'confirm_no' && hasClinical) result.correction = true;
  if (result.intent === 'unknown' || ((result.intent === 'confirm_yes' || result.intent === 'confirm_no') && hasClinical)) {
    if (hasClinical || result.beneficiary || result.candidates.length) result.intent = 'visit';
  }

  // Ask-again hints for a visit
  if (result.intent === 'visit') {
    if (!result.beneficiary && !result.candidates.length) {
      result.warnings.push({ field: 'beneficiary', code: 'not_found', message_hi: 'किसके घर गई थीं? नाम फिर से बताइए।' });
    }
    if (result.candidates.length) {
      const names = result.candidates.slice(0, 2).map((c) => c.name_hi || c.name).join(' या ');
      result.warnings.push({ field: 'beneficiary', code: 'ambiguous', message_hi: `${names}?` });
    }
  }

  return withEnglish(result);
}

function withEnglish(result) {
  for (const w of result.warnings) w.message_en = englishMessage(w, result);
  return result;
}

export { ASK_AGAIN_HI, ASK_AGAIN_EN };
