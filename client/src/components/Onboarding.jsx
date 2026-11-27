// First launch: pick a language, then create a profile (or use the demo one).
// Every text field can be filled by voice, so even signup needs no typing.

import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { listen, speak, speechSupport, stopSpeaking } from '../lib/speech.js';
import { LANGS, useLang } from '../lib/i18n.jsx';
import { ChevronLeft, ChevronRight, MicIcon } from './Icons.jsx';

// ---------------------------------------------------------------------------
// Language
// ---------------------------------------------------------------------------

export function LanguageScreen({ onPick }) {
  const pick = (lang) => {
    onPick(lang);
    // Spoken welcome doubles as a check that the phone can talk in that language
    speak(lang === 'hi' ? 'आशा साथी में आपका स्वागत है।' : 'Welcome to ASHA Saathi.', { lang: LANGS[lang].speech });
  };

  return (
    <div className="min-h-full flex flex-col justify-center px-6 py-12 max-w-md mx-auto">
      <div className="text-center">
        <img src="/icon.svg" alt="" className="mx-auto w-16 h-16 rounded-2xl shadow-[0_10px_30px_-10px_rgba(11,93,91,0.6)]" />
        <h1 className="mt-5 text-[30px] font-semibold text-brand-800 leading-tight">आशा साथी</h1>
        <p className="text-stone-400 text-[15px]">ASHA Saathi</p>
      </div>

      <h2 className="mt-12 text-[20px] font-semibold text-ink">अपनी भाषा चुनें</h2>
      <p className="text-stone-500 text-[15px]">Choose your language</p>

      <div className="mt-4 rounded-2xl bg-white ring-1 ring-stone-200/80 divide-y divide-stone-100 overflow-hidden">
        <LangButton onClick={() => pick('hi')} glyph="अ" big="हिन्दी" small="Hindi" />
        <LangButton onClick={() => pick('en')} glyph="A" big="English" small="अंग्रेज़ी" />
      </div>
      <p className="mt-4 text-center text-[13px] text-stone-400">बाद में भी बदल सकती हैं · You can change this later</p>
    </div>
  );
}

function LangButton({ onClick, glyph, big, small }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-4 px-4 py-4 text-left hover:bg-stone-50 active:bg-brand-50 transition-colors focus:outline-none focus-visible:bg-brand-50"
    >
      <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 grid place-items-center text-[22px] font-semibold" aria-hidden="true">{glyph}</span>
      <span className="flex-1">
        <span className="block text-[20px] font-semibold text-ink leading-tight">{big}</span>
        <span className="block text-[14px] text-stone-500">{small}</span>
      </span>
      <ChevronRight size={20} className="text-stone-300" />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Signup
// ---------------------------------------------------------------------------

const STATES = [
  ['Uttar Pradesh', 'उत्तर प्रदेश'], ['Bihar', 'बिहार'], ['Madhya Pradesh', 'मध्य प्रदेश'], ['Rajasthan', 'राजस्थान'],
  ['Jharkhand', 'झारखंड'], ['Chhattisgarh', 'छत्तीसगढ़'], ['Uttarakhand', 'उत्तराखंड'], ['Haryana', 'हरियाणा'],
  ['Himachal Pradesh', 'हिमाचल प्रदेश'], ['Delhi', 'दिल्ली'], ['Punjab', 'पंजाब'], ['Gujarat', 'गुजरात'],
  ['Maharashtra', 'महाराष्ट्र'], ['Odisha', 'ओडिशा'], ['West Bengal', 'पश्चिम बंगाल'], ['Assam', 'असम'],
  ['Andhra Pradesh', 'आंध्र प्रदेश'], ['Telangana', 'तेलंगाना'], ['Karnataka', 'कर्नाटक'], ['Tamil Nadu', 'तमिलनाडु'],
  ['Kerala', 'केरल'], ['Goa', 'गोवा'], ['Jammu and Kashmir', 'जम्मू और कश्मीर'], ['Arunachal Pradesh', 'अरुणाचल प्रदेश'],
  ['Manipur', 'मणिपुर'], ['Meghalaya', 'मेघालय'], ['Mizoram', 'मिज़ोरम'], ['Nagaland', 'नागालैंड'],
  ['Sikkim', 'सिक्किम'], ['Tripura', 'त्रिपुरा'],
];

// Hindi speech gives Devanagari digits: "९८७६५ ४३२१०" -> "9876543210"
const toAsciiDigits = (s) => s.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
const phoneDigits = (s) => toAsciiDigits(s).replace(/\D/g, '');

export function SignupScreen({ onDone, onBack }) {
  const { lang, t } = useLang();
  const [form, setForm] = useState({ name: '', village: '', district: '', state: 'Uttar Pradesh', phone: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [listeningFor, setListeningFor] = useState(null);
  const [failed, setFailed] = useState(false);
  const stopRef = useRef(null);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function dictate(field) {
    if (listeningFor) { stopRef.current?.(); return; }
    stopSpeaking();
    setListeningFor(field);
    const { promise, stop } = listen({ lang: LANGS[lang].speech, maxMs: 8000 });
    stopRef.current = stop;
    try {
      const text = (await promise).trim();
      if (text) set(field, field === 'phone' ? toAsciiDigits(text).replace(/\D/g, '').slice(-10) : text.replace(/[।.]+$/, ''));
    } catch {
      /* mic blocked: the field can still be typed */
    } finally {
      setListeningFor(null);
      stopRef.current = null;
    }
  }

  function validate() {
    const e = {};
    if (form.name.trim().length < 2) e.name = t('required');
    if (form.village.trim().length < 2) e.village = t('required');
    const digits = phoneDigits(form.phone);
    if (digits && !/^[6-9]\d{9}$/.test(digits)) e.phone = t('phoneInvalid');
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(e) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setFailed(false);
    try {
      const asha = await api.createAsha({ ...form, phone: phoneDigits(form.phone), language: lang });
      onDone(asha, { isNew: true });
    } catch (err) {
      if (err.status === 422 && err.data?.fields) {
        setErrors(Object.fromEntries(Object.keys(err.data.fields).map((k) => [k, k === 'phone' ? t('phoneInvalid') : t('required')])));
      } else {
        setFailed(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function useDemo() {
    setBusy(true);
    try {
      const asha = await api.getAsha(1);
      onDone(asha, { isNew: false });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const fieldProps = (k) => ({
    value: form[k],
    onChange: (v) => set(k, v),
    error: errors[k],
    listening: listeningFor === k,
    onMic: speechSupport.stt ? () => dictate(k) : null,
  });

  return (
    <div className="min-h-full max-w-md mx-auto px-5 py-6">
      <button type="button" onClick={onBack} className="-ml-1 inline-flex items-center gap-1 text-brand-700 text-[15px] py-1">
        <ChevronLeft size={18} />{t('back')}
      </button>
      <h1 className="mt-4 text-[26px] font-semibold text-ink leading-tight">{t('signupTitle')}</h1>
      <p className="mt-1 text-stone-500 text-[15px] leading-snug">{t('signupSub')}</p>

      <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
        <Field id="name" label={t('name')} placeholder={t('namePh')} autoComplete="name" required {...fieldProps('name')} />
        <Field id="village" label={t('village')} placeholder={t('villagePh')} required {...fieldProps('village')} />
        <Field id="district" label={t('district')} placeholder={t('districtPh')} {...fieldProps('district')} />

        <label className="grid gap-1.5">
          <span className="text-[14px] font-medium text-stone-600">{t('state')}</span>
          <select
            value={form.state}
            onChange={(e) => set('state', e.target.value)}
            className="h-12 rounded-xl bg-white ring-1 ring-stone-300 px-3 text-[16px] outline-none focus:ring-2 focus:ring-brand-500"
          >
            {STATES.map(([en, hi]) => <option key={en} value={en}>{lang === 'hi' ? `${hi} (${en})` : en}</option>)}
          </select>
        </label>

        <Field id="phone" label={t('phone')} placeholder={t('phonePh')} inputMode="numeric" autoComplete="tel" {...fieldProps('phone')} />

        {failed && <p className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-3 py-2">{t('signupFailed')}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 h-14 rounded-xl bg-brand-700 hover:bg-brand-600 active:bg-brand-800 text-white text-[18px] font-semibold transition-colors disabled:opacity-60"
        >
          {busy ? t('starting') : t('start')}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-stone-400 text-sm">
        <span className="h-px flex-1 bg-stone-200" />{t('orDemo')}<span className="h-px flex-1 bg-stone-200" />
      </div>
      <button
        type="button"
        onClick={useDemo}
        disabled={busy}
        className="w-full min-h-12 rounded-xl ring-1 ring-brand-200 text-brand-800 text-[15px] font-medium px-4 py-3 hover:bg-brand-50 transition-colors"
      >
        {t('tryDemo')}
      </button>
      <p className="mt-5 text-xs text-stone-500 text-center">{t('privacyNote')}</p>
    </div>
  );
}

function Field({ id, label, value, onChange, error, listening, onMic, required, ...rest }) {
  const { t } = useLang();
  const errId = `${id}-err`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-stone-600">
        {label}{required && <span className="text-red-600"> *</span>}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errId : undefined}
          className={`flex-1 min-w-0 h-12 rounded-xl bg-white px-3.5 text-[16px] outline-none ring-1 focus:ring-2 focus:ring-brand-500 ${error ? 'ring-red-400' : 'ring-stone-300'}`}
          {...rest}
        />
        {onMic && (
          <button
            type="button"
            onClick={onMic}
            aria-label={listening ? t('listeningField') : `${t('speakField')}: ${label}`}
            className={`shrink-0 w-12 h-12 rounded-xl grid place-items-center transition-colors ${listening ? 'bg-red-600 text-white animate-pulse' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}
          >
            <MicIcon size={20} />
          </button>
        )}
      </div>
      {listening && <p className="text-[13px] text-brand-700">{t('listeningField')}</p>}
      {error && <p id={errId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
