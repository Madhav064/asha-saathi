// Families list and one person's record with visit history.

import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName, LANGS } from '../lib/i18n.jsx';
import { matchesQuery } from './PersonPicker.jsx';
import AddPerson from './AddPerson.jsx';
import { buildReadback } from '@shared/readback.js';

export function PatientsList({ people, onOpen, onAdded }) {
  const { lang, t } = useLang();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const shown = useMemo(() => people.filter((p) => matchesQuery(p, q)), [people, q]);

  return (
    <section className="px-4 py-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-xl font-bold">{t('myFamilies')} <span className="text-stone-500 text-base font-normal">({people.length})</span></h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="h-11 px-3 rounded-xl bg-brand-700 text-white text-[15px] font-semibold">
            {t('addNew')}
          </button>
        )}
      </div>
      {adding && (
        <div className="mb-4 rounded-2xl bg-white border border-brand-200 shadow-sm">
          <h3 className="px-4 pt-4 text-lg font-bold text-brand-800">{t('addTitle')}</h3>
          <AddPerson
            onCancel={() => setAdding(false)}
            onSave={async (profile) => {
              const created = await api.createBeneficiary(profile);
              setAdding(false);
              await onAdded?.(created);
            }}
          />
        </div>
      )}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchName')}
        className="w-full h-12 mb-3 rounded-xl border-2 border-stone-200 bg-white px-3 text-lg focus:border-brand-500 outline-none" />
      <ul className="grid gap-2">
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onOpen(p.id)}
              className="w-full text-left rounded-xl bg-white border border-stone-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3 active:bg-stone-50">
              <span className="min-w-0">
                <span className="block text-lg font-bold">{displayName(p, lang)} <span className="text-sm font-normal text-stone-500">{altName(p, lang)}</span></span>
                <span className="block text-sm text-stone-600">{personSubtitle(p, lang)}</span>
                <span className="block text-xs text-stone-500 mt-0.5">
                  {[p.last_bp && `${t('bpShort')} ${p.last_bp}`, p.visit_count && t('visitsCount', p.visit_count)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1 shrink-0">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TYPE_BADGE[p.type].cls}`}>{TYPE_BADGE[p.type][lang]}</span>
                {p.high_risk && <span className="rounded-full px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-800">{t('highRisk')}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PatientDetail({ id, onBack, refreshKey }) {
  const { lang, t } = useLang();
  const [p, setP] = useState(null);
  useEffect(() => {
    let alive = true;
    api.beneficiary(id).then((d) => alive && setP(d)).catch(() => alive && setP(false));
    return () => { alive = false; };
  }, [id, refreshKey]);

  if (p === false) return <p className="p-4">{t('notFound')}</p>;
  if (!p) return <p className="p-4 text-stone-500">{t('loading')}</p>;

  return (
    <section className="px-4 py-4">
      <button type="button" onClick={onBack} className="mb-3 text-brand-700 text-[15px] py-1">{t('allFamilies')}</button>
      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{displayName(p, lang)}</h2>
            <p className="text-stone-500">{altName(p, lang)}</p>
            <p className="text-stone-700 mt-1">{personSubtitle(p, lang)}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TYPE_BADGE[p.type].cls}`}>{TYPE_BADGE[p.type][lang]}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {p.last_bp && <Info label={t('lastBp')} value={p.last_bp} />}
          {p.type === 'child' && <Info label={t('vaccinesLabel')} value={t('vaccinesGiven', p.vaccines_given.length)} />}
          {p.notes && <Info label={t('note')} value={lang === 'hi' ? p.notes_hi || p.notes : p.notes} wide />}
        </dl>
      </div>

      <h3 className="mt-5 mb-2 text-lg font-bold">{t('visits')} <span className="text-stone-500 font-normal">({p.visits.length})</span></h3>
      {!p.visits.length && <p className="text-stone-500">{t('noVisitsYet')}</p>}
      <ol className="grid gap-2">
        {p.visits.map((v) => (
          <li key={v.id} className="rounded-xl bg-white border border-stone-200 px-4 py-3">
            <div className="text-xs text-stone-500 flex justify-between">
              <span>{formatDate(v.visited_at, lang)}</span>
              <span>{v.source === 'voice' ? t('byVoice') : t('byText')}</span>
            </div>
            <p className="mt-1 text-[16px]">{buildReadback(v.fields, null, { question: false, lang }) || '—'}</p>
            {v.raw_text && <p className="mt-1 text-xs text-stone-500 italic">“{v.raw_text}”</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Info({ label, value, wide }) {
  return (
    <div className={`rounded-lg bg-stone-50 px-3 py-2 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-stone-500 text-xs">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

export function formatDate(sqlDate, lang = 'hi') {
  const d = new Date(sqlDate.replace(' ', 'T') + 'Z');
  return d.toLocaleString(LANGS[lang]?.locale || 'hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
