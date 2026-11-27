export default function Header({ asha, status, muted, onToggleMute }) {
  const understanding = status?.engines?.understanding;
  const aiReady = understanding?.options?.some((o) => o.id !== 'builtin' && o.ready);
  return (
    <header className="bg-brand-700 text-white px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/icon.svg" alt="" className="w-9 h-9 rounded-lg ring-1 ring-white/20" />
          <div className="min-w-0">
            <h1 className="text-lg font-bold leading-tight">आशा साथी <span className="font-normal text-white/70 text-sm">ASHA Saathi</span></h1>
            <p className="text-sm text-white/80 truncate">
              {asha ? `${asha.name_hi} · ${asha.village_hi}` : '…'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={muted}
          aria-label={muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
          className="shrink-0 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/25 grid place-items-center"
        >
          {muted ? <SpeakerOff /> : <SpeakerOn />}
        </button>
      </div>
      {status && (
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-white/10 px-2 py-0.5">🎙 आवाज़: ब्राउज़र (hi-IN)</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5" title="Optional AI engines need a key">
            {aiReady ? '✨ AI समझ: चालू' : '🧠 समझ: बिल्ट-इन पार्सर · AI key not set'}
          </span>
        </div>
      )}
    </header>
  );
}

function SpeakerOn() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function SpeakerOff() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  );
}
