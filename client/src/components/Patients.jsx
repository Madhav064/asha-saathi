// Families list and one person's record with visit history.

import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName, LANGS } from '../lib/i18n.jsx';
import { matchesQuery } from './PersonPicker.jsx';
import AddPerson from './AddPerson.jsx';
import PersonRow from './PersonRow.jsx';
import Avatar from './Avatar.jsx';
import { PlusIcon, SearchIcon, ChevronLeft, MicIcon, KeyboardIcon, AlertIcon } from './Icons.jsx';
import { buildReadback } from '@shared/readback.js';

const GROUPS = ['pregnant', 'child', 'other'];

export function PatientsList({ people, onOpen, onAdded }) {
  const { lang, t } = useLang();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const shown = useMemo(() => people.filter((p) => matchesQuery(p, q)), [people, q]);

  return (
    <section className="px-4 pt-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-[22px] font-semibold text-ink">
          {t('myFamilies')} <span className="text-stone-400 text-[16px] font-normal">{people.length}</span>
        </h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)}
            className="h-10 pl-3 pr-4 rounded-full bg-brand-700 hover:bg-brand-600 text-white text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors">
            <PlusIcon size={18} />{t('addNew')}
          </button>
        )}
      </div>

      {adding && (
        <div className="sheet mb-4 rounded-2xl bg-white ring-1 ring-stone-200/80 shadow-sm">
          <h3 className="px-4 pt-4 text-[19px] font-semibold text-ink">{t('addTitle')}</h3>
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

      <label className="flex items-center gap-2 h-12 mb-4 rounded-xl bg-white ring-1 ring-stone-200 px-3.5 focus-within:ring-2 focus-within:ring-brand-500">
        <SearchIcon size={18} className="text-stone-400" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchName')}
          className="flex-1 min-w-0 bg-transparent text-[16px] outline-none" />
      </label>

      {GROUPS.map((g) => {
        const group = shown.filter((p) => p.type === g);
        if (!group.length) return null;
        return (
          <div key={g} className="mb-5">
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-stone-500">
              {TYPE_BADGE[g][lang]} <span className="font-normal text-stone-400">{group.length}</span>
            </h3>
            <ul className="rounded-2xl bg-white ring-1 ring-stone-200/80 divide-y divide-stone-100 overflow-hidden">
              {group.map((p) => (
                <li key={p.id}>
                  <PersonRow
                    person={p}
                    onClick={() => onOpen(p.id)}
                    meta={[p.last_bp && `${t('bpShort')} ${p.last_bp}`, p.visit_count && t('visitsCount', p.visit_count)].filter(Boolean).join(' · ')}
                    trailing={p.high_risk && (
                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-red-100 text-red-700">{t('highRisk')}</span>
                    )}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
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

  const back = (
    <button type="button" onClick={onBack} className="-ml-1 mb-3 inline-flex items-center gap-1 text-brand-700 text-[15px] py-1">
      <ChevronLeft size={18} />{t('allFamilies')}
    </button>
  );
  if (p === false) return <section className="px-4 pt-4">{back}<p className="text-stone-500">{t('notFound')}</p></section>;
  if (!p) return <section className="px-4 pt-4">{back}<p className="text-stone-400">{t('loading')}</p></section>;

  const facts = [
    p.last_bp && [t('lastBp'), p.last_bp],
    p.type === 'child' && [t('vaccinesLabel'), t('vaccinesGiven', p.vaccines_given.length)],
    [t('visits'), String(p.visits.length)],
  ].filter(Boolean);
  const note = lang === 'hi' ? p.notes_hi || p.notes : p.notes;

  return (
    <section className="px-4 pt-4">
      {back}
      <div className="rounded-2xl bg-white ring-1 ring-stone-200/80 p-4">
        <div className="flex items-center gap-3">
          <Avatar name={displayName(p, lang)} type={p.type} size={52} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px] font-semibold text-ink leading-tight truncate">{displayName(p, lang)}</h2>
            {altName(p, lang) && <p className="text-[14px] text-stone-400">{altName(p, lang)}</p>}
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${TYPE_BADGE[p.type].cls}`}>{TYPE_BADGE[p.type][lang]}</span>
        </div>
        <p className="mt-2 text-[15px] text-stone-600">{personSubtitle(p, lang)}</p>
        <dl className={`mt-4 grid gap-2 ${facts.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-stone-50 px-3 py-2">
              <dt className="text-[11px] text-stone-500">{label}</dt>
              <dd className="text-[16px] font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {p.high_risk && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 text-red-800 px-3 py-2 text-[14px]">
            <AlertIcon size={16} className="mt-0.5 shrink-0" />
            <span><span className="font-semibold">{t('highRisk')}</span>{p.risk_reason?.[lang] ? ` · ${p.risk_reason[lang]}` : ''}</span>
          </p>
        )}
        {note && <p className="mt-3 text-[14px] text-stone-600 bg-stone-50 rounded-xl px-3 py-2">{note}</p>}
      </div>

      <h3 className="mt-6 mb-2 text-[13px] font-semibold uppercase tracking-wider text-stone-500">{t('visits')}</h3>
      {!p.visits.length ? (
        <p className="rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-[15px] text-stone-500">{t('noVisitsYet')}</p>
      ) : (
        <ol className="relative ml-2 border-l border-stone-200">
          {p.visits.map((v) => (
            <li key={v.id} className="relative pl-5 pb-4 last:pb-0">
              <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-paper ${v.danger?.length ? 'bg-red-500' : 'bg-brand-500'}`} />
              <div className="flex items-center justify-between text-[12px] text-stone-400">
                <span>{formatDate(v.visited_at, lang)}</span>
                <span className="inline-flex items-center gap-1">
                  {v.source === 'voice' ? <MicIcon size={13} /> : <KeyboardIcon size={13} />}
                  {v.source === 'voice' ? t('byVoice') : t('byText')}
                </span>
              </div>
              <div className="mt-1 rounded-xl bg-white ring-1 ring-stone-200/80 px-3.5 py-2.5">
                <p className="text-[15px] text-ink leading-snug">{buildReadback(v.fields, null, { question: false, lang }) || '—'}</p>
                {v.danger?.length > 0 && (
                  <p className="mt-1 flex items-center gap-1.5 text-[13px] text-red-700"><AlertIcon size={13} />{v.danger.map((d) => d[lang]).join(', ')}</p>
                )}
                {v.raw_text && <p className="mt-1 text-[12px] text-stone-400 italic">“{v.raw_text}”</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function formatDate(sqlDate, lang = 'hi') {
  const d = new Date(sqlDate.replace(' ', 'T') + 'Z');
  return d.toLocaleString(LANGS[lang]?.locale || 'hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
