// Shown when the name was unclear or matched more than one person.

import { useMemo, useState } from 'react';
import { useLang } from '../lib/i18n.jsx';
import PersonRow from './PersonRow.jsx';
import { MicIcon, PlusIcon, SearchIcon } from './Icons.jsx';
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
      <section className="sheet mx-4 mb-4 rounded-2xl bg-white ring-1 ring-stone-200/80 shadow-sm overflow-hidden">
        <div className="px-4 pt-4">
          <h2 className="text-[19px] font-semibold text-ink">{t('addTitle')}</h2>
          {draft?.raw && <p className="mt-0.5 text-[13px] text-stone-400 italic line-clamp-2">{t('heard')}: “{draft.raw}”</p>}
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
    <section className="sheet mx-4 mb-4 rounded-2xl bg-white ring-1 ring-stone-200/80 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 pb-3">
        <h2 className="text-[19px] font-semibold text-ink leading-snug">{candidates.length ? t('pickWhich') : t('pickNotFound')}</h2>
        {draft?.raw && <p className="mt-0.5 text-[13px] text-stone-400 italic truncate">{t('heard')}: “{draft.raw}”</p>}
        {listeningFor === 'choose' && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50 text-brand-800 text-[13px] px-3 py-1">
            <MicIcon size={14} />{t('pickHint')}
          </p>
        )}
      </div>

      {!candidates.length && (
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={flow.startAdd}
            className="w-full min-h-13 rounded-xl bg-brand-700 hover:bg-brand-600 text-white text-[16px] font-semibold px-4 py-3 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <PlusIcon size={20} />
            {draft?.newName ? t('addNewNamed', draft.newName) : t('addNew')}
          </button>
          <div className="mt-3 flex items-center gap-3 text-[12px] text-stone-400">
            <span className="h-px flex-1 bg-stone-200" />{t('orPickBelow')}<span className="h-px flex-1 bg-stone-200" />
          </div>
          <label className="mt-3 flex items-center gap-2 h-11 rounded-xl ring-1 ring-stone-200 px-3 focus-within:ring-2 focus-within:ring-brand-500">
            <SearchIcon size={18} className="text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchName')}
              className="flex-1 min-w-0 bg-transparent text-[16px] outline-none"
            />
          </label>
        </div>
      )}

      <ul className="border-t border-stone-100 divide-y divide-stone-100 max-h-80 overflow-y-auto">
        {list.map((p) => (
          <li key={p.id}><PersonRow person={p} onClick={() => flow.choosePerson(p)} /></li>
        ))}
      </ul>

      <div className="p-4 grid gap-2 border-t border-stone-100">
        {candidates.length > 0 && (
          <button type="button" onClick={flow.startAdd}
            className="h-12 rounded-xl ring-1 ring-brand-200 text-brand-800 text-[15px] font-medium inline-flex items-center justify-center gap-2 hover:bg-brand-50 transition-colors">
            <PlusIcon size={18} />{t('addNew')}
          </button>
        )}
        <button type="button" onClick={flow.cancel}
          className="h-12 rounded-xl ring-1 ring-stone-200 text-stone-500 text-[15px] hover:bg-stone-50 transition-colors">
          {t('cancel')}
        </button>
      </div>
    </section>
  );
}
