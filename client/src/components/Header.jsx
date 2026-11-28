import { useEffect, useRef, useState } from 'react';
import { useLang, displayName } from '../lib/i18n.jsx';
import { speechSupport } from '../lib/speech.js';
import { MicSolid, SpeakerIcon, SpeakerOffIcon, DotsIcon, GlobeIcon, RefreshIcon, LogoutIcon } from './Icons.jsx';

export function engineLines(status, t) {
  const aiReady = status?.engines?.understanding?.options?.some((o) => o.id !== 'builtin' && o.ready);
  const whisper = status?.engines?.speechToText?.active === 'groq-whisper';
  return [whisper ? t('voiceWhisper') : speechSupport.stt ? t('voiceChip') : t('voiceChipNone'), aiReady ? t('aiOn') : t('aiOff')];
}

export default function Header({ asha, status, muted, onToggleMute, onSwitchLang, onSignOut, onResetDemo }) {
  const { lang, t } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menuOpen]);

  const village = lang === 'hi' ? asha?.village_hi || asha?.village : asha?.village;
  const iconBtn = 'w-10 h-10 rounded-full grid place-items-center text-white/90 hover:bg-white/10 active:bg-white/15 transition-colors';

  return (
    <header className="sticky top-0 z-20 bg-brand-700 text-white px-4 pt-[max(env(safe-area-inset-top),0.625rem)] pb-2.5">
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-xl bg-white/12 ring-1 ring-white/15 grid place-items-center shrink-0">
          <MicSolid size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[17px] font-semibold leading-tight truncate">{t('appName')}</h1>
          <p className="text-[13px] text-white/70 truncate">{asha ? `${displayName(asha, lang)} · ${village}` : ' '}</p>
        </div>
        <button
          type="button"
          onClick={onSwitchLang}
          aria-label={t('switchLang')}
          className="h-8 px-3 rounded-full border border-white/25 text-[13px] font-semibold hover:bg-white/10 transition-colors"
        >
          {lang === 'hi' ? 'EN' : 'हिन्दी'}
        </button>
        <button type="button" onClick={onToggleMute} aria-pressed={muted} aria-label={muted ? t('muteOn') : t('muteOff')} className={iconBtn}>
          {muted ? <SpeakerOffIcon /> : <SpeakerIcon />}
        </button>
        <div className="relative -mr-2" ref={menuRef}>
          <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-label={t('menu')} aria-expanded={menuOpen} className={iconBtn}>
            <DotsIcon />
          </button>
          {menuOpen && (
            <div role="menu" className="sheet absolute right-0 mt-2 w-64 rounded-2xl bg-white text-ink shadow-xl ring-1 ring-black/5 overflow-hidden">
              <MenuItem icon={<GlobeIcon size={18} />} onClick={() => { setMenuOpen(false); onSwitchLang(); }}>{t('switchLang')}</MenuItem>
              <MenuItem icon={<RefreshIcon size={18} />} onClick={() => { setMenuOpen(false); onResetDemo(); }}>{t('resetDemo')}</MenuItem>
              <MenuItem icon={<LogoutIcon size={18} />} onClick={() => { setMenuOpen(false); onSignOut(); }}>{t('signOut')}</MenuItem>
              {status && (
                <div className="px-4 py-3 bg-stone-50 text-[12px] leading-relaxed text-stone-500">
                  {engineLines(status, t).map((l) => <p key={l}>{l}</p>)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuItem({ icon, onClick, children }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className="w-full flex items-center gap-3 text-left px-4 py-3 text-[15px] hover:bg-stone-50 active:bg-stone-100 border-b border-stone-100">
      <span className="text-stone-500">{icon}</span>
      {children}
    </button>
  );
}
