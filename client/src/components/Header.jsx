import { useEffect, useRef, useState } from 'react';
import { useLang, displayName } from '../lib/i18n.jsx';
import { speechSupport } from '../lib/speech.js';

export default function Header({ asha, status, muted, onToggleMute, onSwitchLang, onSignOut, onResetDemo }) {
  const { lang, t } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const understanding = status?.engines?.understanding;
  const aiReady = understanding?.options?.some((o) => o.id !== 'builtin' && o.ready);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  const village = lang === 'hi' ? asha?.village_hi || asha?.village : asha?.village;

  return (
    <header className="bg-brand-700 text-white px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 shadow-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/icon.svg" alt="" className="w-9 h-9 rounded-lg ring-1 ring-white/20" />
          <div className="min-w-0">
            <h1 className="text-lg font-bold leading-tight truncate">{t('appName')} <span className="hidden min-[420px]:inline font-normal text-white/70 text-sm">{t('appNameAlt')}</span></h1>
            <p className="text-sm text-white/80 truncate">{asha ? `${displayName(asha, lang)} · ${village}` : '…'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSwitchLang}
            aria-label={t('switchLang')}
            className="h-11 min-w-11 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-bold"
          >
            {lang === 'hi' ? 'EN' : 'हि'}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? t('muteOn') : t('muteOff')}
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/25 grid place-items-center"
          >
            {muted ? <SpeakerOff /> : <SpeakerOn />}
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={t('menu')}
              aria-expanded={menuOpen}
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center text-xl leading-none"
            >
              ⋮
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white text-ink shadow-xl border border-stone-200 overflow-hidden z-20" role="menu">
                <MenuItem onClick={() => { setMenuOpen(false); onSwitchLang(); }}>🌐 {t('switchLang')}</MenuItem>
                <MenuItem onClick={() => { setMenuOpen(false); onResetDemo(); }}>↺ {t('resetDemo')}</MenuItem>
                <MenuItem onClick={() => { setMenuOpen(false); onSignOut(); }}>👤 {t('signOut')}</MenuItem>
              </div>
            )}
          </div>
        </div>
      </div>
      {status && (
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-white/10 px-2 py-0.5">{speechSupport.stt ? t('voiceChip') : t('voiceChipNone')}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5" title="Optional AI engines need a key">
            {aiReady ? t('aiOn') : t('aiOff')}
          </span>
        </div>
      )}
    </header>
  );
}

function MenuItem({ onClick, children }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="w-full text-left px-4 py-3 text-[15px] hover:bg-stone-50 active:bg-stone-100 border-b border-stone-100 last:border-0">
      {children}
    </button>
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
