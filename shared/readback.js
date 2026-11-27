// Builds the sentence the app speaks back before saving.
//   hi: "मीना देवी, सातवाँ महीना, बीपी 140 बटा 90, आयरन की गोली दी, पैरों/चेहरे पर सूजन। सही है?"
//   en: "Meena Devi, 7th month, BP 140 over 90, Iron (IFA) tablets given, Swelling (feet/face). Is that right?"

import { labelHi, labelEn } from './glossary.js';

const ORDINAL_HI = ['', 'पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पाँचवाँ', 'छठा', 'सातवाँ', 'आठवाँ', 'नौवाँ', 'दसवाँ'];

function ordinalEn(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

const T = {
  hi: {
    label: labelHi,
    name: (p) => p.name_hi || p.name,
    month: (m) => `${ORDINAL_HI[m] || m + 'वाँ'} महीना`,
    age: (a) => `${a} महीने का बच्चा`,
    bp: (s, d) => `बीपी ${s} बटा ${d}`,
    bpNormal: 'बीपी ठीक',
    weight: (w) => `वज़न ${w} किलो`,
    hb: (h) => `एचबी ${h}`,
    temp: (t) => `बुखार ${t} डिग्री`,
    given: (l) => `${l} दी`,
    notGiven: (l) => `${l} नहीं दी`,
    vaccines: (l) => `${l} लगाया`,
    absent: (l) => `${l} नहीं`,
    referred: (p) => `${p} रेफ़र किया`,
    end: '।',
    ask: '। सही है?',
    nothing: 'कुछ समझ नहीं आया। फिर से बोलिए।',
  },
  en: {
    label: labelEn,
    name: (p) => p.name,
    month: (m) => `${ordinalEn(m)} month`,
    age: (a) => `${a} month old baby`,
    bp: (s, d) => `BP ${s} over ${d}`,
    bpNormal: 'BP normal',
    weight: (w) => `weight ${w} kg`,
    hb: (h) => `Hb ${h}`,
    temp: (t) => `temperature ${t} degrees`,
    given: (l) => `${l} given`,
    notGiven: (l) => `${l} not given`,
    vaccines: (l) => `${l} vaccine given`,
    absent: (l) => `no ${l.toLowerCase()}`,
    referred: (p) => `referred to ${p}`,
    end: '.',
    ask: '. Is that right?',
    nothing: "Sorry, I didn't understand. Please say it again.",
  },
};

/**
 * @param {object} fields  parsed fields ({ key: { value } } or plain values)
 * @param {object} person  beneficiary ({ name, name_hi })
 * @param {{ question?: boolean, lang?: 'hi'|'en' }} opts
 */
export function buildReadback(fields, person, { question = true, lang = 'hi' } = {}) {
  const t = T[lang] || T.hi;
  const list = (ids) => ids.map(t.label).join(', ');
  const v = (k) => (fields[k] && typeof fields[k] === 'object' && 'value' in fields[k] ? fields[k].value : fields[k]);
  const parts = [];
  if (person) parts.push(t.name(person));

  const month = v('pregnancy_month');
  if (month) parts.push(t.month(month));
  const age = v('child_age_months');
  if (age !== undefined && age !== null) parts.push(t.age(age));

  const bp = v('bp');
  if (bp?.systolic) parts.push(t.bp(bp.systolic, bp.diastolic));
  else if (v('bp_note') === 'normal') parts.push(t.bpNormal);

  if (v('weight_kg')) parts.push(t.weight(v('weight_kg')));
  if (v('hb')) parts.push(t.hb(v('hb')));
  if (v('temperature_f')) parts.push(t.temp(v('temperature_f')));

  const meds = v('medicines');
  if (meds?.length) parts.push(t.given(list(meds)));
  const notGiven = v('medicines_not_given');
  if (notGiven?.length) parts.push(t.notGiven(list(notGiven)));
  const vax = v('vaccines');
  if (vax?.length) parts.push(t.vaccines(list(vax)));
  const sym = v('symptoms');
  if (sym?.length) parts.push(list(sym));
  const absent = v('symptoms_absent');
  if (absent?.length) parts.push(t.absent(list(absent)));

  const ref = v('referred_to');
  if (ref) parts.push(t.referred(t.label(ref)));

  if (!parts.length) return question ? t.nothing : '';
  return parts.join(', ') + (question ? t.ask : t.end);
}
