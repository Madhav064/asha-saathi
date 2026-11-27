// Merging a spoken correction into the visit card (used during read-back).
// Kept free of React so it can be unit-tested.

import { normalize } from './normalize.js';
import { similarity } from './fuzzy.js';

export const VISIT_TYPE_FOR = { pregnant: 'pregnancy', child: 'child', other: 'other' };
const LIST_FIELDS = ['medicines', 'medicines_not_given', 'vaccines', 'symptoms', 'symptoms_absent'];
const OPPOSITE = { symptoms: 'symptoms_absent', symptoms_absent: 'symptoms', medicines: 'medicines_not_given', medicines_not_given: 'medicines' };

/**
 * Merge what was said during the read-back into the draft.
 * Numbers replace the old value; lists are added to (and an item moves from
 * "present" to "absent" if she now says it is not there). Returns null if
 * nothing in the answer changes the card.
 */
export function applyCorrection(draft, r, findPerson) {
  const { visit_type: _vt, ...said } = r.fields || {};
  let person = draft.person;
  if (r.beneficiary && r.beneficiary.id !== draft.person?.id && r.beneficiary.confidence !== 'low') {
    person = findPerson(r.beneficiary.id) || person;
  }
  if (!Object.keys(said).length && person === draft.person) return null;

  const fields = { ...draft.fields };
  for (const [k, f] of Object.entries(said)) {
    if (LIST_FIELDS.includes(k)) {
      const merged = [...new Set([...(fields[k]?.value || []), ...f.value])];
      fields[k] = { ...f, value: merged };
      const opp = OPPOSITE[k];
      if (fields[opp]) {
        const rest = fields[opp].value.filter((x) => !f.value.includes(x));
        if (rest.length) fields[opp] = { ...fields[opp], value: rest };
        else delete fields[opp];
      }
    } else {
      fields[k] = { ...f, confidence: 'high', corrected: true };
    }
  }
  if (person !== draft.person) fields.visit_type = { value: VISIT_TYPE_FOR[person.type] || 'other', confidence: 'high' };
  const correctedKeys = new Set(Object.keys(said));
  return {
    ...draft,
    person,
    fields,
    warnings: (draft.warnings || []).filter((w) => !correctedKeys.has(w.field)),
    invalidFields: (draft.invalidFields || []).filter((k) => !correctedKeys.has(k)),
  };
}

/**
 * Answer to "Meena Devi or Meena Kumari?": the ASHA may say only the part
 * that differs ("Kumari", "Devi wali") or the husband's name ("Dinesh wali").
 * Returns the one candidate the answer points to, or null.
 */
export function pickCandidate(answer, candidates) {
  const said = normalize(answer).tokens.filter((t) => t.length >= 3);
  if (!said.length || !candidates?.length) return null;
  const scores = candidates.map((c) => {
    // only the words that tell candidates apart count; the shared first name doesn't
    const words = [c.name, c.name_hi, c.relation_name, c.relation_name_hi]
      .filter(Boolean)
      .flatMap((s) => normalize(s).tokens)
      .filter((w) => w.length >= 3);
    const shared = (w) => candidates.every((o) => [o.name, o.name_hi].filter(Boolean)
      .flatMap((s) => normalize(s).tokens).some((x) => similarity(x, w) >= 0.85));
    const distinct = words.filter((w) => !shared(w));
    return Math.max(0, ...said.flatMap((t) => distinct.map((w) => similarity(t, w))));
  });
  const best = Math.max(...scores);
  if (best < 0.8) return null;
  const winners = candidates.filter((_, i) => scores[i] === best);
  return winners.length === 1 ? winners[0] : null;
}
