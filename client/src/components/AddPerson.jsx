// Add a family member who is not on the ASHA's list yet. Used from the
// "name not found" picker (pre-filled from what she said) and the Families tab.

import { useState } from 'react';
import { listen, speechSupport } from '../lib/speech.js';
import { LANGS, useLang } from '../lib/i18n.jsx';

const TYPE_OPTIONS = [
  { id: 'pregnant', key: 'typePregnant', icon: '🤰' },
  { id: 'child', key: 'typeChild', icon: '👶' },
  { id: 'other', key: 'typeOther', icon: '🧑' },
];

/** Best first guess of the person type from the visit fields. */
export function guessType(fields = {}) {
  const v = (k) => fields[k]?.value;
  if (v('pregnancy_month') || v('visit_type') === 'pregnancy') return 'pregnant';
  if (v('child_age_months') !== undefined || (v('vaccines') || []).some((x) => x !== 'td') || v('visit_type') === 'child') return 'child';
  return null;
}

export default function AddPerson({ initialName = '', fields = {}, onSave, onCancel, submitLabel }) {
  const { lang, t } = useLang();
  const [name, setName] = useState(initialName);
  const [type, setType] = useState(guessType(fields));
  const [relation, setRelation] = useState('');
  const [month, setMonth] = useState(fields.pregnancy_month?.value ?? '');
  const [ageMonths, setAgeMonths] = useState(fields.child_age_months?.value ?? '');
  const [age, setAge] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [listeningFor, setListeningFor] = useState(null);

  async function dictate(which, setter) {
    if (listeningFor) return;
    setListeningFor(which);
    try {
      const text = (await listen({ lang: LANGS[lang].speech, maxMs: 8000 }).promise).trim();
      if (text) setter(text.replace(/[।.]+$/, ''));
    } catch { /* mic blocked: type instead */ } finally {
      setListeningFor(null);
    }
  }

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (name.trim().length < 2) errs.name = t('required');
    if (!type) errs.type = t('chooseType');
    if (type === 'pregnant' && month !== '' && !(Number(month) >= 1 && Number(month) <= 10)) errs.month = t('invalidNumber');
    if (type === 'child' && ageMonths !== '' && !(Number(ageMonths) >= 0 && Number(ageMonths) <= 60)) errs.ageMonths = t('invalidNumber');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSave({
        name: name.trim(),
        type,
        relation_name: type === 'other' ? null : relation.trim() || null,
        pregnancy_month: type === 'pregnant' && month !== '' ? Number(month) : null,
        age_months: type === 'child' && ageMonths !== '' ? Number(ageMonths) : null,
        age: type === 'other' && age !== '' ? Number(age) : null,
      });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  const input = 'w-full h-12 rounded-xl border-2 bg-white px-3 text-lg outline-none focus:border-brand-500';
  const mic = (which, setter) => speechSupport.stt && (
    <button type="button" onClick={() => dictate(which, setter)} aria-label={t('speakField')}
      className={`shrink-0 w-12 h-12 rounded-xl grid place-items-center text-white ${listeningFor === which ? 'bg-red-600 animate-pulse' : 'bg-brand-700'}`}>
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      </svg>
    </button>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 p-4">
      <div className="grid gap-1.5">
        <label htmlFor="np-name" className="text-[15px] font-semibold text-stone-700">{t('personName')} <span className="text-red-600">*</span></label>
        <div className="flex gap-2">
          <input id="np-name" value={name} onChange={(e) => setName(e.target.value)} className={`${input} ${errors.name ? 'border-red-400' : 'border-stone-300'}`} />
          {mic('name', setName)}
        </div>
        {errors.name && <p className="text-sm text-red-700">{errors.name}</p>}
      </div>

      <fieldset className="grid gap-1.5">
        <legend className="text-[15px] font-semibold text-stone-700 mb-1.5">{t('whoIs')} <span className="text-red-600">*</span></legend>
        <div className="grid grid-cols-3 gap-2">
          {TYPE_OPTIONS.map((o) => (
            <button key={o.id} type="button" onClick={() => setType(o.id)} aria-pressed={type === o.id}
              className={`h-20 rounded-xl border-2 flex flex-col items-center justify-center text-[15px] font-semibold
                ${type === o.id ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-200 bg-white text-stone-700'}`}>
              <span className="text-2xl" aria-hidden="true">{o.icon}</span>{t(o.key)}
            </button>
          ))}
        </div>
        {errors.type && <p className="text-sm text-red-700">{errors.type}</p>}
      </fieldset>

      {type && type !== 'other' && (
        <div className="grid gap-1.5">
          <label htmlFor="np-rel" className="text-[15px] font-semibold text-stone-700">{type === 'pregnant' ? t('husbandName') : t('motherName')}</label>
          <div className="flex gap-2">
            <input id="np-rel" value={relation} onChange={(e) => setRelation(e.target.value)} className={`${input} border-stone-300`} />
            {mic('rel', setRelation)}
          </div>
        </div>
      )}
      {type === 'pregnant' && (
        <NumberField id="np-month" label={t('whichMonth')} value={month} onChange={setMonth} error={errors.month} input={input} />
      )}
      {type === 'child' && (
        <NumberField id="np-age-m" label={t('ageMonths')} value={ageMonths} onChange={setAgeMonths} error={errors.ageMonths} input={input} />
      )}
      {type === 'other' && (
        <NumberField id="np-age" label={t('ageYears')} value={age} onChange={setAge} input={input} />
      )}

      {failed && <p className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-3 py-2">{t('addFailed')}</p>}

      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={busy} className="col-span-2 h-14 rounded-xl bg-brand-700 text-white text-xl font-bold shadow disabled:opacity-60">
          {busy ? t('saving') : submitLabel || t('addSave')}
        </button>
        <button type="button" onClick={onCancel} className="col-span-2 h-12 rounded-xl border-2 border-stone-200 text-stone-600 text-lg">
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}

function NumberField({ id, label, value, onChange, error, input }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold text-stone-700">{label}</label>
      <input id={id} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
        className={`${input} w-32 ${error ? 'border-red-400' : 'border-stone-300'}`} />
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
