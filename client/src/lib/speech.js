// Browser speech: recognition (STT) and synthesis (TTS), both free and keyless.
// Chrome on Android and desktop support hi-IN recognition. Mic access needs
// a secure origin: https:// or http://localhost.

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const speechSupport = {
  stt: Boolean(SR),
  tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
  secure: typeof window !== 'undefined' && window.isSecureContext,
};

// ---------------------------------------------------------------------------
// Text to speech
// ---------------------------------------------------------------------------

let voices = [];
function loadVoices() {
  voices = window.speechSynthesis?.getVoices() ?? [];
}
if (speechSupport.tts) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function pickVoice(lang) {
  const base = lang.split('-')[0];
  return (
    voices.find((v) => v.lang === lang && /google/i.test(v.name)) ||
    voices.find((v) => v.lang === lang) ||
    voices.find((v) => v.lang?.startsWith(base)) ||
    null
  );
}

export function hasHindiVoice() {
  return Boolean(pickVoice('hi-IN'));
}

let muted = false;
export function setMuted(m) {
  muted = m;
  if (m) window.speechSynthesis?.cancel();
}

/** Speak text; resolves when finished (or after a safety timeout). */
export function speak(text, { lang = 'hi-IN', rate = 0.95 } = {}) {
  return new Promise((resolve) => {
    if (!text || muted || !speechSupport.tts) return resolve();
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    const voice = pickVoice(lang);
    if (voice) u.voice = voice;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      // small gap so the mic does not pick up the end of our own voice
      setTimeout(resolve, 250);
    };
    // Android Chrome sometimes never fires onend; never hang the flow on it.
    const timer = setTimeout(finish, Math.max(2500, text.length * 110));
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
}

// ---------------------------------------------------------------------------
// Speech to text
// ---------------------------------------------------------------------------

/**
 * Listen once. Returns { promise, stop }.
 * promise resolves with the final transcript ('' if nothing was heard) or
 * rejects with Error('mic_denied' | 'no_mic' | 'network' | 'unsupported').
 */
export function listen({ lang = 'hi-IN', onInterim, maxMs = 15000 } = {}) {
  if (!SR) {
    return { promise: Promise.reject(new Error('unsupported')), stop: () => {} };
  }
  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  let finalText = '';
  let interimText = '';
  let stopTimer;

  const promise = new Promise((resolve, reject) => {
    let settled = false;
    const settle = (fn, v) => { if (!settled) { settled = true; clearTimeout(stopTimer); fn(v); } };

    rec.onresult = (e) => {
      interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else interimText += r[0].transcript;
      }
      onInterim?.((finalText + interimText).trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return settle(resolve, '');
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') return settle(reject, new Error('mic_denied'));
      if (e.error === 'audio-capture') return settle(reject, new Error('no_mic'));
      if (e.error === 'network') return settle(reject, new Error('network'));
      settle(reject, new Error(e.error || 'stt_error'));
    };
    rec.onend = () => settle(resolve, (finalText || interimText).trim());

    try {
      rec.start();
    } catch (err) {
      settle(reject, err);
    }
    stopTimer = setTimeout(() => rec.stop(), maxMs);
  });

  return { promise, stop: () => { try { rec.stop(); } catch { /* already stopped */ } } };
}
