// Phase 2: danger signs, answers to spoken questions, optional AI merge.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUtterance } from '../shared/parser.js';
import { checkDanger, dangerSentence, topAction } from '../shared/danger.js';
import { answerVaccinesDue, answerHighRisk, answerIncentive, answerRecord, vaccineLabel } from '../shared/answers.js';
import { dueVaccines } from '../shared/vaccines.js';
import { seedBeneficiaries, ageInMonths } from '../server/seed.js';

const people = seedBeneficiaries().map((b, i) => ({ id: i + 1, ...b, age_months: b.dob ? ageInMonths(b.dob) : null }));
const byName = (n) => people.find((p) => p.name === n);
const parse = (s) => parseUtterance(s, { beneficiaries: people });
const dangerOf = (text, name) => checkDanger(parse(text).fields, byName(name));

// ---- danger signs --------------------------------------------------------------

test('high BP with headache in pregnancy -> urgent, refer to PHC today', () => {
  const d = dangerOf('Meena Devi BP 150 by 100, sir dard hai', 'Meena Devi');
  assert.equal(d[0].id, 'pre_eclampsia');
  assert.equal(d[0].level, 'urgent');
  assert.equal(topAction(d), 'phc_today');
  assert.match(dangerSentence(d, 'मीना देवी', 'hi'), /^ध्यान दें: मीना देवी, .*आज ही PHC भेजें।$/);
});

test('high BP alone -> warning only', () => {
  const d = dangerOf('Meena Devi BP 142 by 92', 'Meena Devi');
  assert.deepEqual(d.map((x) => [x.id, x.level]), [['bp_high', 'warning']]);
});

test('bleeding or fits -> call the ambulance', () => {
  assert.equal(topAction(dangerOf('Sunita Yadav ko khoon aa raha hai', 'Sunita Yadav')), 'ambulance');
  assert.equal(topAction(dangerOf('Pooja Kumari ko daure pad rahe hain', 'Pooja Kumari')), 'ambulance');
});

test('child not feeding -> urgent; diarrhoea alone -> ORS advice', () => {
  assert.equal(dangerOf('Pari doodh nahi pee rahi', 'Pari')[0].level, 'urgent');
  assert.equal(topAction(dangerOf('Khushi ko dast hai', 'Khushi')), 'ors');
});

test('fever in a baby under 2 months is urgent', () => {
  assert.equal(dangerOf('Golu ko bukhar hai', 'Golu')[0].id, 'fever_newborn');
});

test('a normal visit has no danger', () => {
  assert.deepEqual(dangerOf('Meena Devi BP 120 by 80, iron di', 'Meena Devi'), []);
});

test('severe anaemia by Hb', () => {
  assert.equal(dangerOf('Sunita Yadav hb 6.5', 'Sunita Yadav')[0].id, 'anaemia_severe');
});

// ---- answers -------------------------------------------------------------------

test('vaccines due this week lists the right children and doses', () => {
  const a = answerVaccinesDue(people, 'en');
  const golu = a.items.find((i) => i.title === 'Golu');
  assert.match(golu.detail, /Pentavalent-1/);
  assert.ok(a.items.some((i) => i.title === 'Khushi' && i.note === 'overdue'));
  assert.match(a.speech, /^4 children have vaccines due/);
});

test('due vaccines follow the schedule', () => {
  const golu = byName('Golu'); // 44 days old, birth doses given
  assert.deepEqual(dueVaccines(golu).map((d) => d.id), ['opv1', 'penta1', 'rota1', 'ipv1', 'pcv1']);
  assert.equal(vaccineLabel('pcvb', 'en'), 'PCV booster');
  assert.equal(vaccineLabel('dptb1', 'hi'), 'डीपीटी बूस्टर');
});

test('high-risk answer and incentive estimate', () => {
  const risky = people.map((p) => (p.name === 'Meena Devi' ? { ...p, high_risk: true, risk_reason: { hi: 'बीपी ज़्यादा', en: 'High BP' } } : p));
  assert.equal(answerHighRisk(risky, 'en').speech, '1 person is high risk: Meena Devi.');
  assert.equal(answerHighRisk(risky, 'en').items[0].detail, 'High BP');
  assert.match(answerHighRisk(risky, 'hi').speech, /मीना देवी हाई रिस्क हैं/);
  const inc = answerIncentive([
    { visit_type: 'pregnancy', fields: {} },
    { visit_type: 'child', fields: { vaccines: { value: ['penta'] } } },
    { visit_type: 'pregnancy', fields: { referred_to: { value: 'phc' } } },
  ], 'en');
  assert.equal(inc.total, 100 + 50 + 100 + 50);
});

test('record answer reads the last visit', () => {
  const p = { ...byName('Meena Devi'), visits: [{ id: 1, visited_at: '2026-11-28 10:00:00', fields: { bp: { value: { systolic: 130, diastolic: 80 } } }, danger: [] }] };
  assert.match(answerRecord(p, 'en').speech, /^Meena Devi's last visit: BP 130 over 80/);
  assert.match(answerRecord(null, 'hi').speech, /किसका रिकॉर्ड/);
});

// ---- optional AI merge (with a stand-in for the Groq API) ---------------------

test('AI only fills gaps and its numbers are range-checked', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  const { enhanceWithAI } = await import('../server/ai.js');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: JSON.stringify({
      beneficiary_id: 1, bp_systolic: 999, bp_diastolic: 80, // impossible BP must be dropped
      hb: 9.5, symptoms: ['headache', 'not_a_real_id'], referred_to: 'phc',
    }) } }] }),
  });
  try {
    const base = parse('Meena Devi ka khoon 9.5, sar me bahut dard, PHC le jaane ko bola');
    const r = await enhanceWithAI(base, 'Meena Devi ka khoon 9.5, sar me bahut dard, PHC le jaane ko bola', people);
    assert.equal(r.engine, 'builtin+groq');
    assert.equal(r.fields.bp, undefined);
    assert.equal(r.fields.hb.value, 9.5);
    assert.equal(r.fields.hb.confidence, 'medium');
    assert.ok(r.fields.symptoms.value.includes('headache'));
    assert.ok(!r.fields.symptoms.value.includes('not_a_real_id'));
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GROQ_API_KEY;
  }
});

test('AI failure leaves the built-in result untouched', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  const { enhanceWithAI } = await import('../server/ai.js');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
  try {
    const base = parse('Meena Devi BP 120 by 80');
    const r = await enhanceWithAI(base, 'Meena Devi BP 120 by 80', people);
    assert.match(r.ai_error, /groq_llm_500/);
    assert.deepEqual(r.fields.bp.value, { systolic: 120, diastolic: 80 });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GROQ_API_KEY;
  }
});
