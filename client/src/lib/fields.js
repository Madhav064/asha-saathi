// Display metadata for visit fields: Hindi label, small English hint,
// how to format the value, and how to ask for it again by voice.

import { labelHi } from '@shared/glossary.js';

export const FIELD_ORDER = [
  'visit_type', 'pregnancy_month', 'child_age_months', 'bp', 'bp_note', 'weight_kg', 'hb', 'temperature_f',
  'medicines', 'medicines_not_given', 'vaccines', 'symptoms', 'symptoms_absent',
];

const VISIT_TYPE_HI = { pregnancy: 'गर्भावस्था जाँच', child: 'बच्चे की जाँच', other: 'सामान्य विज़िट' };

export const FIELD_META = {
  visit_type: { hi: 'विज़िट', en: 'Visit type', fmt: (v) => VISIT_TYPE_HI[v] || v },
  pregnancy_month: { hi: 'गर्भ का महीना', en: 'Pregnancy month', fmt: (v) => `${v}वाँ महीना`, editable: 'number' },
  child_age_months: { hi: 'उम्र', en: 'Age (months)', fmt: (v) => `${v} महीने`, editable: 'number' },
  bp: { hi: 'बीपी', en: 'Blood pressure', fmt: (v) => (v?.systolic ? `${v.systolic} / ${v.diastolic}` : '—'), editable: 'bp' },
  bp_note: { hi: 'बीपी', en: 'Blood pressure', fmt: () => 'ठीक (नंबर नहीं बताया)' },
  weight_kg: { hi: 'वज़न', en: 'Weight', fmt: (v) => `${v} किलो`, editable: 'number' },
  hb: { hi: 'एचबी', en: 'Haemoglobin', fmt: (v) => `${v} g/dL`, editable: 'number' },
  temperature_f: { hi: 'बुखार', en: 'Temperature', fmt: (v) => `${v}°F`, editable: 'number' },
  medicines: { hi: 'दवा दी', en: 'Medicines given', list: true },
  medicines_not_given: { hi: 'दवा नहीं दी', en: 'Not given', list: true },
  vaccines: { hi: 'टीके लगे', en: 'Vaccines', list: true },
  symptoms: { hi: 'लक्षण', en: 'Symptoms', list: true },
  symptoms_absent: { hi: 'नहीं हैं', en: 'Absent', list: true },
};

// Fields that can be asked again by voice. The prefix/suffix turns a bare
// answer ("140 by 90", "saat") into a sentence the parser understands.
export const ASK_FIELD = {
  bp: { prefix: 'bp ', question: 'बीपी कितना था? ऊपर वाला और नीचे वाला दोनों बताइए।' },
  pregnancy_month: { suffix: ' mahina', question: 'कौन सा महीना चल रहा है?' },
  child_age_months: { suffix: ' mahine', question: 'बच्चा कितने महीने का है?' },
  weight_kg: { prefix: 'vajan ', question: 'वज़न कितना था?' },
  hb: { prefix: 'hb ', question: 'एचबी कितना था?' },
  temperature_f: { prefix: 'bukhar ', question: 'बुखार कितना था?' },
};

export function formatValue(key, value) {
  const meta = FIELD_META[key];
  if (!meta) return String(value);
  if (meta.list) return (value || []).map(labelHi).join(', ');
  return meta.fmt ? meta.fmt(value) : String(value);
}

export const TYPE_BADGE = {
  pregnant: { hi: 'गर्भवती', cls: 'bg-rose-100 text-rose-800' },
  child: { hi: 'बच्चा', cls: 'bg-sky-100 text-sky-800' },
  other: { hi: 'अन्य', cls: 'bg-stone-200 text-stone-700' },
};

export function personSubtitle(p) {
  if (!p) return '';
  const rel = { husband: 'पति', mother: 'माँ', father: 'पिता' }[p.relation] || '';
  const bits = [];
  if (p.relation_name_hi || p.relation_name) bits.push(`${rel} ${p.relation_name_hi || p.relation_name}`.trim());
  if (p.type === 'pregnant' && p.pregnancy_month) bits.push(`${p.pregnancy_month}वाँ महीना`);
  if (p.type === 'child' && p.age_months !== null && p.age_months !== undefined) bits.push(`${p.age_months} महीने`);
  if (p.type === 'other' && p.age) bits.push(`${p.age} साल`);
  return bits.join(' · ');
}
