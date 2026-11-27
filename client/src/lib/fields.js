// Display metadata for visit fields in Hindi and English: label, small
// hint in the other language, value format, and how to ask for it again.

import { labelHi, labelEn } from '@shared/glossary.js';

export const FIELD_ORDER = [
  'visit_type', 'pregnancy_month', 'child_age_months', 'bp', 'bp_note', 'weight_kg', 'hb', 'temperature_f',
  'medicines', 'medicines_not_given', 'vaccines', 'symptoms', 'symptoms_absent', 'referred_to',
];

const VISIT_TYPE = {
  hi: { pregnancy: 'गर्भावस्था जाँच', child: 'बच्चे की जाँच', other: 'सामान्य विज़िट' },
  en: { pregnancy: 'Pregnancy check-up', child: 'Child check-up', other: 'General visit' },
};

const monthsEn = (n) => `${n} month${n === 1 ? '' : 's'}`;
const ordinalEn = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export const FIELD_META = {
  visit_type: { hi: 'विज़िट', en: 'Visit type', fmt: { hi: (v) => VISIT_TYPE.hi[v] || v, en: (v) => VISIT_TYPE.en[v] || v } },
  pregnancy_month: { hi: 'गर्भ का महीना', en: 'Pregnancy month', editable: 'number', fmt: { hi: (v) => `${v}वाँ महीना`, en: (v) => `${ordinalEn(v)} month` } },
  child_age_months: { hi: 'उम्र', en: 'Age', editable: 'number', fmt: { hi: (v) => `${v} महीने`, en: (v) => monthsEn(v) } },
  bp: { hi: 'बीपी', en: 'Blood pressure', editable: 'bp', fmt: { hi: (v) => (v?.systolic ? `${v.systolic} / ${v.diastolic}` : '—'), en: (v) => (v?.systolic ? `${v.systolic} / ${v.diastolic}` : '—') } },
  bp_note: { hi: 'बीपी', en: 'Blood pressure', fmt: { hi: () => 'ठीक (नंबर नहीं बताया)', en: () => 'Normal (no number given)' } },
  weight_kg: { hi: 'वज़न', en: 'Weight', editable: 'number', fmt: { hi: (v) => `${v} किलो`, en: (v) => `${v} kg` } },
  hb: { hi: 'एचबी', en: 'Haemoglobin', editable: 'number', fmt: { hi: (v) => `${v} g/dL`, en: (v) => `${v} g/dL` } },
  temperature_f: { hi: 'बुखार', en: 'Temperature', editable: 'number', fmt: { hi: (v) => `${v}°F`, en: (v) => `${v}°F` } },
  medicines: { hi: 'दवा दी', en: 'Medicines given', list: true },
  medicines_not_given: { hi: 'दवा नहीं दी', en: 'Not given', list: true },
  vaccines: { hi: 'टीके लगे', en: 'Vaccines', list: true },
  symptoms: { hi: 'लक्षण', en: 'Symptoms', list: true },
  symptoms_absent: { hi: 'नहीं हैं', en: 'Absent', list: true },
  referred_to: { hi: 'रेफ़र किया', en: 'Referred to', fmt: { hi: (v) => labelHi(v), en: (v) => labelEn(v) } },
};

export function fieldLabel(key, lang) {
  const m = FIELD_META[key];
  if (!m) return { main: key, sub: '' };
  return lang === 'hi' ? { main: m.hi, sub: m.en } : { main: m.en, sub: m.hi };
}

export const conceptLabel = (id, lang) => (lang === 'en' ? labelEn(id) : labelHi(id));

// Fields that can be asked again by voice. The prefix/suffix turns a bare
// answer ("140 by 90", "saat") into a sentence the parser understands.
export const ASK_FIELD = {
  bp: { prefix: 'bp ', question: { hi: 'बीपी कितना था? ऊपर वाला और नीचे वाला दोनों बताइए।', en: 'What was the BP? Tell me both the upper and lower numbers.' } },
  pregnancy_month: { suffix: ' mahina', question: { hi: 'कौन सा महीना चल रहा है?', en: 'Which month of pregnancy is it?' } },
  child_age_months: { suffix: ' mahine', question: { hi: 'बच्चा कितने महीने का है?', en: 'How many months old is the baby?' } },
  weight_kg: { prefix: 'vajan ', question: { hi: 'वज़न कितना था?', en: 'What was the weight?' } },
  hb: { prefix: 'hb ', question: { hi: 'एचबी कितना था?', en: 'What was the Hb?' } },
  temperature_f: { prefix: 'bukhar ', question: { hi: 'बुखार कितना था?', en: 'What was the temperature?' } },
};

export function formatValue(key, value, lang = 'hi') {
  const meta = FIELD_META[key];
  if (!meta) return String(value);
  if (meta.list) return (value || []).map((id) => conceptLabel(id, lang)).join(', ');
  const f = meta.fmt?.[lang] || meta.fmt?.hi;
  return f ? f(value) : String(value);
}

export const TYPE_BADGE = {
  pregnant: { hi: 'गर्भवती', en: 'Pregnant', cls: 'bg-rose-100 text-rose-800' },
  child: { hi: 'बच्चा', en: 'Child', cls: 'bg-sky-100 text-sky-800' },
  other: { hi: 'अन्य', en: 'Other', cls: 'bg-stone-200 text-stone-700' },
};

const REL = {
  hi: { husband: 'पति', mother: 'माँ', father: 'पिता' },
  en: { husband: 'Husband', mother: 'Mother', father: 'Father' },
};

export function personSubtitle(p, lang = 'hi') {
  if (!p) return '';
  const rel = REL[lang]?.[p.relation] || '';
  const relName = lang === 'hi' ? p.relation_name_hi || p.relation_name : p.relation_name;
  const bits = [];
  if (relName) bits.push(`${rel} ${relName}`.trim());
  if (p.type === 'pregnant' && p.pregnancy_month) bits.push(lang === 'hi' ? `${p.pregnancy_month}वाँ महीना` : `${ordinalEn(p.pregnancy_month)} month`);
  if (p.type === 'child' && p.age_months !== null && p.age_months !== undefined) bits.push(lang === 'hi' ? `${p.age_months} महीने` : monthsEn(p.age_months));
  if (p.type === 'other' && p.age) bits.push(lang === 'hi' ? `${p.age} साल` : `${p.age} yrs`);
  return bits.join(' · ');
}
