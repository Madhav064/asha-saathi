// The read-back card: one row per field. Rows with an amber edge are unsure
// or impossible values the app refused to guess.

import { useState } from 'react';
import { FIELD_ORDER, FIELD_META, fieldLabel, formatValue, conceptLabel, TYPE_BADGE, personSubtitle } from '../lib/fields.js';
import { useLang, displayName, altName } from '../lib/i18n.jsx';
import Avatar from './Avatar.jsx';
import { CheckIcon, PencilIcon, XIcon, AlertIcon, MicIcon } from './Icons.jsx';
import DangerAlert from './DangerAlert.jsx';
import { checkDanger } from '@shared/danger.js';

export default function ConfirmCard({ flow }) {
  const { lang, t } = useLang();
  const { draft, phase, listeningFor, editing, askingField } = flow;
  if (!draft?.person) return null;
  const p = draft.person;
  const badge = TYPE_BADGE[p.type];
  const warnFields = new Set([...(draft.warnings || []).map((w) => w.field), ...(draft.invalidFields || [])]);
  const keys = FIELD_ORDER.filter((k) => draft.fields[k] !== undefined || warnFields.has(k));
  const saving = phase === 'saving';
  const saved = phase === 'saved';

  return (
    <section className="sheet mx-4 mb-4 rounded-2xl bg-white ring-1 ring-stone-200/80 shadow-sm overflow-hidden" aria-label={t('cardAria')}>
      <div className="px-4 pt-4 pb-3 flex items-center gap-3">
        <Avatar name={displayName(p, lang)} type={p.type} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold text-ink truncate leading-tight">
            {displayName(p, lang)} <span className="text-[14px] font-normal text-stone-400">{altName(p, lang)}</span>
          </h2>
          <p className="text-[14px] text-stone-500 truncate">{personSubtitle(p, lang)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${badge.cls}`}>{badge[lang]}</span>
      </div>

      <DangerAlert dangers={checkDanger(draft.fields, p)} />

      <ul className="border-t border-stone-100 divide-y divide-stone-100">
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
        {!keys.length && <li className="px-4 py-4 text-stone-500">{t('nothingFound')}</li>}
      </ul>

      {draft.raw && (
        <p className="px-4 pt-3 text-[13px] text-stone-400 italic line-clamp-3">{t('heardLine')}: “{draft.raw}”</p>
      )}

      {listeningFor === 'confirm' && (
        <p className="mx-4 mt-3 rounded-full bg-brand-50 text-brand-800 text-[14px] px-3.5 py-2 flex items-center gap-2">
          <span className="eq text-brand-600 scale-[0.6] -my-1" aria-hidden="true"><span /><span /><span /><span /></span>
          {t('confirmListening')}
        </p>
      )}

      <div className="p-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => flow.save()}
          disabled={saving || saved}
          className="col-span-2 h-14 rounded-xl bg-brand-700 hover:bg-brand-600 active:bg-brand-800 text-white text-[18px] font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
        >
          <CheckIcon size={22} />
          {saved ? t('saved') : saving ? t('saving') : t('save')}
        </button>
        <button
          type="button"
          onClick={() => flow.setEditing(!editing)}
          disabled={saving || saved}
          className={`h-12 rounded-xl text-[16px] font-medium inline-flex items-center justify-center gap-2 transition-colors
            ${editing ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-200' : 'ring-1 ring-stone-300 text-stone-700 hover:bg-stone-50'}`}
        >
          {editing ? <CheckIcon size={18} /> : <PencilIcon size={18} />}
          {editing ? t('editDone') : t('edit')}
        </button>
        <button
          type="button"
          onClick={flow.cancel}
          disabled={saving}
          className="h-12 rounded-xl ring-1 ring-stone-200 text-stone-500 text-[16px] inline-flex items-center justify-center gap-2 hover:bg-stone-50 transition-colors"
        >
          <XIcon size={18} />
          {t('cancel')}
        </button>
      </div>
    </section>
  );
}

function FieldRow({ k, field, warn, warning, asking, editing, onChange }) {
  const { lang, t } = useLang();
  const meta = FIELD_META[k] || {};
  const { main, sub } = fieldLabel(k, lang);
  const value = field?.value;
  const unsure = field?.confidence === 'low' || field?.confidence === 'medium';
  const warnMsg = warning ? (lang === 'en' ? warning.message_en || warning.message_hi : warning.message_hi) : null;

  return (
    <li className={`px-4 py-3 border-l-[3px] ${warn ? 'border-amber-400 bg-amber-50/60' : unsure ? 'border-amber-200' : 'border-transparent'}`}>
      <div className="flex items-center justify-between gap-4">
        <div className="shrink-0">
          <div className="text-[14px] text-stone-600">{main}</div>
          <div className="text-[11px] text-stone-400">{sub}</div>
        </div>
        <div className="text-right text-[17px] font-semibold text-ink min-w-0">
          {editing && meta.editable ? (
            <Editor kind={meta.editable} value={value} onChange={onChange} />
          ) : editing && meta.list ? (
            <Chips ids={value || []} onRemove={(id) => onChange((value || []).filter((x) => x !== id))} />
          ) : value !== undefined && value !== null ? (
            formatValue(k, value, lang)
          ) : (
            <span className="text-amber-600">?</span>
          )}
        </div>
      </div>
      {warnMsg && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-amber-800">
          <AlertIcon size={14} className="mt-0.5 shrink-0" />{warnMsg}
        </p>
      )}
      {asking && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-brand-700">
          <MicIcon size={14} />{t('listening')}
        </p>
      )}
    </li>
  );
}

function Chips({ ids, onRemove }) {
  const { lang, t } = useLang();
  if (!ids.length) return <span className="text-stone-400">—</span>;
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {ids.map((id) => (
        <button key={id} type="button" onClick={() => onRemove(id)} aria-label={`${t('remove')}: ${conceptLabel(id, lang)}`}
          className="inline-flex items-center gap-1 rounded-full bg-stone-100 hover:bg-stone-200 pl-2.5 pr-1.5 py-1 text-[13px] font-medium text-stone-700 transition-colors">
          {conceptLabel(id, lang)} <XIcon size={13} className="text-stone-500" />
        </button>
      ))}
    </span>
  );
}

function Editor({ kind, value, onChange }) {
  const { t } = useLang();
  const [a, setA] = useState(kind === 'bp' ? value?.systolic ?? '' : value ?? '');
  const [b, setB] = useState(kind === 'bp' ? value?.diastolic ?? '' : '');
  const input = 'w-[4.5rem] h-11 rounded-lg bg-white ring-1 ring-stone-300 text-center text-[17px] font-semibold outline-none focus:ring-2 focus:ring-brand-500';

  if (kind === 'bp') {
    const commit = (s, d) => onChange(s && d ? { systolic: Number(s), diastolic: Number(d) } : null);
    return (
      <span className="inline-flex items-center gap-1.5">
        <input className={input} inputMode="numeric" aria-label={t('bpUpper')} value={a}
          onChange={(e) => { setA(e.target.value); commit(e.target.value, b); }} />
        <span className="text-stone-400">/</span>
        <input className={input} inputMode="numeric" aria-label={t('bpLower')} value={b}
          onChange={(e) => { setB(e.target.value); commit(a, e.target.value); }} />
      </span>
    );
  }
  return (
    <input className={input} inputMode="decimal" value={a}
      onChange={(e) => { setA(e.target.value); onChange(e.target.value === '' ? null : Number(e.target.value)); }} />
  );
}
