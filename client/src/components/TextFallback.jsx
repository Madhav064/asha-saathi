// Typing fallback: for noisy places, no mic permission, or browsers without
// speech recognition. The text goes through exactly the same parser.

import { useState } from 'react';
import { useLang } from '../lib/i18n.jsx';
import { KeyboardIcon } from './Icons.jsx';

export default function TextFallback({ flow, open, onOpen }) {
  const { t } = useLang();
  const [text, setText] = useState('');
  const busy = !['idle', 'saved'].includes(flow.phase);

  if (!open) {
    return (
      <div className="flex justify-center pt-5">
        <button type="button" onClick={onOpen}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-full ring-1 ring-stone-300 text-stone-700 text-[15px] hover:bg-white active:bg-stone-100 transition-colors">
          <KeyboardIcon size={18} className="text-stone-500" />
          {t('typeInstead')}
        </button>
      </div>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    flow.submitText(text.trim());
    setText('');
  };

  return (
    <form onSubmit={submit} className="mx-4 mt-5 flex gap-2" aria-label={t('typeAria')}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('typePh')}
        aria-label={t('typeAria')}
        className="flex-1 min-w-0 h-12 rounded-xl bg-white ring-1 ring-stone-300 px-3.5 text-[16px] outline-none focus:ring-2 focus:ring-brand-500 transition-shadow"
      />
      <button type="submit" disabled={busy || !text.trim()}
        className="h-12 px-5 rounded-xl bg-brand-700 hover:bg-brand-600 text-white text-[16px] font-semibold disabled:opacity-40 transition-colors">
        {t('send')}
      </button>
    </form>
  );
}
