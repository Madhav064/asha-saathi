// Answer to a spoken question, e.g. "kiska teeka baaki hai?": the sentence
// that was read out, plus the list behind it.

import { useLang } from '../lib/i18n.jsx';
import { XIcon, ChevronRight } from './Icons.jsx';

const DOT = { info: 'bg-brand-500', warn: 'bg-amber-500', error: 'bg-red-500' };

export default function AnswerCard({ answer, onClose, onOpenPerson }) {
  const { t } = useLang();
  if (!answer) return null;
  const clickable = answer.id === 'vaccines_due' || answer.id === 'high_risk';

  return (
    <section className="sheet mx-4 mt-4 mb-4 rounded-2xl bg-white ring-1 ring-stone-200/80 shadow-sm overflow-hidden" aria-live="polite">
      <div className="px-4 pt-4 pb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold text-ink leading-tight">{answer.title}</h2>
          <p className="mt-1 text-[15px] text-stone-600 leading-snug">{answer.speech}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t('close')}
          className="-mr-1.5 -mt-1 w-9 h-9 rounded-full grid place-items-center text-stone-400 hover:bg-stone-100 hover:text-stone-600">
          <XIcon size={18} />
        </button>
      </div>

      {answer.items?.length > 0 && (
        <ul className="border-t border-stone-100 divide-y divide-stone-100">
          {answer.items.map((it) => {
            const Row = clickable ? 'button' : 'div';
            return (
              <li key={it.id}>
                <Row
                  {...(clickable ? { type: 'button', onClick: () => onOpenPerson?.(it.id) } : {})}
                  className={`w-full text-left flex items-start gap-3 px-4 py-3 ${clickable ? 'hover:bg-stone-50 active:bg-stone-100 transition-colors' : ''}`}
                >
                  <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${DOT[it.tone] || DOT.info}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-ink">{it.title}</span>
                      {it.note && <span className={`text-[12px] shrink-0 ${it.tone === 'warn' ? 'text-amber-700' : 'text-stone-400'}`}>{it.note}</span>}
                    </span>
                    {it.detail && <span className="block text-[14px] text-stone-600 leading-snug">{it.detail}</span>}
                  </span>
                  {clickable && <ChevronRight size={18} className="mt-1 text-stone-300 shrink-0" />}
                </Row>
              </li>
            );
          })}
        </ul>
      )}
      {answer.footnote && <p className="px-4 py-3 border-t border-stone-100 text-[12px] text-stone-400">{answer.footnote}</p>}
    </section>
  );
}
