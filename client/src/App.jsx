import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setAshaId } from './lib/api.js';
import { cache, queue, flushQueue } from './lib/offline.js';
import { setMuted, speechSupport } from './lib/speech.js';
import { LangContext, makeT } from './lib/i18n.jsx';
import { useVisitFlow } from './hooks/useVisitFlow.js';
import Header, { engineLines } from './components/Header.jsx';
import Banner from './components/Banner.jsx';
import Avatar from './components/Avatar.jsx';
import AnswerCard from './components/AnswerCard.jsx';
import SummaryTiles from './components/SummaryTiles.jsx';
import { MicIcon, UsersIcon, ChevronRight } from './components/Icons.jsx';
import VoicePanel from './components/VoicePanel.jsx';
import ConfirmCard from './components/ConfirmCard.jsx';
import PersonPicker from './components/PersonPicker.jsx';
import TextFallback from './components/TextFallback.jsx';
import { LanguageScreen, SignupScreen } from './components/Onboarding.jsx';
import { PatientsList, PatientDetail, formatDate } from './components/Patients.jsx';
import { displayName, useLang as useLangCtx } from './lib/i18n.jsx';
import { buildReadback } from '@shared/readback.js';

// Device-local settings: chosen language and which ASHA profile is in use
const STORE_KEY = 'asha-saathi:v1';
const loadStore = () => {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
};
const saveStore = (s) => localStorage.setItem(STORE_KEY, JSON.stringify(s));

export default function App() {
  const [store, setStore] = useState(loadStore);
  const lang = store.lang || null;
  const t = useMemo(() => makeT(lang || 'hi'), [lang]);

  const update = useCallback((patch) => {
    setStore((s) => {
      const next = { ...s, ...patch };
      saveStore(next);
      return next;
    });
  }, []);

  if (store.ashaId) setAshaId(store.ashaId);

  // Keep every open tab on the same language/profile: without this, a tab
  // still showing an old screen can overwrite what another tab just saved.
  useEffect(() => {
    const onStorage = (e) => { if (e.key === STORE_KEY) setStore(loadStore()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLang = useCallback((l) => {
    update({ lang: l });
    if (store.ashaId) api.setLanguage(store.ashaId, l).catch(() => {});
  }, [store.ashaId, update]);

  const ctx = useMemo(() => ({ lang: lang || 'hi', t, setLang }), [lang, t, setLang]);
  const signOut = useCallback(() => { setAshaId(null); update({ ashaId: null, justSignedUp: false }); }, [update]);
  const signedUpSeen = useCallback(() => update({ justSignedUp: false }), [update]);
  document.documentElement.lang = lang || 'hi';

  let screen;
  if (!lang) {
    screen = <LanguageScreen onPick={(l) => update({ lang: l })} />;
  } else if (!store.ashaId) {
    screen = (
      <SignupScreen
        onBack={() => update({ lang: null })}
        onDone={(asha, { isNew }) => {
          setAshaId(asha.id);
          update({ ashaId: asha.id, justSignedUp: isNew });
        }}
      />
    );
  } else {
    screen = (
      <MainApp
        key={store.ashaId}
        justSignedUp={store.justSignedUp}
        onSignedUpSeen={signedUpSeen}
        onSignOut={signOut}
      />
    );
  }

  return <LangContext.Provider value={ctx}>{screen}</LangContext.Provider>;
}

function MainApp({ justSignedUp, onSignedUpSeen, onSignOut }) {
  const { lang, t, setLang } = useLangCtx();
  const [status, setStatus] = useState(null);
  const [people, setPeople] = useState([]);
  const [recent, setRecent] = useState([]);
  const [summary, setSummary] = useState(null);
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(() => queue.list());
  const [view, setView] = useState({ name: 'home' });
  const [muted, setMutedState] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState(justSignedUp ? t('sampleNote') : null);

  const refresh = useCallback(async () => {
    try {
      const [s, p, r, sum] = await Promise.all([api.status(), api.beneficiaries(), api.recentVisits(8), api.summary()]);
      setStatus(s);
      setSummary(sum);
      setPeople(p);
      setRecent(r);
      setLoadError(false);
      setOffline(false);
      cache.save({ status: s, people: p, recent: r, summary: sum });
    } catch (err) {
      // Profile no longer exists on the server (e.g. database was reset)
      if (err.status === 401) { onSignOut(); return; }
      if (err.offline) {
        // Keep working from the last copy saved on the phone
        const c = cache.load();
        if (c) { setStatus(c.status); setPeople(c.people); setRecent(c.recent); setSummary(c.summary); }
        setOffline(true);
        setLoadError(!c);
        return;
      }
      setLoadError(true);
    }
  }, [onSignOut]);

  useEffect(() => { refresh(); }, [refresh]);

  // Send visits saved offline as soon as the network is back
  useEffect(() => {
    const onQueue = () => setPending(queue.list());
    const trySync = async () => {
      if (!queue.list().length) return;
      const sent = await flushQueue();
      if (sent) { setNotice(t('synced', sent)); refresh(); setRefreshKey((k) => k + 1); }
    };
    window.addEventListener('asha-queue', onQueue);
    window.addEventListener('online', trySync);
    trySync();
    const timer = setInterval(trySync, 15000);
    return () => { window.removeEventListener('asha-queue', onQueue); window.removeEventListener('online', trySync); clearInterval(timer); };
  }, [refresh, t]);
  useEffect(() => { if (justSignedUp) onSignedUpSeen(); }, [justSignedUp, onSignedUpSeen]);

  const flow = useVisitFlow({
    people,
    lang,
    t,
    sttEngine: status?.engines?.speechToText?.active === 'groq-whisper' ? 'groq' : 'browser',
    onSaved: (d, info) => {
      if (info?.offline) {
        // Show it straight away in the list, marked as not sent yet
        setRecent((r) => [{
          id: `local-${info.payload.client_id}`, beneficiary_id: d.person.id, name: d.person.name, name_hi: d.person.name_hi,
          type: d.person.type, visited_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          fields: info.payload.fields, pending: true,
        }, ...r]);
        return;
      }
      refresh();
      setRefreshKey((k) => k + 1);
    },
    onPeopleChanged: refresh,
  });

  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };
  const switchLang = () => { flow.cancel(); setLang(lang === 'hi' ? 'en' : 'hi'); };
  const resetDemo = async () => {
    // This deletes every visit she recorded, so ask first
    if (!window.confirm(t('resetConfirm'))) return;
    flow.cancel();
    await api.resetDemo().catch(() => {});
    await refresh();
    setRefreshKey((k) => k + 1);
    setView({ name: 'home' });
    setNotice(t('resetDone'));
  };
  const inFlow = (['choose', 'asking', 'confirm', 'saving', 'saved'].includes(flow.phase) && flow.draft) || flow.phase === 'answer';

  return (
    <div className="min-h-full flex flex-col max-w-md mx-auto bg-paper">
      <Header
        asha={status?.asha}
        status={status}
        muted={muted}
        onToggleMute={toggleMute}
        onSwitchLang={switchLang}
        onSignOut={() => { flow.cancel(); onSignOut(); }}
        onResetDemo={resetDemo}
      />

      <div className="px-4 pt-3 grid gap-2 empty:hidden">
        {!speechSupport.secure && <Banner tone="warn">{t('secureWarn')}</Banner>}
        {loadError && (
          <Banner tone="error">
            {t('serverDown')} <button className="underline font-medium" onClick={refresh}>{t('retry')}</button>
          </Banner>
        )}
        {offline && <Banner tone="info">{t('offlineBanner')}</Banner>}
        {pending.length > 0 && <Banner tone="warn">{t('pendingSync', pending.length)}</Banner>}
        {notice && view.name === 'home' && !inFlow && (
          <Banner tone="ok" onClose={() => setNotice(null)} closeLabel={t('cancel')}>{notice}</Banner>
        )}
      </div>

      <main className="flex-1 pb-28">
        {view.name === 'home' && (
          <>
            {!inFlow && <VoicePanel flow={flow} disabled={!people.length} />}
            {inFlow && <div className="h-3" />}

            {flow.message && (
              <div className="px-4 mb-3">
                <Banner tone={flow.message.tone}>{flow.message.text}</Banner>
              </div>
            )}

            {flow.phase === 'choose' && <PersonPicker flow={flow} people={people} />}
            {['asking', 'confirm', 'saving', 'saved'].includes(flow.phase) && <ConfirmCard flow={flow} />}
            {flow.phase === 'answer' && (
              <AnswerCard
                answer={flow.answer}
                onClose={flow.closeAnswer}
                onOpenPerson={(id) => { flow.closeAnswer(); setView({ name: 'patient', id }); }}
              />
            )}

            {!inFlow && <TextFallback flow={flow} open={flow.showText} onOpen={() => flow.setShowText(true)} />}

            {!inFlow && summary && (
              <section className="px-4 pt-6">
                <SummaryTiles summary={summary} onAsk={flow.ask} />
              </section>
            )}

            {!inFlow && (
              <section className="px-4 pt-6">
                <div className="flex items-baseline justify-between mb-2">
                  <h2 className="text-[13px] font-semibold uppercase tracking-wider text-stone-500">{t('todayVisits')}</h2>
                  {recent.length > 0 && <span className="text-[13px] text-stone-400">{recent.length}</span>}
                </div>
                {!recent.length ? (
                  <p className="rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-[15px] text-stone-500">{t('noVisits')}</p>
                ) : (
                  <ul className="rounded-2xl bg-white ring-1 ring-stone-200/80 divide-y divide-stone-100 overflow-hidden">
                    {recent.map((v) => (
                      <li key={v.id}>
                        <button type="button" onClick={() => setView({ name: 'patient', id: v.beneficiary_id })}
                          className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-stone-50 active:bg-stone-100 transition-colors">
                          <span className="relative">
                            <Avatar name={displayName(v, lang)} type={v.type} size={36} />
                            {v.danger?.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-red-500 ring-2 ring-white" aria-label={t('highRisk')} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="font-semibold text-ink truncate">{displayName(v, lang)}</span>
                              <span className={`text-[12px] shrink-0 ${v.pending ? 'text-amber-700' : 'text-stone-400'}`}>{v.pending ? t('pendingShort') : formatDate(v.visited_at, lang)}</span>
                            </span>
                            <span className="block text-[14px] text-stone-600 line-clamp-2 leading-snug">
                              {buildReadback(v.fields, null, { question: false, lang }) || '—'}
                            </span>
                          </span>
                          <ChevronRight size={18} className="text-stone-300 shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {status && (
                  <p className="mt-6 text-center text-[12px] text-stone-400">{engineLines(status, t).join(' · ')}</p>
                )}
              </section>
            )}
          </>
        )}

        {view.name === 'patients' && (
          <PatientsList
            people={people}
            onOpen={(id) => setView({ name: 'patient', id })}
            onAdded={async (p) => { await refresh(); setView({ name: 'patient', id: p.id }); }}
          />
        )}
        {view.name === 'patient' && (
          <PatientDetail id={view.id} refreshKey={refreshKey} onBack={() => setView({ name: 'patients' })} />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/95 backdrop-blur border-t border-stone-200 grid grid-cols-2 px-6 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)]" aria-label="Main">
        <NavButton active={view.name === 'home'} onClick={() => setView({ name: 'home' })} icon={<MicIcon size={22} />} label={t('navVisit')} />
        <NavButton active={view.name !== 'home'} onClick={() => { flow.cancel(); setView({ name: 'patients' }); }} icon={<UsersIcon size={22} />} label={t('navFamilies')} />
      </nav>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`h-14 flex flex-col items-center justify-center gap-0.5 text-[13px] font-semibold transition-colors ${active ? 'text-brand-700' : 'text-stone-400 hover:text-stone-600'}`}>
      <span className={`grid place-items-center h-8 w-14 rounded-full transition-colors ${active ? 'bg-brand-50' : ''}`}>{icon}</span>
      {label}
    </button>
  );
}
