import { useCallback, useEffect, useState } from 'react';
import { api } from './lib/api.js';
import { setMuted, speechSupport } from './lib/speech.js';
import { useVisitFlow } from './hooks/useVisitFlow.js';
import Header from './components/Header.jsx';
import VoicePanel from './components/VoicePanel.jsx';
import ConfirmCard from './components/ConfirmCard.jsx';
import PersonPicker from './components/PersonPicker.jsx';
import TextFallback from './components/TextFallback.jsx';
import { PatientsList, PatientDetail, formatDate } from './components/Patients.jsx';
import { buildReadback } from '@shared/readback.js';

const TONE = {
  info: 'bg-brand-50 text-brand-800 border-brand-100',
  warn: 'bg-amber-50 text-amber-900 border-amber-200',
  error: 'bg-red-50 text-red-800 border-red-200',
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export default function App() {
  const [status, setStatus] = useState(null);
  const [people, setPeople] = useState([]);
  const [recent, setRecent] = useState([]);
  const [view, setView] = useState({ name: 'home' });
  const [muted, setMutedState] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const [s, p, r] = await Promise.all([api.status(), api.beneficiaries(), api.recentVisits(8)]);
      setStatus(s);
      setPeople(p);
      setRecent(r);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const flow = useVisitFlow({
    people,
    onSaved: () => { refresh(); setRefreshKey((k) => k + 1); },
  });

  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };
  const goHome = () => setView({ name: 'home' });
  const inFlow = ['choose', 'asking', 'confirm', 'saving', 'saved'].includes(flow.phase) && flow.draft;

  return (
    <div className="min-h-full flex flex-col max-w-md mx-auto bg-paper shadow-sm">
      <Header asha={status?.asha} status={status} muted={muted} onToggleMute={toggleMute} />

      {!speechSupport.secure && (
        <p className="m-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          माइक के लिए यह पेज https:// या localhost पर खोलें। अभी लिखकर दर्ज कर सकती हैं।
        </p>
      )}
      {loadError && (
        <p className="m-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          सर्वर से जुड़ नहीं पाए। <button className="underline" onClick={refresh}>फिर कोशिश करें</button>
        </p>
      )}

      <main className="flex-1 pb-24">
        {view.name === 'home' && (
          <>
            {!inFlow && <VoicePanel flow={flow} disabled={!people.length} />}
            {inFlow && <div className="h-3" />}

            {flow.message && (
              <p role="status" className={`mx-4 mb-3 rounded-xl border px-4 py-3 text-[16px] ${TONE[flow.message.tone]}`}>
                {flow.message.text}
              </p>
            )}

            {flow.phase === 'choose' && <PersonPicker flow={flow} people={people} />}
            {['asking', 'confirm', 'saving', 'saved'].includes(flow.phase) && <ConfirmCard flow={flow} />}

            {!inFlow && (
              <TextFallback flow={flow} open={flow.showText} onOpen={() => flow.setShowText(true)} />
            )}

            {!inFlow && (
              <section className="px-4 pt-2">
                <h2 className="text-lg font-bold mb-2">आज की विज़िट</h2>
                {!recent.length && <p className="text-stone-500 text-[15px]">अभी कोई विज़िट नहीं। माइक दबाकर पहली विज़िट दर्ज करें।</p>}
                <ul className="grid gap-2">
                  {recent.map((v) => (
                    <li key={v.id}>
                      <button type="button" onClick={() => setView({ name: 'patient', id: v.beneficiary_id })}
                        className="w-full text-left rounded-xl bg-white border border-stone-200 px-4 py-3 active:bg-stone-50">
                        <div className="flex justify-between text-xs text-stone-500">
                          <span className="font-semibold text-stone-800 text-[15px]">{v.name_hi}</span>
                          <span>{formatDate(v.visited_at)}</span>
                        </div>
                        <p className="text-[15px] text-stone-700 mt-0.5 line-clamp-2">
                          {buildReadback(v.fields, null, { question: false }) || '—'}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {view.name === 'patients' && <PatientsList people={people} onOpen={(id) => setView({ name: 'patient', id })} />}
        {view.name === 'patient' && (
          <PatientDetail id={view.id} refreshKey={refreshKey} onBack={() => setView({ name: 'patients' })} />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white border-t border-stone-200 grid grid-cols-2 pb-[env(safe-area-inset-bottom)]" aria-label="मुख्य">
        <NavButton active={view.name === 'home'} onClick={goHome} icon="🎙" label="विज़िट" />
        <NavButton active={view.name !== 'home'} onClick={() => { flow.cancel(); setView({ name: 'patients' }); }} icon="👪" label="परिवार" />
      </nav>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`h-16 flex flex-col items-center justify-center text-[15px] font-semibold ${active ? 'text-brand-700' : 'text-stone-500'}`}>
      <span className="text-xl leading-none" aria-hidden="true">{icon}</span>
      {label}
    </button>
  );
}
