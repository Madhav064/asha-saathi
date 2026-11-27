// Health vocabulary as ASHAs actually say it.
// Each concept lists Roman spellings, Hinglish forms and the shape that
// Devanagari takes after transliteration (e.g. "आयरन" -> "ayaran").
// Phrases are folded with foldWord() when loaded, so spelling variants such
// as "sujan"/"soojan" or "teeka"/"tika" do not need separate entries.

import { foldWord } from './normalize.js';

export const MEDICINES = [
  { id: 'ifa', hi: 'आयरन की गोली', en: 'Iron (IFA) tablets',
    phrases: ['iron', 'ayaran', 'airan', 'aayran', 'ifa', 'iron folic', 'lal goli', 'khoon ki goli', 'khun ki goli', 'iron tablet', 'iron ki goli'] },
  { id: 'calcium', hi: 'कैल्शियम की गोली', en: 'Calcium tablets',
    phrases: ['calcium', 'kailsiyam', 'kalsiyam', 'kelsiyam', 'calsium', 'safed goli'] },
  { id: 'folic', hi: 'फोलिक एसिड', en: 'Folic acid',
    phrases: ['folic', 'folik', 'folic acid', 'folik esid'] },
  { id: 'ors', hi: 'ओआरएस घोल', en: 'ORS',
    phrases: ['ors', 'oaares', 'o r s', 'jeevan rakshak ghol', 'ghol'] },
  { id: 'zinc', hi: 'ज़िंक की गोली', en: 'Zinc',
    phrases: ['zinc', 'jink', 'jinc', 'zink'] },
  { id: 'paracetamol', hi: 'बुखार की दवा', en: 'Paracetamol',
    phrases: ['paracetamol', 'pairasitamol', 'parasitamol', 'pcm', 'crocin', 'krosin', 'bukhar ki dava', 'bukhar ki goli'] },
  { id: 'albendazole', hi: 'पेट के कीड़े की दवा', en: 'Albendazole (deworming)',
    phrases: ['albendazole', 'albendajol', 'keede ki goli', 'kide ki goli', 'kide ki dava', 'pet ke kide', 'kirmi ki goli'] },
  { id: 'vitamin_a', hi: 'विटामिन ए', en: 'Vitamin A',
    phrases: ['vitamin a', 'vitamin e', 'vitamin ae', 'vitamin ki dava'] },
  { id: 'misoprostol', hi: 'मिसोप्रोस्टोल', en: 'Misoprostol',
    phrases: ['misoprostol', 'misoprostal'] },
  { id: 'tb_medicine', hi: 'टीबी की दवा', en: 'TB medicine (DOTS)',
    phrases: ['tb ki dava', 'tb ki goli', 'tibi ki dava', 'tibi ki goli', 'dots', 'tb medicine', 'tb ki davai'] },
  { id: 'diabetes_medicine', hi: 'शुगर की दवा', en: 'Diabetes medicine',
    phrases: ['sugar ki dava', 'sugar ki goli', 'shugar ki dava', 'sugar ki davai', 'metformin', 'diabetes ki dava', 'diabetes medicine'] },
  { id: 'bp_medicine', hi: 'बीपी की दवा', en: 'BP medicine',
    phrases: ['bp ki dava', 'bp ki goli', 'bipi ki dava', 'bipi ki goli', 'bp medicine', 'amlodipine'] },
];

export const VACCINES = [
  { id: 'td', hi: 'टीडी का टीका', en: 'Td (tetanus) injection', forPregnancy: true,
    phrases: ['td', 'tt', 'tidi', 'titi', 'tetanus', 'tetnes', 'tt ka tika', 'td ka tika', 'tt injection', 'td injection'] },
  { id: 'bcg', hi: 'बीसीजी', en: 'BCG', phrases: ['bcg', 'bisiji', 'b c g'] },
  { id: 'opv', hi: 'पोलियो ड्रॉप', en: 'OPV (polio drops)',
    phrases: ['polio', 'poliyo', 'opv', 'polio drop', 'polio ki dava', 'do bund', 'drops'] },
  { id: 'penta', hi: 'पेंटा', en: 'Pentavalent', phrases: ['penta', 'pentavalent', 'pentavelent', 'penta ka tika'] },
  { id: 'rota', hi: 'रोटा', en: 'Rotavirus', phrases: ['rota', 'rotavirus', 'rota virus', 'rvv'] },
  { id: 'pcv', hi: 'पीसीवी', en: 'PCV', phrases: ['pcv', 'pisivi', 'pneumococcal', 'nimoniya ka tika'] },
  { id: 'ipv', hi: 'आईपीवी', en: 'fIPV', phrases: ['ipv', 'fipv', 'aipivi'] },
  { id: 'mr', hi: 'खसरा (MR)', en: 'MR (measles-rubella)',
    phrases: ['mr', 'measles', 'khasra', 'khasara', 'emaar', 'em ar', 'chechak'] },
  { id: 'dpt', hi: 'डीपीटी बूस्टर', en: 'DPT booster', phrases: ['dpt', 'dipiti', 'booster', 'bustar'] },
  { id: 'hepb', hi: 'हेपेटाइटिस बी', en: 'Hepatitis B', phrases: ['hepatitis', 'hepb', 'hep b', 'hepetaitis'] },
  { id: 'je', hi: 'जेई', en: 'JE (Japanese encephalitis)', phrases: ['je', 'jei', 'japani bukhar', 'dimagi bukhar ka tika'] },
];

export const SYMPTOMS = [
  { id: 'swelling', hi: 'पैरों/चेहरे पर सूजन', en: 'Swelling (feet/face)', danger: false,
    phrases: ['sujan', 'swelling', 'sojan', 'phula', 'pair phule', 'pair suje'] },
  { id: 'headache', hi: 'तेज़ सिर दर्द', en: 'Severe headache',
    phrases: ['sir dard', 'sar dard', 'sirdard', 'headache', 'sir me dard', 'sar me dard', 'sar mein dard', 'sir men dard', 'sar men dard'] },
  { id: 'blurred_vision', hi: 'धुंधला दिखना', en: 'Blurred vision',
    phrases: ['dhundhla', 'dhundla', 'dhundhala', 'blur', 'kam dikh', 'ankh ke aage andhera', 'andhera'] },
  { id: 'bleeding', hi: 'खून आना', en: 'Bleeding',
    phrases: ['khoon aa', 'khun aa', 'khoon jaa', 'khun ja', 'bleeding', 'khoon gir', 'khun gir', 'khoon beh', 'khun bah', 'rakt srav', 'raktsrav', 'khoon nikal', 'khun nikal'] },
  { id: 'fits', hi: 'दौरे / झटके', en: 'Fits / convulsions',
    phrases: ['daura', 'daure', 'dore', 'jhatke', 'jhatka', 'fits', 'mirgi', 'akdan', 'convulsion'] },
  { id: 'fever', hi: 'बुखार', en: 'Fever', phrases: ['bukhar', 'bukhaar', 'fever', 'tap', 'jwar', 'jvar', 'tapman'] },
  { id: 'vomiting', hi: 'उल्टी', en: 'Vomiting', phrases: ['ulti', 'ultee', 'vomit', 'vomiting', 'qai'] },
  { id: 'diarrhoea', hi: 'दस्त', en: 'Diarrhoea', phrases: ['dast', 'loose motion', 'diarrhoea', 'diarrhea', 'patla paikhana', 'patli tatti'] },
  { id: 'cough', hi: 'खांसी', en: 'Cough', phrases: ['khansi', 'khasi', 'khanshi', 'cough'] },
  { id: 'breathing', hi: 'सांस लेने में तकलीफ', en: 'Difficulty breathing',
    phrases: ['sans', 'saans', 'sas phul', 'saans phool', 'sans lene', 'breathing', 'hanf'] },
  { id: 'not_feeding', hi: 'दूध नहीं पी रहा', en: 'Not feeding',
    phrases: ['dudh nahi pi', 'doodh nahi pee', 'dudh nahin pi', 'dudh nahi pita', 'dudh nahi pi rah', 'stanpan nahi', 'not feeding', 'dudh nahi le'] },
  { id: 'dizziness', hi: 'चक्कर', en: 'Dizziness', phrases: ['chakkar', 'chakar', 'dizzy', 'dizziness'] },
  { id: 'weakness', hi: 'कमज़ोरी', en: 'Weakness', phrases: ['kamjori', 'kamzori', 'weakness', 'thakan', 'thakaan'] },
  { id: 'abdominal_pain', hi: 'पेट दर्द', en: 'Abdominal pain',
    phrases: ['pet dard', 'pet me dard', 'pet mein dard', 'pet men dard', 'stomach pain', 'pet me dard'] },
  { id: 'anaemia', hi: 'खून की कमी', en: 'Anaemia', phrases: ['khoon ki kami', 'khun ki kami', 'anemia', 'anaemia', 'khoon kam'] },
  { id: 'reduced_movement', hi: 'बच्चे का कम हिलना', en: 'Reduced baby movement',
    phrases: ['bacha kam hil', 'bachcha kam hil', 'kam hil', 'hilna kam', 'halchal kam', 'movement kam', 'harkat kam'] },
  { id: 'cold', hi: 'सर्दी-जुकाम', en: 'Cold', phrases: ['sardi', 'jukam', 'jukaam', 'nak beh', 'cold'] },
];

// Where she was sent ("PHC bheja", "hospital refer kiya", "recommended to a hospital")
export const REFERRAL_PLACES = [
  { id: 'phc', hi: 'पीएचसी', en: 'PHC', phrases: ['phc', 'pi ech si', 'pi ec si', 'prathmik swasthya kendra', 'swasthya kendra', 'health centre', 'health center', 'sub centre', 'sub center'] },
  { id: 'chc', hi: 'सीएचसी', en: 'CHC', phrases: ['chc', 'si ech si', 'samudayik swasthya kendra', 'community health'] },
  { id: 'hospital', hi: 'अस्पताल', en: 'Hospital', phrases: ['hospital', 'aspatal', 'haspatal', 'asptal', 'zila aspatal', 'jila aspatal', 'district hospital', 'sadar aspatal', 'fru'] },
];
export const REFERRAL_VERBS = ['bheja', 'bhej', 'bhejo', 'bhejna', 'bhejiye', 'refer', 'referred', 'recommended', 'recommend', 'advised', 'advise', 'sent', 'send', 'le jane', 'le jao', 'le jaye', 'jane ko', 'jana', 'jaane', 'dikhane', 'dikhaye'];

// "dava di" / "medicine given" with no medicine named
export const GENERIC_MEDICINE = ['dava di', 'davai di', 'dava diya', 'dawa di', 'goli di', 'medicine given', 'medicines given', 'gave medicine', 'tablet given', 'tablets given', 'medicine diya'];

// Words that say "this is a pregnancy visit"
export const PREGNANCY_WORDS = [
  'pet se', 'pet me bacha', 'garbh', 'garbhvati', 'garbhavati', 'pregnant', 'pregnancy',
  'anc', 'prasav purv', 'bhari pair', 'umeed se', 'ummid se', 'dohad',
];

export const CHILD_WORDS = ['bacha', 'bachcha', 'bachche', 'shishu', 'navjat', 'baby', 'beti', 'beta', 'munna', 'munni'];

export const MONTH_WORDS = ['mahina', 'mahine', 'mahine', 'month', 'months', 'mah', 'mahinah', 'mahinon'];
export const BP_WORDS = ['bp', 'bipi', 'bi pi', 'blood pressure', 'bladpresar', 'blad presar', 'raktchap', 'rakt chap'];
export const BP_SEPARATORS = ['by', 'bai', 'bay', 'bata', 'batta', 'upar', '/', 'over', 'aur', 'and', 'baata'];
export const WEIGHT_WORDS = ['vajan', 'vazan', 'weight', 'wt', 'bajan'];
export const WEIGHT_UNITS = ['kilo', 'kg', 'kilogram', 'kgs'];
export const HB_WORDS = ['hb', 'hemoglobin', 'haemoglobin', 'himoglobin', 'hemoglobin', 'echbi', 'hbi'];
export const TEMP_WORDS = ['bukhar', 'fever', 'tapman', 'temperature', 'temp', 'tap'];

export const NEGATIONS = ['nahi', 'nahin', 'nai', 'na', 'no', 'not', 'nahi hai', 'mat'];

export const YES_WORDS = [
  'han', 'haan', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'ji han', 'sahi', 'sahi hai', 'thik', 'theek',
  'thik hai', 'theek hai', 'ok', 'okay', 'yes', 'yeah', 'yep', 'hmm', 'bilkul', 'save', 'save karo', 'kar do',
  'correct', 'right', 'that is right', 'save it', 'confirm', 'sure',
];
export const NO_WORDS = ['nahi', 'nahin', 'nai', 'na', 'no', 'galat', 'galat hai', 'badlo', 'badle', 'badlen', 'change', 'nope', 'cancel', 'wrong', 'incorrect', 'edit'];

// Questions the ASHA can ask instead of reporting a visit (answered in Phase 2)
export const QUESTION_PATTERNS = [
  { id: 'vaccines_due', phrases: ['tika baki', 'teeka baaki', 'tike baki', 'kiska tika', 'kis ka tika', 'vaccine due', 'tikakaran baki', 'tika lagna', 'kiska teeka'] },
  { id: 'incentive', phrases: ['incentive', 'insentiv', 'inasentiv', 'paisa kitna', 'kitna paisa', 'kamai', 'kitna bana', 'protsahan rashi', 'paise kitne'] },
  { id: 'record', phrases: ['record batao', 'record bataiye', 'record sunao', 'ka record', 'ki jankari', 'ka hal', 'pichhla visit', 'pichli visit'] },
  { id: 'high_risk', phrases: ['high risk', 'khatre', 'khatra', 'jokhim'] },
];

// Words that can never be part of a person's name (used by the name matcher)
export const NON_NAME_WORDS = new Set([
  'ki', 'ka', 'ke', 'ko', 'se', 'me', 'men', 'mein', 'par', 'pe', 'hai', 'he', 'tha', 'thi', 'the', 'di', 'diya', 'diye',
  'gayi', 'gai', 'gaye', 'gayi', 'thi', 'aur', 'ya', 'bhi', 'to', 'toh', 'ne', 'hua', 'hui', 'raha', 'rahi', 'rahe',
  'ghar', 'gaon', 'aaj', 'aj', 'kal', 'abhi', 'mera', 'meri', 'mere', 'uska', 'uski', 'unka', 'unki', 'is', 'us', 'ye', 'vo', 'yah', 'vah',
  'pati', 'patni', 'beti', 'beta', 'maa', 'ma', 'mata', 'pita', 'sas', 'saas', 'bahu', 'didi', 'bhabhi', 'ji',
  'lagaya', 'lagi', 'laga', 'lagvaya', 'chal', 'chalu', 'pura', 'ek', 'liya', 'li', 'le', 'dena', 'dene', 'diya',
  'fine', 'normal', 'thik', 'sahi', 'sab', 'kuch', 'koi', 'visit', 'mila', 'mili', 'mile', 'dekha', 'dekhi',
]);

// ---------------------------------------------------------------------------

function foldPhrase(p) {
  return p.toLowerCase().split(/\s+/).filter(Boolean).map(foldWord).join(' ');
}

function foldConcepts(list) {
  return list.map((c) => ({ ...c, folded: [...new Set(c.phrases.map(foldPhrase))] }));
}

export const G = {
  medicines: foldConcepts(MEDICINES),
  vaccines: foldConcepts(VACCINES),
  symptoms: foldConcepts(SYMPTOMS),
  questions: foldConcepts(QUESTION_PATTERNS),
  referralPlaces: foldConcepts(REFERRAL_PLACES),
  referralVerbs: REFERRAL_VERBS.map(foldPhrase),
  genericMedicine: GENERIC_MEDICINE.map(foldPhrase),
  pregnancy: PREGNANCY_WORDS.map(foldPhrase),
  child: CHILD_WORDS.map(foldPhrase),
  month: MONTH_WORDS.map(foldPhrase),
  bp: BP_WORDS.map(foldPhrase),
  bpSep: BP_SEPARATORS.map(foldPhrase),
  weight: WEIGHT_WORDS.map(foldPhrase),
  weightUnits: WEIGHT_UNITS.map(foldPhrase),
  hb: HB_WORDS.map(foldPhrase),
  temp: TEMP_WORDS.map(foldPhrase),
  negations: NEGATIONS.map(foldPhrase),
  yes: YES_WORDS.map(foldPhrase),
  no: NO_WORDS.map(foldPhrase),
};

const BY_ID = new Map(
  [...MEDICINES, ...VACCINES, ...SYMPTOMS, ...REFERRAL_PLACES,
    { id: 'medicine_general', hi: 'दवा', en: 'Medicine' }].map((c) => [c.id, c]),
);

export function labelHi(id) {
  return BY_ID.get(id)?.hi || id;
}

export function labelEn(id) {
  return BY_ID.get(id)?.en || id;
}
