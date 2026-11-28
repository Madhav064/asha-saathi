// The voice conversation for one home visit, as a small state machine:
//
//   idle -> prompt ("बताइए, किसके घर गई थीं?") -> listening -> thinking
//        -> [choose: which person?] -> [asking: one unclear field again]
//        -> confirm (read-back, listen for "haan"/"nahi" or a spoken correction)
//        -> saving -> saved -> idle
//
// Every async step checks a run id, so tapping "cancel" at any moment stops
// the whole chain cleanly.

import { useCallback, useRef, useState } from 'react';
import { api, newClientId } from '../lib/api.js';
import { listen, listenRecorded, recorderSupport, speak, stopSpeaking, speechSupport } from '../lib/speech.js';
import { ASK_FIELD } from '../lib/fields.js';
import { LANGS, displayName } from '../lib/i18n.jsx';
import { buildReadback } from '@shared/readback.js';
import { applyCorrection, pickCandidate, VISIT_TYPE_FOR } from '@shared/corrections.js';
import { guessName } from '@shared/names.js';
import { checkDanger, dangerSentence } from '@shared/danger.js';
import { answerVaccinesDue, answerHighRisk } from '@shared/answers.js';
import { parseUtterance } from '@shared/parser.js';
import { queue } from '../lib/offline.js';

const MIC_ERROR_KEY = { mic_denied: 'micDenied', no_mic: 'noMic', network: 'sttNetwork', unsupported: 'sttUnsupported' };

export function useVisitFlow({ people, onSaved, onPeopleChanged, lang = 'hi', t, sttEngine = 'browser' }) {
  // Groq Whisper (when its key is set and the phone can record) or the browser's own recognition
  const useWhisper = sttEngine === 'groq' && recorderSupport;
  const speechLang = LANGS[lang]?.speech || 'hi-IN';
  const SAY = new Proxy({}, { get: (_o, k) => t(`say${k[0].toUpperCase()}${k.slice(1)}`) });
  const [phase, setPhase] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [draft, setDraftState] = useState(null);
  const [message, setMessage] = useState(null);
  const [listeningFor, setListeningFor] = useState(null);
  const [askingField, setAskingField] = useState(null);
  const [editing, setEditing] = useState(false);
  const [showText, setShowText] = useState(!speechSupport.stt);
  const [adding, setAdding] = useState(false); // "add new family" form open in the picker
  const [answer, setAnswer] = useState(null); // answer card for a spoken question

  const runRef = useRef(0);
  const stopRef = useRef(null);
  const draftRef = useRef(null);
  const failRef = useRef(0);
  // Set when the mic is blocked/missing. Automatic listening (confirm, ask
  // again) is skipped until the ASHA taps the mic herself and it works.
  const micBlockedRef = useRef(!speechSupport.stt && !recorderSupport);

  const setDraft = (d) => { draftRef.current = d; setDraftState(d); };
  const newRun = () => ++runRef.current;
  const stale = (run) => run !== runRef.current;
  const findPerson = useCallback((id) => people.find((p) => p.id === id) || null, [people]);

  const say = async (text, tone = 'info') => {
    setMessage({ tone, text });
    await speak(text, { lang: speechLang });
  };
  /**
   * Understand a sentence: on the server when it can be reached, otherwise on
   * the phone itself with the same built-in parser (offline mode).
   */
  async function parseText(text, l = lang) {
    try {
      return await api.parse(text, l);
    } catch (err) {
      if (!err.offline) throw err;
      const r = parseUtterance(text, { beneficiaries: people });
      r.offline = true;
      if (r.intent === 'question') {
        r.answer = r.question === 'vaccines_due' ? answerVaccinesDue(people, l)
          : r.question === 'high_risk' ? answerHighRisk(people, l)
            : { id: r.question, title: t('offlineTitle'), speech: t('needsConnection'), items: [] };
      }
      return r;
    }
  }
  const warnText = (w) => (lang === 'en' ? w.message_en || w.message_hi : w.message_hi);

  // ---- listening -----------------------------------------------------------

  async function hear(purpose, run) {
    if (!speechSupport.stt && !useWhisper) { setShowText(true); return null; }
    if (micBlockedRef.current && purpose !== 'visit') return null;
    setListeningFor(purpose);
    setTranscript('');
    const { promise, stop } = useWhisper
      ? listenRecorded({ transcribe: (blob) => api.transcribe(blob, lang) })
      : listen({ lang: speechLang, onInterim: (s) => { if (!stale(run)) setTranscript(s); } });
    stopRef.current = stop;
    try {
      const text = await promise;
      micBlockedRef.current = false;
      return stale(run) ? null : text;
    } catch (err) {
      if (stale(run)) return null;
      micBlockedRef.current = true;
      setShowText(true);
      setMessage({ tone: 'error', text: t(MIC_ERROR_KEY[err.message] || 'sttUnsupported') });
      return null;
    } finally {
      // Clear the listening state even when a tap (save, cancel, pick a person)
      // interrupted this session, unless a newer session has already started.
      if (stopRef.current === stop) {
        stopRef.current = null;
        setListeningFor(null);
      }
    }
  }

  const stopListening = () => stopRef.current?.();

  // ---- main entry points ---------------------------------------------------

  async function startVisit() {
    const run = newRun();
    stopSpeaking();
    setDraft(null);
    setEditing(false);
    setTranscript('');
    setMessage(null);
    setPhase('prompt');
    await say(SAY.prompt);
    if (stale(run)) return;
    setPhase('listening');
    const text = await hear('visit', run);
    if (stale(run)) return;
    if (text === null) { setPhase('idle'); return; }
    await handleText(text, 'voice', run);
  }

  async function submitText(text) {
    const run = newRun();
    stopSpeaking();
    stopListening();
    setMessage(null);
    setEditing(false);
    setTranscript(text);
    await handleText(text, 'text', run);
  }

  async function handleText(text, source, run) {
    if (!text || !text.trim()) {
      failRef.current += 1;
      setPhase('idle');
      await say(SAY.notHeard, 'warn');
      if (failRef.current >= 2) { setShowText(true); setMessage({ tone: 'warn', text: SAY.typeInstead }); }
      return;
    }
    setPhase('thinking');
    let result;
    try {
      result = await parseText(text, lang);
    } catch {
      if (stale(run)) return;
      setPhase('idle');
      await say(SAY.serverDown, 'error');
      return;
    }
    if (stale(run)) return;

    if (result.intent === 'question') { await showAnswer(result.answer, run); return; }
    if (result.intent === 'confirm_yes' || result.intent === 'confirm_no') { setPhase('idle'); await say(SAY.visitFirst, 'warn'); return; }
    if (result.intent !== 'visit') {
      failRef.current += 1;
      setPhase('idle');
      await say(SAY.notUnderstood, 'warn');
      if (failRef.current >= 2) setShowText(true);
      return;
    }
    failRef.current = 0;

    const person = result.beneficiary ? findPerson(result.beneficiary.id) : null;
    const d = {
      raw: text,
      source,
      engine: result.engine,
      person,
      personConfidence: result.beneficiary?.confidence ?? null,
      candidates: result.candidates.map((c) => findPerson(c.id)).filter(Boolean),
      fields: result.fields,
      warnings: result.warnings.filter((w) => w.field !== 'beneficiary'),
      clientId: newClientId(),
      // name of someone not on the list yet, to pre-fill "add new family"
      newName: person ? '' : guessName(text),
    };
    setDraft(d);

    if (!person) {
      setPhase('choose');
      setAdding(false);
      const question = d.candidates.length
        ? `${d.candidates.slice(0, 2).map((c) => displayName(c, lang)).join(SAY.or)}?`
        : d.newName ? t('sayNotInList', d.newName) : SAY.whichPerson;
      await say(question, 'warn');
      if (stale(run)) return;
      await chooseByVoice(run);
      return;
    }
    await proceedToConfirm(run);
  }

  // ---- choosing the person -------------------------------------------------

  async function chooseByVoice(run) {
    const text = await hear('choose', run);
    if (stale(run) || !text) return;
    try {
      const r = await parseText(text, lang);
      if (stale(run)) return;
      const cands = draftRef.current?.candidates ?? [];
      if (!cands.length && !r.beneficiary && (r.intent === 'confirm_yes' || /(jod|jor|add|naya|nayi|new)/i.test(r.normalized))) {
        setAdding(true);
        return;
      }
      let id = r.beneficiary?.id;
      if (!id && r.candidates.length && cands.length) {
        const overlap = r.candidates.filter((c) => cands.some((x) => x.id === c.id));
        if (overlap.length === 1) id = overlap[0].id;
      }
      // "Kumari", "Devi wali", "Dinesh wali": only the part that differs
      if (!id && cands.length) id = pickCandidate(text, cands)?.id;
      if (id && (!cands.length || cands.some((c) => c.id === id))) await choosePerson(findPerson(id), run);
    } catch { /* stay on the picker */ }
  }

  async function choosePerson(person, run = newRun()) {
    if (!person) return;
    stopListening();
    setAdding(false);
    const d = { ...draftRef.current, person, personConfidence: 'high', candidates: [] };
    // The visit type follows the person she picked
    d.fields = { ...d.fields, visit_type: { value: VISIT_TYPE_FOR[person.type] || 'other', confidence: 'high' } };
    setDraft(d);
    await proceedToConfirm(run);
  }

  // ---- asking one unclear field again --------------------------------------

  async function askField(field, question, run) {
    const ask = ASK_FIELD[field];
    if (!ask || (!speechSupport.stt && !useWhisper) || micBlockedRef.current) return null;
    setPhase('asking');
    setAskingField(field);
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        await say(attempt === 0 ? question : `${SAY.notHeard} ${ask.question[lang]}`, 'warn');
        if (stale(run)) return null;
        const text = await hear(`field:${field}`, run);
        if (stale(run) || text === null) return null;
        if (!text) continue;
        const r = await parseText(`${ask.prefix ?? ''}${text}${ask.suffix ?? ''}`, lang);
        if (stale(run)) return null;
        if (r.fields[field]) return { ...r.fields[field], confidence: 'high', askedAgain: true };
      }
      return null;
    } finally {
      setAskingField(null);
    }
  }

  // ---- confirm -------------------------------------------------------------

  async function proceedToConfirm(run) {
    let d = draftRef.current;
    // First ask again for any number we refused to guess
    for (const w of [...d.warnings]) {
      if (!ASK_FIELD[w.field]) continue;
      const got = await askField(w.field, warnText(w), run);
      if (stale(run)) return;
      d = draftRef.current;
      if (got) {
        d = { ...d, fields: { ...d.fields, [w.field]: got }, warnings: d.warnings.filter((x) => x !== w) };
        setDraft(d);
      }
    }
    setPhase('confirm');
    await confirmLoop(run);
  }

  async function confirmLoop(run) {
    let spokenDanger = '';
    for (let round = 0; round < 4; round++) {
      const d = draftRef.current;
      const alert = dangerSentence(checkDanger(d.fields, d.person), displayName(d.person, lang), lang);
      if (alert && alert !== spokenDanger) {
        spokenDanger = alert;
        await say(alert, 'error');
        if (stale(run)) return;
      }
      await say(buildReadback(d.fields, d.person, { lang }));
      if (stale(run)) return;
      let answered = false;
      for (let attempt = 0; attempt < 2 && !answered; attempt++) {
        const text = await hear('confirm', run);
        if (stale(run)) return;
        if (text === null) return; // mic problem: buttons still work
        if (!text) {
          if (attempt === 0) { await say(SAY.yesOrNo); if (stale(run)) return; continue; }
          return;
        }
        let r;
        try { r = await parseText(text, lang); } catch { return; }
        if (stale(run)) return;
        if (r.intent === 'confirm_yes') { await save(run); return; }
        if (r.intent === 'confirm_no') { setEditing(true); await say(SAY.editHint); return; }
        // A spoken correction ("nahi, BP 130 by 80", "aur bukhar bhi hai",
        // "Meena Kumari thi") updates just what was said, then reads back again.
        const corrected = applyCorrection(draftRef.current, r, findPerson);
        if (corrected) {
          setDraft(corrected);
          answered = true;
          continue;
        }
        if (attempt === 0) { await say(SAY.yesOrNo); if (stale(run)) return; }
      }
      if (!answered) return;
    }
  }

  async function save(run = newRun()) {
    const d = draftRef.current;
    if (!d?.person) return;
    stopListening();
    setPhase('saving');
    const fields = Object.fromEntries(Object.entries(d.fields).filter(([, f]) => f?.value !== null && f?.value !== undefined));
    const payload = {
      beneficiary_id: d.person.id,
      visit_type: fields.visit_type?.value ?? null,
      fields,
      raw_text: d.raw,
      source: d.source,
      engine: d.engine,
      client_id: d.clientId,
    };
    let savedOffline = false;
    try {
      await api.saveVisit(payload);
    } catch (err) {
      if (stale(run)) return;
      if (err.offline) {
        // No network: keep it on the phone and send it when the network is back
        queue.add(payload);
        savedOffline = true;
      } else {
        setPhase('confirm');
        if (err.status === 422) {
          setEditing(true);
          setDraft({ ...d, invalidFields: err.data?.fields ?? [] });
          await say(SAY.invalid, 'error');
        } else {
          await say(SAY.serverDown, 'error');
        }
        return;
      }
    }
    if (stale(run)) return;
    setPhase('saved');
    onSaved?.(d, { offline: savedOffline, payload });
    await say(savedOffline ? t('savedOffline') : SAY.saved, 'ok');
    setTimeout(() => {
      if (stale(run)) return;
      setPhase('idle');
      setDraft(null);
      setEditing(false);
      setMessage(null);
    }, 1400);
  }

  // ---- manual edits & cancel -----------------------------------------------

  function updateField(key, value) {
    const d = draftRef.current;
    if (!d) return;
    const fields = { ...d.fields };
    // Empty lists disappear; an emptied number stays as a blank row while she types
    if (Array.isArray(value) && !value.length) delete fields[key];
    else fields[key] = { value: value ?? null, confidence: 'high', edited: true };
    setDraft({
      ...d,
      fields,
      warnings: d.warnings.filter((w) => w.field !== key),
      invalidFields: (d.invalidFields || []).filter((f) => f !== key),
    });
  }

  function cancel() {
    newRun();
    stopListening();
    stopSpeaking();
    setPhase('idle');
    setDraft(null);
    setEditing(false);
    setListeningFor(null);
    setAskingField(null);
    setMessage(null);
    setAdding(false);
    setAnswer(null);
  }

  /** Show and speak the answer to a question ("kiska teeka baaki hai?"). */
  async function showAnswer(a, run) {
    setDraft(null);
    setPhase('answer');
    setAnswer(a);
    setMessage(null);
    if (a?.speech) await speak(a.speech, { lang: speechLang });
    if (stale(run)) return;
  }

  /** Ask a question directly (home tiles). Falls back to the phone's own data offline. */
  async function ask(id) {
    const run = newRun();
    stopListening();
    stopSpeaking();
    let a = null;
    try {
      a = await api.answer(id, lang);
    } catch {
      if (id === 'vaccines_due') a = answerVaccinesDue(people, lang);
      else if (id === 'high_risk') a = answerHighRisk(people, lang);
      else a = { id, title: t('offlineTitle'), speech: t('needsConnection'), items: [] };
    }
    if (stale(run)) return;
    await showAnswer(a, run);
  }

  function closeAnswer() {
    newRun();
    stopSpeaking();
    setAnswer(null);
    setPhase('idle');
  }

  /** Create the person from the "add new family" form, then continue this visit with her. */
  async function addPerson(profile) {
    const run = newRun();
    stopListening();
    stopSpeaking();
    const created = await api.createBeneficiary(profile); // throws -> form shows the error
    if (stale(run)) return;
    onPeopleChanged?.();
    setMessage({ tone: 'ok', text: t('added', displayName(created, lang)) });
    await choosePerson(created, run);
  }

  return {
    phase, transcript, draft, message, listeningFor, askingField, editing, showText, adding, answer,
    ask, closeAnswer,
    startAdd: () => { newRun(); stopListening(); stopSpeaking(); setListeningFor(null); setAdding(true); },
    cancelAdd: () => setAdding(false),
    addPerson,
    setEditing: (on) => {
      if (on) { newRun(); stopListening(); stopSpeaking(); setListeningFor(null); setPhase((p) => (p === 'asking' ? 'confirm' : p)); }
      setEditing(on);
    },
    setShowText,
    startVisit, submitText, stopListening, choosePerson, save, updateField, cancel,
  };
}
