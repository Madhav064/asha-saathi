// Tests for the pieces of the voice flow that are not the parser itself:
// spoken corrections during read-back and vaccine dose numbering.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUtterance } from '../shared/parser.js';
import { applyCorrection, pickCandidate } from '../shared/corrections.js';
import { nextDose } from '../shared/vaccines.js';
import { seedBeneficiaries } from '../server/seed.js';

const people = seedBeneficiaries().map((b, i) => ({ id: i + 1, ...b }));
const find = (id) => people.find((p) => p.id === id) || null;
const parse = (s) => parseUtterance(s, { beneficiaries: people });

function draftFrom(text) {
  const r = parse(text);
  return { person: find(r.beneficiary.id), fields: r.fields, warnings: r.warnings.filter((w) => w.field !== 'beneficiary') };
}

test('"nahi, BP 130 by 80" replaces only the BP', () => {
  const d = draftFrom('Meena Devi, saatvaan mahina, BP 140 by 90, iron ki goli di');
  const out = applyCorrection(d, parse('nahi, BP 130 by 80'), find);
  assert.deepEqual(out.fields.bp.value, { systolic: 130, diastolic: 80 });
  assert.equal(out.fields.pregnancy_month.value, 7);
  assert.deepEqual(out.fields.medicines.value, ['ifa']);
});

test('"aur bukhar bhi hai" adds to symptoms instead of replacing them', () => {
  const d = draftFrom('Meena Devi pair mein sujan hai');
  const out = applyCorrection(d, parse('aur bukhar bhi hai'), find);
  assert.deepEqual(out.fields.symptoms.value.sort(), ['fever', 'swelling']);
});

test('saying a symptom is absent moves it out of the present list', () => {
  const d = draftFrom('Meena Devi pair mein sujan hai, sir dard hai');
  const out = applyCorrection(d, parse('sir dard nahi hai'), find);
  assert.deepEqual(out.fields.symptoms.value, ['swelling']);
  assert.deepEqual(out.fields.symptoms_absent.value, ['headache']);
});

test('naming another person during read-back switches the person', () => {
  const d = draftFrom('Meena Devi ko calcium di');
  const out = applyCorrection(d, parse('Meena Kumari thi'), find);
  assert.equal(out.person.name, 'Meena Kumari');
  assert.deepEqual(out.fields.medicines.value, ['calcium']);
});

test('a corrected field loses its yellow warning', () => {
  const d = draftFrom('Meena Devi ka BP 140 tha');
  assert.ok(d.warnings.some((w) => w.field === 'bp'));
  const out = applyCorrection(d, parse('BP 140 by 90'), find);
  assert.ok(!out.warnings.some((w) => w.field === 'bp'));
});

test('an answer that changes nothing returns null', () => {
  const d = draftFrom('Meena Devi ko calcium di');
  assert.equal(applyCorrection(d, parse('hmm accha'), find), null);
});

test('answering "which Meena?" with only the part that differs', () => {
  const meenas = people.filter((p) => p.name.startsWith('Meena'));
  assert.equal(pickCandidate('Kumari', meenas)?.name, 'Meena Kumari');
  assert.equal(pickCandidate('devi wali', meenas)?.name, 'Meena Devi');
  assert.equal(pickCandidate('Dinesh wali', meenas)?.name, 'Meena Kumari');
  assert.equal(pickCandidate('रामू की पत्नी', meenas)?.name, 'Meena Devi');
  assert.equal(pickCandidate('Meena', meenas), null);
});

test('vaccines get the next dose number', () => {
  assert.equal(nextDose('penta', ['bcg', 'opv0', 'hepb0']), 'penta1');
  assert.equal(nextDose('penta', ['penta1', 'penta2']), 'penta3');
  assert.equal(nextDose('opv', ['opv0', 'opv1']), 'opv2');
  assert.equal(nextDose('pcv', ['pcv1', 'pcv2']), 'pcvb');
  assert.equal(nextDose('bcg', []), 'bcg');
});

// ---- someone who is not on the list yet --------------------------------------

import { guessName } from '../shared/names.js';

test('guess the new person\'s name from the note', () => {
  assert.equal(guessName('Seema Rani, BP 120 by 60, high cholestrol and severe headaches'), 'Seema Rani');
  assert.equal(guessName('seema rani ko iron ki goli di'), 'Seema Rani');
  assert.equal(guessName('सीमा रानी का बीपी 120 बटा 60'), 'सीमा रानी');
  assert.equal(guessName('Rekha Kumari 6 month pregnant'), 'Rekha Kumari');
  assert.equal(guessName('BP 120 by 80, iron di'), '');
});

test('the unknown-person note still gives all its fields', () => {
  const r = parse('Seema Rani, BP 120 by 60, high cholestrol and severe headaches. Medicine given and recommended to a hospital');
  assert.equal(r.beneficiary, null);
  assert.deepEqual(r.fields.bp.value, { systolic: 120, diastolic: 60 });
  assert.deepEqual(r.fields.symptoms.value, ['headache']);
  assert.deepEqual(r.fields.medicines.value, ['medicine_general']);
  assert.equal(r.fields.referred_to.value, 'hospital');
});

test('referrals in Hindi and Hinglish', () => {
  assert.equal(parse('Meena Devi ko PHC bheja').fields.referred_to.value, 'phc');
  assert.equal(parse('सीमा रानी को अस्पताल भेजा').fields.referred_to.value, 'hospital');
  assert.equal(parse('Meena Devi hospital mein hai').fields.referred_to, undefined); // a place alone is not a referral
});
