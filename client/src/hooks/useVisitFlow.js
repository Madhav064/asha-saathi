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
import { listen, speak, stopSpeaking, speechSupport } from '../lib/speech.js';
import { ASK_FIELD } from '../lib/fields.js';
import { buildReadback } from '@shared/readback.js';

const SAY = {
  prompt: 'बताइए, किसके घर गई थीं?',
  notHeard: 'आवाज़ साफ़ नहीं आई, फिर से बोलिए।',
  notUnderstood: 'समझ नहीं आया। नाम और क्या किया, वह बताइए।',
  typeInstead: 'आप लिखकर भी बता सकती हैं।',
  yesOrNo: 'हाँ या ना बोलिए।',
  editHint: 'जो गलत है, उस लाइन पर टैप करके बदलें।',
  saved: 'सेव हो गया।',
  whichPerson: 'किसके घर गई थीं? नाम फिर से बताइए।',
  questionLater: 'यह सवाल समझ गई। इसका जवाब अगले अपडेट में आएगा।',
  visitFirst: 'पहले विज़िट के बारे में बताइए।',
  serverDown: 'सर्वर से जुड़ नहीं पाए। थोड़ी देर में फिर कोशिश करें।',
  invalid: 'कुछ नंबर सही नहीं लग रहे। पीली लाइन ठीक करें।',
};

const MIC_ERRORS = {
  mic_denied: 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक Allow करें, या लिखकर बताइए।',
  no_mic: 'माइक नहीं मिला। लिखकर बताइए।',
  network: 'आवाज़ पहचानने के लिए इंटरनेट चाहिए। अभी लिखकर बताइए।',
  unsupported: 'इस ब्राउज़र में आवाज़ नहीं चलती। Chrome खोलें या लिखकर बताइए।',
};

export function useVisitFlow({ people, onSaved }) {
  const [phase, setPhase] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [draft, setDraftState] = useState(null);
  const [message, setMessage] = useState(null);
  const [listeningFor, setListeningFor] = useState(null);
  const [askingField, setAskingField] = useState(null);
  const [editing, setEditing] = useState(false);
  const [showText, setShowText] = useState(!speechSupport.stt);

  const runRef = useRef(0);
  const stopRef = useRef(null);
  const draftRef = useRef(null);
  const failRef = useRef(0);

  const setDraft = (d) => { draftRef.current = d; setDraftState(d); };
  const newRun = () => ++runRef.current;
  const stale = (run) => run !== runRef.current;
  const findPerson = useCallback((id) => people.find((p) => p.id === id) || null, [people]);

  const say = async (text, tone = 'info') => {
    setMessage({ tone, text });
    await speak(text);
  };

  // ---- listening -----------------------------------------------------------

  async function hear(purpose, run) {
    if (!speechSupport.stt) { setShowText(true); return null; }
    setListeningFor(purpose);
    setTranscript('');
    const { promise, stop } = listen({ onInterim: setTranscript });
    stopRef.current = stop;
    try {
      const text = await promise;
      return stale(run) ? null : text;
    } catch (err) {
      if (stale(run)) return null;
      setShowText(true);
      setMessage({ tone: 'error', text: MIC_ERRORS[err.message] || MIC_ERRORS.unsupported });
      return null;
    } finally {
      stopRef.current = null;
      if (!stale(run)) setListeningFor(null);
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
      result = await api.parse(text);
    } catch {
      if (stale(run)) return;
      setPhase('idle');
      await say(SAY.serverDown, 'error');
      return;
    }
    if (stale(run)) return;

    if (result.intent === 'question') { setPhase('idle'); await say(SAY.questionLater); return; }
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
    };
    setDraft(d);

    if (!person) {
      setPhase('choose');
      const question = d.candidates.length
        ? `${d.candidates.slice(0, 2).map((c) => c.name_hi || c.name).join(' या ')}?`
        : SAY.whichPerson;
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
      const r = await api.parse(text);
      if (stale(run)) return;
      const cands = draftRef.current?.candidates ?? [];
      let id = r.beneficiary?.id;
      if (!id && r.candidates.length && cands.length) {
        // "Devi wali" style answers: pick the candidate the answer narrows to
        const overlap = r.candidates.filter((c) => cands.some((x) => x.id === c.id));
        if (overlap.length === 1) id = overlap[0].id;
      }
      if (id && (!cands.length || cands.some((c) => c.id === id))) await choosePerson(findPerson(id), run);
    } catch { /* stay on the picker */ }
  }

  async function choosePerson(person, run = newRun()) {
    if (!person) return;
    stopListening();
    const d = { ...draftRef.current, person, personConfidence: 'high', candidates: [] };
    if (person.type === 'pregnant' && !d.fields.visit_type) d.fields = { ...d.fields, visit_type: { value: 'pregnancy', confidence: 'high' } };
    if (person.type === 'child' && d.fields.visit_type?.value !== 'child') d.fields = { ...d.fields, visit_type: { value: 'child', confidence: 'high' } };
    setDraft(d);
    await proceedToConfirm(run);
  }

  // ---- asking one unclear field again --------------------------------------

  async function askField(field, question, run) {
    const ask = ASK_FIELD[field];
    if (!ask || !speechSupport.stt) return null;
    setPhase('asking');
    setAskingField(field);
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        await say(attempt === 0 ? question : `${SAY.notHeard} ${ask.question}`, 'warn');
        if (stale(run)) return null;
        const text = await hear(`field:${field}`, run);
        if (stale(run)) return null;
        if (!text) continue;
        const r = await api.parse(`${ask.prefix ?? ''}${text}${ask.suffix ?? ''}`);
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
      const got = await askField(w.field, w.message_hi, run);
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
    for (let round = 0; round < 4; round++) {
      const d = draftRef.current;
      await say(buildReadback(d.fields, d.person));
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
        try { r = await api.parse(text); } catch { return; }
        if (stale(run)) return;
        if (r.intent === 'confirm_yes') { await save(run); return; }
        if (r.intent === 'confirm_no') { setEditing(true); await say(SAY.editHint); return; }
        // A spoken correction ("nahi, BP 130 by 80") updates just those fields
        const { visit_type: _ignore, ...corrections } = r.fields || {};
        if (Object.keys(corrections).length) {
          setDraft({ ...draftRef.current, fields: { ...draftRef.current.fields, ...corrections } });
          answered = true; // loop round again and read back the corrected card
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
    try {
      await api.saveVisit({
        beneficiary_id: d.person.id,
        visit_type: fields.visit_type?.value ?? null,
        fields,
        raw_text: d.raw,
        source: d.source,
        engine: d.engine,
        client_id: d.clientId,
      });
    } catch (err) {
      if (stale(run)) return;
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
    if (stale(run)) return;
    setPhase('saved');
    onSaved?.(d);
    await say(SAY.saved, 'ok');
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
  }

  return {
    phase, transcript, draft, message, listeningFor, askingField, editing, showText,
    setEditing, setShowText,
    startVisit, submitText, stopListening, choosePerson, save, updateField, cancel,
  };
}
