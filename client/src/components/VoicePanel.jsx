// The big mic and everything that happens around it while listening.

import { useLang } from '../lib/i18n.jsx';
import { MicSolid } from './Icons.jsx';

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
    <section className="flex flex-col items-center pt-9 pb-2 px-6 text-center">
      <div className="relative w-40 h-40">
        {/* soft halo so the button reads as the one thing to press */}
        <span className={`absolute -inset-3 rounded-full transition-colors ${active ? 'bg-brand-100' : 'bg-brand-50'}`} />
        {listening && (<><span className="pulse-ring" /><span className="pulse-ring delay" /></>)}
        <button
          type="button"
          onClick={onMic}
          disabled={disabled || (busy && !listening)}
          aria-label={listening ? t('stopAria') : t('micAria')}
          className={`relative w-40 h-40 rounded-full grid place-items-center text-white transition
            shadow-[0_10px_30px_-8px_rgba(11,93,91,0.55)]
            ${active ? 'bg-brand-600 scale-95' : 'bg-brand-700 hover:bg-brand-600 active:scale-95'}
            disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400`}
        >
          {phase === 'thinking' ? (
            <span className="eq text-white" aria-hidden="true"><span /><span /><span /><span /></span>
          ) : (
            <MicSolid size={64} />
          )}
        </button>
      </div>
      <p className="mt-7 text-[26px] font-semibold text-brand-800 leading-tight" aria-live="polite">{label}</p>
      {listening && <p className="mt-1 text-[14px] text-stone-500">{t('pauseHint')}</p>}
      {!active && phase === 'idle' && (
        <div className="mt-3 max-w-xs">
          <p className="text-[14px] text-stone-500">{t('example')}</p>
          <p className="mt-1 text-[15px] text-stone-800 leading-snug">{t('exampleText')}</p>
          <p className="mt-2 text-[13px] text-stone-400">{t('askHint')} <span className="text-stone-600">{t('askExample')}</span></p>
        </div>
      )}
      {hintKey && (
        <p className="mt-3 text-[14px] text-brand-800 bg-brand-50 rounded-full px-3.5 py-1.5">{t(hintKey)}</p>
      )}
      {(listening || phase === 'thinking') && transcript && (
        <blockquote className="mt-5 w-full rounded-2xl bg-white ring-1 ring-stone-200 px-4 py-3 text-[17px] text-stone-800 text-left" aria-live="polite">
          “{transcript}”
        </blockquote>
      )}
    </section>
  );
}
