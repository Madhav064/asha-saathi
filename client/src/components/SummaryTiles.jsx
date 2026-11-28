// Three numbers for this month. Each tile opens the matching answer, so the
// same information is reachable by voice ("kiska teeka baaki hai?") or tap.

import { useLang } from '../lib/i18n.jsx';

export default function SummaryTiles({ summary, onAsk }) {
  const { t } = useLang();
  if (!summary) return null;
  const tiles = [
    { id: 'incentive', label: t('tileVisits'), value: summary.visits_month, sub: `₹${summary.incentive}`, tone: 'text-ink' },
    { id: 'vaccines_due', label: t('tileVaccines'), value: summary.vaccines_due, tone: summary.vaccines_due ? 'text-sky-700' : 'text-ink' },
    { id: 'high_risk', label: t('tileRisk'), value: summary.high_risk, tone: summary.high_risk ? 'text-red-700' : 'text-ink' },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((x) => (
        <button key={x.id} type="button" onClick={() => onAsk(x.id)}
          className="rounded-2xl bg-white ring-1 ring-stone-200/80 px-3 py-2.5 text-left hover:bg-stone-50 active:bg-stone-100 transition-colors">
          <span className="block text-[12px] text-stone-500 leading-tight">{x.label}</span>
          <span className="mt-1 flex items-baseline gap-1.5">
            <span className={`text-[22px] font-semibold leading-none ${x.tone}`}>{x.value}</span>
            {x.sub && <span className="text-[12px] text-stone-400">{x.sub}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
