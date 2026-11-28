// Danger signs found in this visit and the one thing to do about them.
// Advisory only: it tells the ASHA to refer, it never diagnoses.

import { useLang } from '../lib/i18n.jsx';
import { topAction, actionText } from '@shared/danger.js';
import { AlertIcon } from './Icons.jsx';

export default function DangerAlert({ dangers }) {
  const { lang, t } = useLang();
  if (!dangers?.length) return null;
  const urgent = dangers.some((d) => d.level === 'urgent');
  const tone = urgent ? 'bg-red-50 text-red-800 ring-red-200' : 'bg-amber-50 text-amber-900 ring-amber-200';

  return (
    <div role="alert" className={`mx-4 mt-1 mb-3 rounded-xl ring-1 px-3.5 py-3 ${tone}`}>
      <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider">
        <AlertIcon size={16} />{t('attention')}
      </p>
      <ul className="mt-1.5 grid gap-0.5 text-[15px]">
        {dangers.map((d) => <li key={d.id}>{d[lang]}</li>)}
      </ul>
      <p className={`mt-2 text-[16px] font-semibold ${urgent ? 'text-red-700' : 'text-amber-800'}`}>{actionText(topAction(dangers), lang)}</p>
    </div>
  );
}
