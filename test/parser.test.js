// Parser tests: real-style phrases an ASHA might say, in Roman Hinglish,
// Devanagari (what Chrome's hi-IN speech recognition returns) and mixed.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUtterance } from '../shared/parser.js';
import { normalize } from '../shared/normalize.js';
import { wordsToNumbers } from '../shared/numbers.js';
import { buildReadback } from '../shared/readback.js';
import { seedBeneficiaries } from '../server/seed.js';

const people = seedBeneficiaries().map((b, i) => ({ id: i + 1, ...b }));
const parse = (s) => parseUtterance(s, { beneficiaries: people });
const nums = (s) => wordsToNumbers(normalize(s).tokens).join(' ');
const val = (r, k) => r.fields[k]?.value;

// ---- numbers -------------------------------------------------------------

test('Hindi number words become digits', () => {
  assert.equal(nums('ek sau chalis bata nabbe'), '140 bata 90');
  assert.equal(nums('एक सौ चालीस बटा नब्बे'), '140 bata 90');
  assert.equal(nums('one forty by ninety'), '140 by 90');
  assert.equal(nums('ek chalis by nabbe'), '140 by 90');
  assert.equal(nums('do sau'), '200');
  assert.equal(nums('pachpan kilo'), '55 kilo');
});

test('ambiguous words stay words without number context', () => {
  assert.equal(nums('goli do'), 'goli do');
  assert.equal(nums('pati ke saath aayi'), 'pati ke sath ayi');
  assert.equal(nums('do mahine ka bacha'), '2 mahine ka bacha');
});

test('digits from the speech engine are never merged', () => {
  assert.equal(nums('bp 140 90'), 'bp 140 90');
});

// ---- the main demo sentence ------------------------------------------------

test('main demo sentence in Roman Hinglish', () => {
  const r = parse('Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai');
  assert.equal(r.intent, 'visit');
  assert.equal(r.beneficiary?.name, 'Meena Devi');
  assert.equal(val(r, 'pregnancy_month'), 7);
  assert.deepEqual(val(r, 'bp'), { systolic: 140, diastolic: 90 });
  assert.deepEqual(val(r, 'medicines'), ['ifa']);
  assert.deepEqual(val(r, 'symptoms'), ['swelling']);
  assert.equal(val(r, 'visit_type'), 'pregnancy');
});

test('main demo sentence in Devanagari (Chrome hi-IN output)', () => {
  const r = parse('मीना देवी सातवां महीना बीपी 140 बाई 90 आयरन की गोली दी पैर में सूजन है');
  assert.equal(r.beneficiary?.name, 'Meena Devi');
  assert.equal(val(r, 'pregnancy_month'), 7);
  assert.deepEqual(val(r, 'bp'), { systolic: 140, diastolic: 90 });
  assert.deepEqual(val(r, 'medicines'), ['ifa']);
  assert.deepEqual(val(r, 'symptoms'), ['swelling']);
});

test('BP with slash and Hindi number words', () => {
  assert.deepEqual(val(parse('Sunita ka BP 120/80 tha'), 'bp'), { systolic: 120, diastolic: 80 });
  assert.deepEqual(val(parse('sunita yadav bp ek sau bees bata assi'), 'bp'), { systolic: 120, diastolic: 80 });
});

// ---- names -----------------------------------------------------------------

test('"Meena" alone is ambiguous between two Meenas', () => {
  const r = parse('Meena ko iron ki goli di');
  assert.equal(r.beneficiary, null);
  assert.equal(r.candidates.length, 2);
  assert.ok(r.warnings.some((w) => w.code === 'ambiguous'));
});

test('husband name resolves which Meena', () => {
  const r = parse('Meena, Dinesh ki patni, calcium di');
  assert.equal(r.beneficiary?.name, 'Meena Kumari');
});

test('spelling variants of a name still match', () => {
  assert.equal(parse('Suneeta Yadav ka vajan 58 kilo').beneficiary?.name, 'Sunita Yadav');
  assert.equal(parse('पूजा कुमारी का बीपी 110 बाई 70').beneficiary?.name, 'Pooja Kumari');
});

test('unknown name is flagged, not guessed', () => {
  const r = parse('Lakshmi ka BP 120 by 80');
  assert.equal(r.beneficiary, null);
  assert.ok(r.warnings.some((w) => w.code === 'not_found'));
});

// ---- children & vaccines ---------------------------------------------------

test('child vaccination visit', () => {
  const r = parse('Golu ko penta aur polio ki dava di, rota bhi');
  assert.equal(r.beneficiary?.name, 'Golu');
  assert.equal(val(r, 'visit_type'), 'child');
  assert.deepEqual(val(r, 'vaccines').sort(), ['opv', 'penta', 'rota']);
});

test('child weight and not feeding danger sign', () => {
  const r = parse('Pari ka vajan 5 kilo, doodh nahi pee rahi');
  assert.equal(r.beneficiary?.name, 'Pari');
  assert.equal(val(r, 'weight_kg'), 5);
  assert.ok(val(r, 'symptoms').includes('not_feeding'));
});

// ---- symptoms and negation -------------------------------------------------

test('negated symptom goes to absent list', () => {
  const r = parse('Sunita Yadav, sir dard nahi hai, pair mein sujan hai');
  assert.deepEqual(val(r, 'symptoms'), ['swelling']);
  assert.deepEqual(val(r, 'symptoms_absent'), ['headache']);
});

test('several danger symptoms in Devanagari', () => {
  const r = parse('पूजा कुमारी को तेज़ सिर दर्द है और धुंधला दिखता है');
  const s = val(r, 'symptoms');
  assert.ok(s.includes('headache'));
  assert.ok(s.includes('blurred_vision'));
});

test('fever with temperature', () => {
  const r = parse('Ramesh Pal ko bukhar 102 hai, khansi bhi');
  assert.equal(r.beneficiary?.name, 'Ramesh Pal');
  assert.equal(val(r, 'temperature_f'), 102);
  assert.ok(val(r, 'symptoms').includes('fever'));
  assert.ok(val(r, 'symptoms').includes('cough'));
});

test('"2 din se bukhar" is not a temperature', () => {
  const r = parse('Shanti Devi ko 2 din se bukhar hai');
  assert.equal(val(r, 'temperature_f'), undefined);
  assert.ok(val(r, 'symptoms').includes('fever'));
});

test('Hb reading', () => {
  assert.equal(val(parse('Sunita ka hb 9.5 aaya'), 'hb'), 9.5);
});

// ---- never guess medical numbers -------------------------------------------

test('impossible BP is rejected and asked again', () => {
  const r = parse('Meena Devi BP 400 by 90');
  assert.equal(val(r, 'bp'), undefined);
});

test('BP above 250 is flagged out of range', () => {
  const r = parse('Meena Devi BP 260 by 100');
  assert.equal(val(r, 'bp'), undefined);
  assert.ok(r.warnings.some((w) => w.field === 'bp' && w.code === 'out_of_range'));
});

test('half a BP reading asks for the rest', () => {
  const r = parse('Meena Devi ka BP 140 tha');
  assert.equal(val(r, 'bp'), undefined);
  assert.ok(r.warnings.some((w) => w.field === 'bp' && w.code === 'partial'));
});

test('pregnancy month above 10 is flagged', () => {
  const r = parse('Pooja Kumari 12 mahina');
  assert.equal(val(r, 'pregnancy_month'), undefined);
  assert.ok(r.warnings.some((w) => w.field === 'pregnancy_month'));
});

// ---- intents ---------------------------------------------------------------

test('yes / no confirmations', () => {
  assert.equal(parse('haan').intent, 'confirm_yes');
  assert.equal(parse('हाँ').intent, 'confirm_yes');
  assert.equal(parse('haan ji sahi hai').intent, 'confirm_yes');
  assert.equal(parse('nahi').intent, 'confirm_no');
  assert.equal(parse('नहीं गलत है').intent, 'confirm_no');
});

test('questions are recognised', () => {
  assert.equal(parse('is hafte kiska teeka baaki hai').question, 'vaccines_due');
  assert.equal(parse('इस महीने मेरा इंसेंटिव कितना बना').question, 'incentive');
  assert.equal(parse('Meena Devi ka record batao').question, 'record');
});

test('empty input asks to repeat', () => {
  const r = parse('   ');
  assert.equal(r.intent, 'unknown');
  assert.ok(r.warnings.some((w) => w.code === 'empty'));
});

// ---- read-back -------------------------------------------------------------

test('read-back sentence in Hindi', () => {
  const r = parse('Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di, pair mein sujan hai');
  const person = people.find((p) => p.name === 'Meena Devi');
  const text = buildReadback(r.fields, person);
  assert.match(text, /^मीना देवी, सातवाँ महीना, बीपी 140 बटा 90, आयरन की गोली दी/);
  assert.match(text, /सही है\?$/);
});

test('read-back sentence in English', () => {
  const r = parse('Meena Devi, 7th month, BP 140 by 90, iron tablet given, swelling in feet');
  const person = people.find((p) => p.name === 'Meena Devi');
  const text = buildReadback(r.fields, person, { lang: 'en' });
  assert.match(text, /^Meena Devi, 7th month, BP 140 over 90, Iron \(IFA\) tablets given/);
  assert.match(text, /Is that right\?$/);
});

test('English speech (en-IN recognition) is understood too', () => {
  const r = parse('Sunita Yadav, blood pressure one twenty by eighty, weight 58 kg, she has headache and vomiting');
  assert.equal(r.beneficiary?.name, 'Sunita Yadav');
  assert.deepEqual(val(r, 'bp'), { systolic: 120, diastolic: 80 });
  assert.equal(val(r, 'weight_kg'), 58);
  assert.ok(val(r, 'symptoms').includes('headache'));
  assert.ok(val(r, 'symptoms').includes('vomiting'));
});

test('English negation comes before the word', () => {
  const r = parse('Sunita Yadav, 8th month, BP 130 by 85, calcium given, she has headache, no bleeding');
  assert.deepEqual(val(r, 'symptoms'), ['headache']);
  assert.deepEqual(val(r, 'symptoms_absent'), ['bleeding']);
  const r2 = parse('Pooja Kumari does not have fever but has vomiting');
  assert.deepEqual(val(r2, 'symptoms_absent'), ['fever']);
  assert.deepEqual(val(r2, 'symptoms'), ['vomiting']);
});

test('"<medicine> not given" in English', () => {
  const r = parse('Sunita Yadav iron not given, calcium given');
  assert.deepEqual(val(r, 'medicines'), ['calcium']);
  assert.deepEqual(val(r, 'medicines_not_given'), ['ifa']);
});

test("\"doesn't have\" negates the next symptom", () => {
  const r = parse("Pooja Kumari doesn't have fever");
  assert.deepEqual(val(r, 'symptoms_absent'), ['fever']);
});

test('temperature said before the word', () => {
  assert.equal(val(parse('Pooja ko 38 degree bukhar'), 'temperature_f'), 100);
  assert.equal(val(parse('Ramesh Pal 101 fever'), 'temperature_f'), 101);
});

test('"nahi, 130 by 80" is a correction, not a plain no', () => {
  const r = parse('nahi 130 by 80');
  assert.equal(r.intent, 'visit');
  assert.equal(r.correction, true);
  assert.deepEqual(val(r, 'bp'), { systolic: 130, diastolic: 80 });
});

test('TB, diabetes and BP medicines', () => {
  assert.deepEqual(val(parse('Ramesh Pal TB ki dava le raha hai'), 'medicines'), ['tb_medicine']);
  assert.deepEqual(val(parse('Shanti Devi ko sugar ki dava di'), 'medicines'), ['diabetes_medicine']);
});

test('English yes / no', () => {
  assert.equal(parse('yes').intent, 'confirm_yes');
  assert.equal(parse('yes correct').intent, 'confirm_yes');
  assert.equal(parse('no').intent, 'confirm_no');
  assert.equal(parse('no wrong').intent, 'confirm_no');
});

test('warnings carry an English message', () => {
  const r = parse('Meena Devi ka BP 140 tha');
  const w = r.warnings.find((x) => x.field === 'bp');
  assert.match(w.message_en, /^I heard BP 140\./);
});
