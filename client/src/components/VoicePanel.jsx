// The big mic and everything that happens around it while listening.

import { useLang } from '../lib/i18n.jsx';

const HINT_KEY = { visit: 'hintVisit', confirm: 'hintConfirm', choose: 'hintChoose' };

export default function VoicePanel({ flow, disabled }) {
  const { t } = useLang();
  const { phase, listeningFor, transcript } = flow;
  const listening = Boolean(listeningFor);
  const busy = ['prompt', 'thinking', 'saving'].includes(phase);
  const active = listening || busy;

  const onMic = () => {
    if (listening) flow.stopListening();
    else if (phase === 'idle' || phase === 'saved') flow.startVisit();
  };

  let label = t('speak');
  if (phase === 'prompt') label = t('listenPrompt');
  if (listening) label = t('listening');
  if (phase === 'thinking') label = t('thinking');

  const hintKey = HINT_KEY[listeningFor];

  return (
    <section className="flex flex-col items-center pt-8 pb-6 px-4">
      <div className="relative w-44 h-44">
        {listening && (<><span className="ring" /><span className="ring delay" /></>)}
        <button
          type="button"
          onClick={onMic}
          disabled={disabled || (busy && !listening)}
          aria-label={listening ? t('stopAria') : t('micAria')}
          className={`relative w-44 h-44 rounded-full grid place-items-center text-white shadow-xl transition
            ${active ? 'bg-brand-600 scale-95' : 'bg-brand-700 hover:bg-brand-600 active:scale-95'}
            disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400`}
        >
          {phase === 'thinking' ? (
            <span className="eq text-white" aria-hidden="true"><span /><span /><span /><span /></span>
          ) : (
            <MicIcon />
          )}
        </button>
      </div>
      <p className="mt-5 text-2xl font-bold text-brand-800" aria-live="polite">{label}</p>
      {listening && <p className="mt-1 text-sm text-stone-600">{t('pauseHint')}</p>}
      {!active && phase === 'idle' && (
        <p className="mt-2 text-center text-[15px] text-stone-600 max-w-xs leading-snug">
          {t('example')} <br />
          <span className="text-stone-800 font-medium">{t('exampleText')}</span>
        </p>
      )}
      {hintKey && (
        <p className="mt-2 text-center text-sm text-brand-800 bg-brand-50 rounded-lg px-3 py-1.5">{t(hintKey)}</p>
      )}
      {(listening || phase === 'thinking') && transcript && (
        <blockquote className="mt-4 w-full max-w-sm rounded-xl bg-white border border-stone-200 px-4 py-3 text-lg text-stone-800 shadow-sm" aria-live="polite">
          “{transcript}”
        </blockquote>
      )}
    </section>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-20 h-20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21M8.5 21h7" />
    </svg>
  );
}
