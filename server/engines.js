// Which speech / understanding engines are available.
// Every engine except the built-in ones needs a key; with no key the app
// still works fully and the UI shows "key not set" for that engine.

const has = (name) => Boolean(process.env[name] && !/^your-.*-here$/.test(process.env[name]));

export function engineStatus() {
  const keys = {
    groq: has('GROQ_API_KEY'),
    gemini: has('GEMINI_API_KEY'),
    wispr: has('WISPR_API_KEY'),
  };
  const note = (ready) => (ready ? null : 'key not set');
  return {
    keys,
    speechToText: {
      // Groq Whisper is used when its key is set; otherwise the browser's recognition
      active: keys.groq ? 'groq-whisper' : 'browser',
      options: [
        { id: 'browser', label: 'Browser speech recognition', ready: true },
        { id: 'groq-whisper', label: 'Groq Whisper', ready: keys.groq, note: note(keys.groq) },
        { id: 'wispr', label: 'Wispr Flow (approval-only API, not wired yet)', ready: false, note: keys.wispr ? 'not wired yet' : 'key not set' },
      ],
    },
    understanding: {
      active: keys.groq ? 'builtin+groq' : keys.gemini ? 'builtin+gemini' : 'builtin',
      options: [
        { id: 'builtin', label: 'Built-in Hinglish parser (offline)', ready: true },
        { id: 'groq', label: 'Groq LLM', ready: keys.groq, note: note(keys.groq) },
        { id: 'gemini', label: 'Gemini', ready: keys.gemini, note: note(keys.gemini) },
      ],
    },
  };
}
