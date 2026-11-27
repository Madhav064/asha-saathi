// One person in a list: avatar, name (+ name in the other script), details.
// Shared by the "which person?" picker and the Families tab.

import { personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName } from '../lib/i18n.jsx';
import Avatar from './Avatar.jsx';
import { ChevronRight } from './Icons.jsx';

export default function PersonRow({ person: p, meta, onClick, trailing }) {
  const { lang } = useLang();
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-stone-50 active:bg-stone-100 transition-colors"
    >
      <Avatar name={displayName(p, lang)} type={p.type} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          <span className="text-[16px] font-semibold text-ink">{displayName(p, lang)}</span>
          {altName(p, lang) && <span className="ml-1.5 text-[13px] text-stone-400">{altName(p, lang)}</span>}
        </span>
        <span className="block text-[13px] text-stone-500 truncate">{personSubtitle(p, lang)}</span>
        {meta && <span className="block text-[12px] text-stone-400 truncate">{meta}</span>}
      </span>
      {trailing}
      <ChevronRight size={18} className="text-stone-300 shrink-0" />
    </button>
  );
}
