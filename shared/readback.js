// Builds the Hindi sentence the app speaks back before saving, e.g.
// "मीना देवी, सातवाँ महीना, बीपी 140 बटा 90, आयरन की गोली दी, पैरों/चेहरे पर सूजन। सही है?"

import { labelHi } from './glossary.js';

const ORDINAL_HI = ['', 'पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पाँचवाँ', 'छठा', 'सातवाँ', 'आठवाँ', 'नौवाँ', 'दसवाँ'];

const list = (ids) => ids.map(labelHi).join(', ');

/**
 * @param {object} fields  parsed fields ({ key: { value } } or plain values)
 * @param {object} person  beneficiary ({ name, name_hi })
 * @param {{ question?: boolean }} opts
 */
export function buildReadback(fields, person, { question = true } = {}) {
  const v = (k) => (fields[k] && typeof fields[k] === 'object' && 'value' in fields[k] ? fields[k].value : fields[k]);
  const parts = [];
  if (person) parts.push(person.name_hi || person.name);

  const month = v('pregnancy_month');
  if (month) parts.push(`${ORDINAL_HI[month] || month + 'वाँ'} महीना`);
  const age = v('child_age_months');
  if (age !== undefined && age !== null) parts.push(`${age} महीने का बच्चा`);

  const bp = v('bp');
  if (bp?.systolic) parts.push(`बीपी ${bp.systolic} बटा ${bp.diastolic}`);
  else if (v('bp_note') === 'normal') parts.push('बीपी ठीक');

  if (v('weight_kg')) parts.push(`वज़न ${v('weight_kg')} किलो`);
  if (v('hb')) parts.push(`एचबी ${v('hb')}`);
  if (v('temperature_f')) parts.push(`बुखार ${v('temperature_f')} डिग्री`);

  const meds = v('medicines');
  if (meds?.length) parts.push(`${list(meds)} दी`);
  const notGiven = v('medicines_not_given');
  if (notGiven?.length) parts.push(`${list(notGiven)} नहीं दी`);
  const vax = v('vaccines');
  if (vax?.length) parts.push(`${list(vax)} लगाया`);
  const sym = v('symptoms');
  if (sym?.length) parts.push(list(sym));
  const absent = v('symptoms_absent');
  if (absent?.length) parts.push(`${list(absent)} नहीं`);

  if (!parts.length) return question ? 'कुछ समझ नहीं आया। फिर से बोलिए।' : '';
  return parts.join(', ') + (question ? '। सही है?' : '।');
}
