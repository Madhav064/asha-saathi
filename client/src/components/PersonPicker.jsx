// Shown when the name was unclear or matched more than one person.

import { useMemo, useState } from 'react';
import { TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName } from '../lib/i18n.jsx';
import AddPerson from './AddPerson.jsx';

export function matchesQuery(p, query) {
  const q = query.trim().toLowerCase();
  return !q || p.name.toLowerCase().includes(q) || (p.name_hi || '').includes(query.trim());
}

export default function PersonPicker({ flow, people }) {
  const { lang, t } = useLang();
  const { draft, listeningFor } = flow;
  const [query, setQuery] = useState('');
  const candidates = draft?.candidates ?? [];
  const list = useMemo(
    () => (candidates.length ? candidates : people.filter((p) => matchesQuery(p, query))),
    [candidates, people, query],
  );

  if (flow.adding) {
    return (
      <section className="sheet mx-4 mb-4 rounded-2xl bg-white shadow-lg border border-brand-200 overflow-hidden">
        <div className="px-4 py-3 bg-brand-50 border-b border-brand-100">
          <h2 className="text-lg font-bold text-brand-800">{t('addTitle')}</h2>
          {draft?.raw && <p className="text-sm text-brand-800/80 line-clamp-2">{t('heard')}: “{draft.raw}”</p>}
        </div>
        <AddPerson
          initialName={draft?.newName || ''}
          fields={draft?.fields}
          submitLabel={t('addContinue')}
          onSave={flow.addPerson}
          onCancel={flow.cancelAdd}
        />
      </section>
    );
  }

  return (
    <section className="sheet mx-4 mb-4 rounded-2xl bg-white shadow-lg border border-amber-200 overflow-hidden">
      <div className="px-4 py-3 bg-amber-50 border-b border-amber-100">
        <h2 className="text-lg font-bold text-amber-900">{candidates.length ? t('pickWhich') : t('pickNotFound')}</h2>
        {draft?.raw && <p className="text-sm text-amber-800 truncate">{t('heard')}: “{draft.raw}”</p>}
        {listeningFor === 'choose' && <p className="text-sm text-brand-700 mt-1">{t('pickHint')}</p>}
      </div>
      {!candidates.length && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={flow.startAdd}
            className="w-full min-h-14 rounded-xl bg-brand-700 hover:bg-brand-600 text-white text-lg font-bold px-4 py-3 shadow"
          >
            {draft?.newName ? t('addNewNamed', draft.newName) : t('addNew')}
          </button>
          <p className="mt-2 text-center text-sm text-stone-500">{t('orPickBelow')}</p>
        </div>
      )}
      {!candidates.length && (
        <div className="px-4 pt-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchName')}
            className="w-full h-11 rounded-lg border-2 border-stone-200 px-3 text-lg focus:border-brand-500 outline-none"
          />
        </div>
      )}
      <ul className="p-3 grid gap-2 max-h-80 overflow-y-auto">
        {list.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => flow.choosePerson(p)}
              className="w-full text-left rounded-xl border-2 border-stone-200 hover:border-brand-500 active:bg-brand-50 px-4 py-3 flex items-center justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="block text-lg font-bold text-ink">{displayName(p, lang)} <span className="text-sm font-normal text-stone-500">{altName(p, lang)}</span></span>
                <span className="block text-sm text-stone-600">{personSubtitle(p, lang)}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${TYPE_BADGE[p.type].cls}`}>{TYPE_BADGE[p.type][lang]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-4 grid gap-2">
        {candidates.length > 0 && (
          <button type="button" onClick={flow.startAdd} className="w-full h-12 rounded-xl border-2 border-brand-200 text-brand-800 text-[16px] font-semibold">
            {t('addNew')}
          </button>
        )}
        <button type="button" onClick={flow.cancel} className="w-full h-12 rounded-xl border-2 border-stone-200 text-stone-600 text-lg">
          {t('cancel')}
        </button>
      </div>
    </section>
  );
}
