// The read-back card: one big row per field. Yellow rows are unsure or
// impossible values the app refused to guess.

import { useState } from 'react';
import { FIELD_ORDER, FIELD_META, formatValue, TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { labelHi } from '@shared/glossary.js';

export default function ConfirmCard({ flow }) {
  const { draft, phase, listeningFor, editing, askingField } = flow;
  if (!draft?.person) return null;
  const p = draft.person;
  const badge = TYPE_BADGE[p.type];
  const warnFields = new Set([...(draft.warnings || []).map((w) => w.field), ...(draft.invalidFields || [])]);
  const keys = FIELD_ORDER.filter((k) => draft.fields[k] !== undefined || warnFields.has(k));
  const saving = phase === 'saving';
  const saved = phase === 'saved';

  return (
    <section className="sheet mx-4 mb-4 rounded-2xl bg-white shadow-lg border border-stone-200 overflow-hidden" aria-label="विज़िट की जानकारी">
      <div className="px-4 pt-4 pb-3 border-b border-stone-100 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-ink truncate">{p.name_hi} <span className="text-sm font-normal text-stone-500">{p.name}</span></h2>
          <p className="text-sm text-stone-600">{personSubtitle(p)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.cls}`}>{badge.hi}</span>
      </div>

      <ul className="divide-y divide-stone-100">
        {keys.map((k) => (
          <FieldRow
            key={k}
            k={k}
            field={draft.fields[k]}
            warn={warnFields.has(k)}
            warning={(draft.warnings || []).find((w) => w.field === k)}
            asking={askingField === k}
            editing={editing}
            onChange={(v) => flow.updateField(k, v)}
          />
        ))}
        {!keys.length && <li className="px-4 py-3 text-stone-500">कोई जानकारी नहीं मिली। दोबारा बोलिए या बदलें दबाइए।</li>}
      </ul>

      {listeningFor === 'confirm' && (
        <p className="mx-4 mt-3 rounded-lg bg-brand-50 text-brand-800 text-sm px-3 py-2 flex items-center gap-2">
          <span className="eq text-brand-600 scale-75" aria-hidden="true"><span /><span /><span /><span /></span>
          “हाँ” बोलिए सेव करने के लिए, या जो गलत है वह बोलिए
        </p>
      )}

      <div className="p-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => flow.save()}
          disabled={saving || saved}
          className="col-span-2 h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xl font-bold shadow disabled:opacity-70"
        >
          {saved ? '✓ सेव हो गया' : saving ? 'सेव हो रहा है…' : 'हाँ, सेव करें'}
        </button>
        <button
          type="button"
          onClick={() => flow.setEditing(!editing)}
          disabled={saving || saved}
          className="h-12 rounded-xl border-2 border-stone-300 text-stone-800 text-lg font-semibold hover:bg-stone-50"
        >
          {editing ? 'बदलाव पूरे' : 'बदलें'}
        </button>
        <button
          type="button"
          onClick={flow.cancel}
          disabled={saving}
          className="h-12 rounded-xl border-2 border-stone-200 text-stone-600 text-lg hover:bg-stone-50"
        >
          रद्द करें
        </button>
      </div>
    </section>
  );
}

function FieldRow({ k, field, warn, warning, asking, editing, onChange }) {
  const meta = FIELD_META[k] || { hi: k, en: k };
  const value = field?.value;
  const low = field?.confidence === 'low' || field?.confidence === 'medium';
  const tone = warn ? 'bg-amber-50' : low ? 'bg-amber-50/50' : '';

  return (
    <li className={`px-4 py-3 ${tone}`}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="shrink-0">
          <div className="text-[15px] font-semibold text-stone-700">{meta.hi}</div>
          <div className="text-[11px] uppercase tracking-wide text-stone-400">{meta.en}</div>
        </div>
        <div className="text-right text-lg font-bold text-ink min-w-0">
          {editing && meta.editable ? (
            <Editor kind={meta.editable} value={value} onChange={onChange} />
          ) : editing && meta.list ? (
            <Chips ids={value || []} onRemove={(id) => onChange((value || []).filter((x) => x !== id))} />
          ) : value !== undefined && value !== null ? (
            formatValue(k, value)
          ) : (
            <span className="text-amber-700">?</span>
          )}
        </div>
      </div>
      {warning && <p className="mt-1 text-sm text-amber-800">⚠ {warning.message_hi}</p>}
      {asking && <p className="mt-1 text-sm text-brand-700">🎙 सुन रही हूँ…</p>}
    </li>
  );
}

function Chips({ ids, onRemove }) {
  if (!ids.length) return <span className="text-stone-400">—</span>;
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {ids.map((id) => (
        <button key={id} type="button" onClick={() => onRemove(id)}
          className="rounded-full bg-stone-100 border border-stone-300 pl-2.5 pr-1.5 py-0.5 text-sm font-medium">
          {labelHi(id)} <span aria-label="हटाएँ" className="text-stone-500">✕</span>
        </button>
      ))}
    </span>
  );
}

function Editor({ kind, value, onChange }) {
  const [a, setA] = useState(kind === 'bp' ? value?.systolic ?? '' : value ?? '');
  const [b, setB] = useState(kind === 'bp' ? value?.diastolic ?? '' : '');
  const input = 'w-20 h-11 rounded-lg border-2 border-stone-300 text-center text-lg font-bold focus:border-brand-500 outline-none';

  if (kind === 'bp') {
    const commit = (s, d) => onChange(s && d ? { systolic: Number(s), diastolic: Number(d) } : null);
    return (
      <span className="inline-flex items-center gap-1.5">
        <input className={input} inputMode="numeric" aria-label="ऊपर वाला बीपी" value={a}
          onChange={(e) => { setA(e.target.value); commit(e.target.value, b); }} />
        <span>/</span>
        <input className={input} inputMode="numeric" aria-label="नीचे वाला बीपी" value={b}
          onChange={(e) => { setB(e.target.value); commit(a, e.target.value); }} />
      </span>
    );
  }
  return (
    <input className={input} inputMode="decimal" value={a}
      onChange={(e) => { setA(e.target.value); onChange(e.target.value === '' ? null : Number(e.target.value)); }} />
  );
}
