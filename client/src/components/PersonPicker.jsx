// Shown when the name was unclear or matched more than one person.

import { useMemo, useState } from 'react';
import { TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName } from '../lib/i18n.jsx';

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

  return (
    <section className="sheet mx-4 mb-4 rounded-2xl bg-white shadow-lg border border-amber-200 overflow-hidden">
      <div className="px-4 py-3 bg-amber-50 border-b border-amber-100">
        <h2 className="text-lg font-bold text-amber-900">{candidates.length ? t('pickWhich') : t('pickNotFound')}</h2>
        {draft?.raw && <p className="text-sm text-amber-800 truncate">{t('heard')}: “{draft.raw}”</p>}
        {listeningFor === 'choose' && <p className="text-sm text-brand-700 mt-1">{t('pickHint')}</p>}
      </div>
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
      <div className="px-4 pb-4">
        <button type="button" onClick={flow.cancel} className="w-full h-12 rounded-xl border-2 border-stone-200 text-stone-600 text-lg">
          {t('cancel')}
        </button>
      </div>
    </section>
  );
}
