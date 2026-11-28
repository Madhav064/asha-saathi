// Danger-sign checks run on every visit before it is saved.
//
// Simplified from the danger signs ASHAs are trained on (pregnancy, newborn
// and child care). They are ADVISORY ONLY: they tell the ASHA to refer, they
// never diagnose. Thresholds are deliberately conservative for a prototype.
//
// Each result: { id, level: 'urgent' | 'warning', hi, en, action }
//   action: 'ambulance' (call 108 now) | 'phc_today' | 'anm_soon' | 'ors'

const ACTIONS = {
  ambulance: { hi: 'तुरंत 108 एम्बुलेंस बुलाएँ और अस्पताल भेजें।', en: 'Call the 108 ambulance now and send her to hospital.' },
  phc_today: { hi: 'आज ही PHC भेजें।', en: 'Refer to the PHC today.' },
  anm_soon: { hi: 'जल्दी ANM को दिखाएँ और दोबारा जाँच करें।', en: 'Show to the ANM soon and check again.' },
  ors: { hi: 'ORS और ज़िंक दें, पानी की कमी पर नज़र रखें।', en: 'Give ORS and zinc, and watch for dehydration.' },
};

const ACTION_RANK = { ambulance: 3, phc_today: 2, anm_soon: 1, ors: 0 };

function val(fields, k) {
  const f = fields?.[k];
  return f && typeof f === 'object' && 'value' in f ? f.value : f;
}

/**
 * @param {object} fields  visit fields ({ key: { value } } or plain)
 * @param {object} person  { type: 'pregnant'|'child'|'other', age_months? }
 * @returns {Array} danger signs, most serious first
 */
export function checkDanger(fields, person) {
  const type = person?.type || (val(fields, 'visit_type') === 'pregnancy' ? 'pregnant' : val(fields, 'visit_type') === 'child' ? 'child' : 'other');
  const sym = new Set(val(fields, 'symptoms') || []);
  const bp = val(fields, 'bp');
  const sys = bp?.systolic ?? 0;
  const dia = bp?.diastolic ?? 0;
  const temp = val(fields, 'temperature_f');
  const hb = val(fields, 'hb');
  const ageMonths = val(fields, 'child_age_months') ?? person?.age_months ?? null;
  const out = [];
  const add = (id, level, hi, en, action) => out.push({ id, level, hi, en, action });

  // Signs that are an emergency for anyone
  if (sym.has('fits')) add('fits', 'urgent', 'दौरे / झटके', 'Fits / convulsions', 'ambulance');
  if (sym.has('breathing')) add('breathing', 'urgent', 'सांस लेने में तकलीफ', 'Difficulty breathing', 'phc_today');

  if (type === 'pregnant') {
    if (sym.has('bleeding')) add('bleeding', 'urgent', 'गर्भावस्था में खून आना', 'Bleeding in pregnancy', 'ambulance');
    const highBp = sys >= 140 || dia >= 90;
    const preEclampsia = highBp && (sym.has('headache') || sym.has('blurred_vision') || sym.has('swelling'));
    if (sys >= 160 || dia >= 110) add('bp_severe', 'urgent', `बहुत ज़्यादा बीपी (${sys}/${dia})`, `Very high BP (${sys}/${dia})`, 'phc_today');
    else if (preEclampsia) add('pre_eclampsia', 'urgent', `बीपी ज़्यादा (${sys}/${dia}) और ${sym.has('blurred_vision') ? 'धुंधला दिखना' : sym.has('headache') ? 'सिर दर्द' : 'सूजन'}`, `High BP (${sys}/${dia}) with ${sym.has('blurred_vision') ? 'blurred vision' : sym.has('headache') ? 'headache' : 'swelling'}`, 'phc_today');
    else if (highBp) add('bp_high', 'warning', `बीपी ज़्यादा (${sys}/${dia})`, `High BP (${sys}/${dia})`, 'anm_soon');
    if (sym.has('reduced_movement')) add('reduced_movement', 'urgent', 'बच्चे का कम हिलना', 'Baby moving less', 'phc_today');
    if (sym.has('abdominal_pain')) add('abdominal_pain', 'urgent', 'तेज़ पेट दर्द', 'Severe abdominal pain', 'phc_today');
    if (hb && hb < 7) add('anaemia_severe', 'urgent', `गंभीर खून की कमी (एचबी ${hb})`, `Severe anaemia (Hb ${hb})`, 'phc_today');
    else if (hb && hb < 11) add('anaemia', 'warning', `खून की कमी (एचबी ${hb})`, `Anaemia (Hb ${hb})`, 'anm_soon');
    else if (sym.has('anaemia')) add('anaemia', 'warning', 'खून की कमी', 'Anaemia', 'anm_soon');
    if (temp && temp >= 100.4) add('fever', 'warning', `बुखार (${temp}°F)`, `Fever (${temp}°F)`, 'anm_soon');
    else if (sym.has('fever')) add('fever', 'warning', 'बुखार', 'Fever', 'anm_soon');
  } else if (type === 'child') {
    if (sym.has('not_feeding')) add('not_feeding', 'urgent', 'बच्चा दूध नहीं पी रहा', 'Baby not feeding', 'phc_today');
    const feverish = sym.has('fever') || (temp && temp >= 100.4);
    if (feverish && ageMonths !== null && ageMonths < 2) add('fever_newborn', 'urgent', 'छोटे बच्चे को बुखार', 'Fever in a young baby', 'phc_today');
    else if (temp && temp >= 102) add('fever_high', 'warning', `तेज़ बुखार (${temp}°F)`, `High fever (${temp}°F)`, 'anm_soon');
    if (sym.has('diarrhoea')) {
      if (sym.has('vomiting')) add('dehydration_risk', 'warning', 'दस्त और उल्टी', 'Diarrhoea with vomiting', 'phc_today');
      else add('diarrhoea', 'warning', 'दस्त', 'Diarrhoea', 'ors');
    }
    if (sym.has('bleeding')) add('bleeding', 'urgent', 'खून आना', 'Bleeding', 'phc_today');
  } else {
    if (sym.has('bleeding')) add('bleeding', 'urgent', 'खून आना', 'Bleeding', 'phc_today');
    if (sys >= 180 || dia >= 110) add('bp_severe', 'urgent', `बहुत ज़्यादा बीपी (${sys}/${dia})`, `Very high BP (${sys}/${dia})`, 'phc_today');
    else if (sys >= 140 || dia >= 90) add('bp_high', 'warning', `बीपी ज़्यादा (${sys}/${dia})`, `High BP (${sys}/${dia})`, 'anm_soon');
    if (temp && temp >= 102) add('fever_high', 'warning', `तेज़ बुखार (${temp}°F)`, `High fever (${temp}°F)`, 'anm_soon');
  }

  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'urgent' ? -1 : 1));
}

/** The single most important thing to do, given the danger signs. */
export function topAction(dangers) {
  if (!dangers?.length) return null;
  return dangers.map((d) => d.action).sort((a, b) => ACTION_RANK[b] - ACTION_RANK[a])[0];
}

/** One sentence to speak: "ध्यान दें: मीना देवी — बीपी ज़्यादा और सिर दर्द। आज ही PHC भेजें।" */
export function dangerSentence(dangers, personName, lang = 'hi') {
  if (!dangers?.length) return '';
  const signs = dangers.slice(0, 2).map((d) => d[lang]).join(lang === 'hi' ? ', ' : ', ');
  const action = ACTIONS[topAction(dangers)][lang];
  return lang === 'hi'
    ? `ध्यान दें: ${personName ? personName + ', ' : ''}${signs}। ${action}`
    : `Attention: ${personName ? personName + ', ' : ''}${signs}. ${action}`;
}

export function actionText(action, lang = 'hi') {
  return ACTIONS[action]?.[lang] ?? '';
}
