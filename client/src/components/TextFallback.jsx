// Typing fallback: for noisy places, no mic permission, or browsers without
// speech recognition. The text goes through exactly the same parser.

import { useState } from 'react';
import { useLang } from '../lib/i18n.jsx';

export default function TextFallback({ flow, open, onOpen }) {
  const { t } = useLang();
  const [text, setText] = useState('');
  const busy = !['idle', 'saved'].includes(flow.phase);

  if (!open) {
    return (
      <div className="text-center pb-2">
        <button type="button" onClick={onOpen} className="text-brand-700 underline underline-offset-4 text-[15px] py-2 px-3">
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
    <form onSubmit={submit} className="mx-4 mb-4 flex gap-2" aria-label={t('typeAria')}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('typePh')}
        aria-label={t('typeAria')}
        className="flex-1 min-w-0 h-12 rounded-xl border-2 border-stone-300 bg-white px-3 text-[16px] focus:border-brand-500 outline-none"
      />
      <button type="submit" disabled={busy || !text.trim()}
        className="h-12 px-5 rounded-xl bg-brand-700 text-white text-lg font-semibold disabled:opacity-50">
        {t('send')}
      </button>
    </form>
  );
}
