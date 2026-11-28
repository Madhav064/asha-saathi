// Answers to the questions an ASHA can ask by voice:
//   "is hafte kiska teeka baaki hai?"  -> vaccines_due
//   "is mahine mera incentive kitna bana?" -> incentive
//   "Meena Devi ka record batao"       -> record
//   "high risk kaun hai?"              -> high_risk
// Pure functions over plain data, so the phone can answer the first and last
// even when it is offline.

import { labelHi, labelEn } from './glossary.js';
import { dueVaccines, splitDose } from './vaccines.js';
import { buildReadback } from './readback.js';

const nameOf = (p, lang) => (lang === 'hi' ? p.name_hi || p.name : p.name);
const label = (id, lang) => (lang === 'hi' ? labelHi(id) : labelEn(id));

export function vaccineLabel(id, lang = 'hi') {
  const { base, dose } = splitDose(id);
  const name = label(base, lang).replace(/\s*\(.*\)$/, '');
  if (!dose) return name;
  const booster = lang === 'hi' ? 'बूस्टर' : 'booster';
  return dose.startsWith('b') ? `${name} ${booster}` : `${name}-${dose}`;
}

function listWords(items, lang) {
  if (items.length <= 1) return items.join('');
  const and = lang === 'hi' ? ' और ' : ' and ';
  return items.slice(0, -1).join(', ') + and + items[items.length - 1];
}

// Placeholder rates for the prototype (real rates differ by state and change)
export const INCENTIVE_RATES = { pregnancy: 100, child_vaccination: 50, referral: 50, other: 0 };

export function answerVaccinesDue(people, lang = 'hi', now = Date.now()) {
  const kids = people
    .filter((p) => p.type === 'child')
    .map((p) => ({ p, due: dueVaccines(p, { now }) }))
    .filter((x) => x.due.length);
  const items = kids.map(({ p, due }) => ({
    id: p.id,
    title: nameOf(p, lang),
    detail: due.map((d) => vaccineLabel(d.id, lang)).join(', '),
    tone: due.some((d) => d.overdueDays > 7) ? 'warn' : 'info',
    note: due.some((d) => d.overdueDays > 7) ? (lang === 'hi' ? 'देरी हो चुकी' : 'overdue') : (lang === 'hi' ? 'इस हफ़्ते' : 'this week'),
  }));
  const names = listWords(kids.map(({ p }) => nameOf(p, lang)), lang);
  const speech = !kids.length
    ? (lang === 'hi' ? 'इस हफ़्ते किसी बच्चे का टीका बाकी नहीं है।' : 'No child has a vaccine due this week.')
    : (lang === 'hi' ? (kids.length === 1 ? `${names} का टीका बाकी है।` : `${kids.length} बच्चों के टीके बाकी हैं: ${names}।`) : `${kids.length} ${kids.length === 1 ? 'child has' : 'children have'} vaccines due: ${names}.`);
  return { id: 'vaccines_due', title: lang === 'hi' ? 'इस हफ़्ते के टीके' : 'Vaccines due this week', speech, items };
}

export function answerHighRisk(people, lang = 'hi') {
  const risky = people.filter((p) => p.high_risk);
  const items = risky.map((p) => ({ id: p.id, title: nameOf(p, lang), detail: p.risk_reason?.[lang] || '', tone: 'error' }));
  const names = listWords(risky.map((p) => nameOf(p, lang)), lang);
  const speech = !risky.length
    ? (lang === 'hi' ? 'अभी कोई हाई रिस्क नहीं है।' : 'Nobody is marked high risk right now.')
    : (lang === 'hi' ? (risky.length === 1 ? `${names} हाई रिस्क हैं।` : `${risky.length} लोग हाई रिस्क हैं: ${names}।`) : `${risky.length} ${risky.length === 1 ? 'person is' : 'people are'} high risk: ${names}.`);
  return { id: 'high_risk', title: lang === 'hi' ? 'हाई रिस्क' : 'High risk', speech, items };
}

/** visits: this month's visits with { visit_type, fields } */
export function answerIncentive(visits, lang = 'hi') {
  const counts = { pregnancy: 0, child_vaccination: 0, referral: 0 };
  for (const v of visits) {
    const f = v.fields || {};
    if (v.visit_type === 'pregnancy') counts.pregnancy++;
    if ((f.vaccines?.value || []).length) counts.child_vaccination++;
    if (f.referred_to?.value) counts.referral++;
  }
  const total = Object.entries(counts).reduce((s, [k, n]) => s + n * INCENTIVE_RATES[k], 0);
  const L = lang === 'hi'
    ? { pregnancy: 'गर्भावस्था जाँच', child_vaccination: 'टीकाकरण', referral: 'रेफ़रल' }
    : { pregnancy: 'Pregnancy check-ups', child_vaccination: 'Vaccinations', referral: 'Referrals' };
  const items = Object.entries(counts).map(([k, n]) => ({
    id: k, title: L[k], detail: `${n} × ₹${INCENTIVE_RATES[k]} = ₹${n * INCENTIVE_RATES[k]}`, tone: 'info',
  }));
  const speech = lang === 'hi'
    ? `इस महीने ${visits.length} विज़िट हुईं। अनुमानित इंसेंटिव ${total} रुपये।`
    : `${visits.length} visit${visits.length === 1 ? '' : 's'} this month. Estimated incentive ${total} rupees.`;
  return {
    id: 'incentive', title: lang === 'hi' ? 'इस महीने का इंसेंटिव' : "This month's incentive", speech, items, total,
    footnote: lang === 'hi' ? 'अनुमान: प्रोटोटाइप की उदाहरण दरें, सरकारी दरें नहीं।' : 'Estimate using example rates, not official ones.',
  };
}

/** person: beneficiary with .visits (newest first) */
export function answerRecord(person, lang = 'hi') {
  if (!person) {
    return { id: 'record', title: lang === 'hi' ? 'रिकॉर्ड' : 'Record', speech: lang === 'hi' ? 'किसका रिकॉर्ड? नाम के साथ पूछिए।' : 'Whose record? Ask with the name.', items: [] };
  }
  const last = (person.visits || []).slice(0, 3);
  const items = last.map((v) => ({ id: v.id, title: v.visited_at?.slice(0, 10) || '', detail: buildReadback(v.fields, null, { question: false, lang }), tone: v.danger?.length ? 'warn' : 'info' }));
  const name = nameOf(person, lang);
  const speech = !last.length
    ? (lang === 'hi' ? `${name} की अभी कोई विज़िट दर्ज नहीं है।` : `No visits recorded for ${name} yet.`)
    : (lang === 'hi' ? `${name} की पिछली विज़िट: ${items[0].detail}` : `${name}'s last visit: ${items[0].detail}`);
  return { id: 'record', title: name, speech, items, personId: person.id };
}
