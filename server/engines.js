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
  return {
    keys,
    speechToText: {
      active: 'browser',
      options: [
        { id: 'browser', label: 'Browser speech recognition (hi-IN)', ready: true },
        { id: 'groq-whisper', label: 'Groq Whisper', ready: keys.groq, note: keys.groq ? null : 'key not set' },
        { id: 'wispr', label: 'Wispr Flow', ready: keys.wispr, note: keys.wispr ? null : 'key not set' },
      ],
    },
    understanding: {
      active: 'builtin',
      options: [
        { id: 'builtin', label: 'Built-in Hinglish parser (offline)', ready: true },
        { id: 'groq', label: 'Groq LLM', ready: keys.groq, note: keys.groq ? null : 'key not set' },
        { id: 'gemini', label: 'Gemini', ready: keys.gemini, note: keys.gemini ? null : 'key not set' },
      ],
    },
  };
}
