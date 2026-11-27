// Spoken number words -> digits, for Hindi and English.
// All keys are already in the folded form produced by foldWord()
// (e.g. "chhattees" -> "chatis", "nabbe" -> "nabe").

import { foldWord } from './normalize.js';

// Hindi 1..100. Several spellings each, because people (and speech engines)
// write them very differently. They are folded at load time.
const HINDI_RAW = {
  1: ['ek', 'ik'], 2: ['do', 'doo'], 3: ['teen', 'tin'], 4: ['char', 'chaar'],
  5: ['paanch', 'panch', 'panc'], 6: ['chhah', 'chhe', 'chah', 'che', 'chhaha'],
  7: ['saat', 'sat'], 8: ['aath', 'ath', 'aat'], 9: ['nau', 'nav'], 10: ['das', 'dus'],
  11: ['gyarah', 'gyara', 'igyarah', 'gyaarah'], 12: ['barah', 'bara', 'baarah'],
  13: ['terah', 'tera'], 14: ['chaudah', 'chauda', 'chodah', 'choda'],
  15: ['pandrah', 'pandra', 'pandhra'], 16: ['solah', 'sola'], 17: ['satrah', 'satra'],
  18: ['atharah', 'athara', 'attharah'], 19: ['unnis', 'unis', 'unnees'], 20: ['bees', 'bis'],
  21: ['ikkis', 'ikkees'], 22: ['bais', 'baees', 'baais'], 23: ['teis', 'tais', 'teyis'],
  24: ['chaubis', 'chobis', 'chaubees'], 25: ['pachis', 'pachchis', 'pachees'],
  26: ['chhabbis', 'chabbis', 'chhabbees'], 27: ['sattais', 'sataees', 'sattaees'],
  28: ['atthais', 'athais', 'atthaees'], 29: ['untees', 'untis', 'unatis'], 30: ['tees', 'tis'],
  31: ['iktees', 'iktis', 'ikattis'], 32: ['battees', 'battis'], 33: ['taintees', 'taintis', 'tentis'],
  34: ['chauntees', 'chontis', 'chauntis'], 35: ['paintees', 'paintis', 'pentis'],
  36: ['chhattees', 'chattis', 'chhattis'], 37: ['saintees', 'saintis', 'sentis'],
  38: ['adtees', 'artis', 'adtis', 'arteesh'], 39: ['untalees', 'untalis', 'unchalis'],
  40: ['chalees', 'chalis', 'chaalis'],
  41: ['iktalees', 'iktalis'], 42: ['bayalees', 'bayalis', 'biyalis'], 43: ['taintalees', 'taintalis', 'tetalis'],
  44: ['chavalees', 'chavalis', 'chawalis', 'chauvalis'], 45: ['paintalees', 'paintalis', 'pentalis'],
  46: ['chhiyalees', 'chhiyalis', 'chiyalis'], 47: ['saintalees', 'saintalis', 'sentalis'],
  48: ['adtalees', 'adtalis', 'artalis'], 49: ['unchaas', 'unchas'], 50: ['pachaas', 'pachas'],
  51: ['ikyavan', 'ikyawan', 'ikaavan'], 52: ['bavan', 'bawan', 'baavan'], 53: ['tirpan', 'tirepan', 'tirepan'],
  54: ['chauvan', 'chauwan', 'chauvaan'], 55: ['pachpan'], 56: ['chhappan', 'chappan'],
  57: ['sattavan', 'sattawan'], 58: ['atthavan', 'athawan', 'atthawan'], 59: ['unsath', 'unsaath'],
  60: ['saath', 'sath'],
  61: ['iksath', 'iksaath'], 62: ['basath', 'baasath'], 63: ['tirsath', 'tiresath'],
  64: ['chausath', 'chaunsath'], 65: ['painsath', 'pensath'], 66: ['chhiyasath', 'chhiyaasath', 'chiyasath'],
  67: ['sadsath', 'sarsath'], 68: ['adsath', 'arsath'], 69: ['unhattar'], 70: ['sattar', 'sattr'],
  71: ['ikhattar'], 72: ['bahattar'], 73: ['tihattar'], 74: ['chauhattar'],
  75: ['pachhattar', 'pachattar'], 76: ['chhihattar', 'chihattar'], 77: ['satattar', 'sathattar'],
  78: ['athattar', 'athhattar'], 79: ['unasi', 'unnasi', 'unaasi'], 80: ['assi', 'assee'],
  81: ['ikyasi', 'ikyaasi'], 82: ['bayasi', 'bayaasi'], 83: ['tirasi', 'tiraasi'], 84: ['chaurasi', 'chauraasi'],
  85: ['pachasi', 'pachaasi'], 86: ['chhiyasi', 'chhiyaasi', 'chiyasi'], 87: ['sattasi', 'sattaasi'],
  88: ['atthasi', 'atthaasi'], 89: ['navasi', 'nawasi', 'navaasi'], 90: ['nabbe', 'nabe', 'navve', 'nabbey'],
  91: ['ikyanve', 'ikyanbe', 'ikyaanve'], 92: ['banve', 'baanve', 'baanbe'], 93: ['tiranve', 'tiraanve'],
  94: ['chauranve', 'chauraanve'], 95: ['pachanve', 'pachaanve'], 96: ['chhiyanve', 'chhiyaanve'],
  97: ['sattanve', 'sattaanve'], 98: ['atthanve', 'atthaanve'], 99: ['ninyanve', 'ninanve', 'ninyaanve'],
  100: ['sau', 'so'],
};

const ENGLISH_RAW = {
  0: ['zero'], 1: ['one'], 2: ['two'], 3: ['three'], 4: ['four'], 5: ['five'], 6: ['six'],
  7: ['seven'], 8: ['eight'], 9: ['nine'], 10: ['ten'], 11: ['eleven'], 12: ['twelve'],
  13: ['thirteen'], 14: ['fourteen'], 15: ['fifteen'], 16: ['sixteen'], 17: ['seventeen'],
  18: ['eighteen'], 19: ['nineteen'], 20: ['twenty'], 30: ['thirty'], 40: ['forty', 'fourty'],
  50: ['fifty'], 60: ['sixty'], 70: ['seventy'], 80: ['eighty'], 90: ['ninety'], 100: ['hundred'],
};

// Ordinals, mostly for "saatvaan mahina" (7th month of pregnancy)
const ORDINAL_RAW = {
  1: ['pehla', 'pahla', 'pehle', 'pahila', 'first'], 2: ['dusra', 'doosra', 'second'],
  3: ['teesra', 'tisra', 'third'], 4: ['chautha', 'chotha', 'fourth'],
  5: ['paanchvan', 'panchvan', 'panchva', 'paanchva', 'fifth'], 6: ['chhatha', 'chhata', 'chhatva', 'sixth'],
  7: ['saatvan', 'satvan', 'saatva', 'satva', 'seventh'], 8: ['aathvan', 'athvan', 'aathva', 'eighth'],
  9: ['nauvan', 'nauva', 'nava', 'navva', 'ninth'], 10: ['dasvan', 'dasva', 'tenth'],
};

function build(raw) {
  const map = new Map();
  for (const [n, words] of Object.entries(raw)) {
    for (const w of words) map.set(foldWord(w), Number(n));
  }
  return map;
}

export const HINDI = build(HINDI_RAW);
export const ENGLISH = build(ENGLISH_RAW);
export const ORDINALS = build(ORDINAL_RAW);

// Words that are also ordinary Hindi words. They only count as numbers
// when the context makes it obvious (next to another number, after "bp", ...).
//   do   = "two" but also "give"        ("goli do")
//   sath = "sixty" but also "with"      ("pati ke saath")
//   so   = "hundred" (colloquial) but also English "so"
//   nav/sat/ath/ik are short and collide with names and words
const AMBIGUOUS = new Set(['do', 'sath', 'so', 'nav', 'sat', 'ik', 'ath', 'at', 'che', 'cha', 'tin', 'bis', 'tis', 'das']);
const NUMBER_CONTEXT = new Set([
  'bp', 'bipi', 'by', 'bai', 'bata', 'upar', 'niche', 'over', '/',
  'mahina', 'mahine', 'mahine', 'month', 'months', 'mah', 'hafta', 'hafte', 'saal', 'sal', 'din',
  'kilo', 'kg', 'gram', 'rupaye', 'rupay', 'rs', 'degree', 'digri', 'hb', 'vajan', 'bukhar', 'tapman',
]);

function wordValue(tok) {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  if (HINDI.has(tok)) return HINDI.get(tok);
  if (ENGLISH.has(tok)) return ENGLISH.get(tok);
  return null;
}

function isNumberish(tok) {
  return tok !== undefined && wordValue(tok) !== null;
}

/**
 * Replace spoken numbers in a token list with digit tokens.
 *   ["ek","sau","chalis","bata","nabe"] -> ["140","bata","90"]
 *   ["one","forty","by","ninety"]       -> ["140","by","90"]
 *   ["ek","chalis","by","nabe"]          -> ["140","by","90"]   (colloquial BP)
 *   ["goli","do"]                        -> ["goli","do"]       (ambiguous, left alone)
 */
export function wordsToNumbers(tokens) {
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    const v = wordValue(tok);
    if (v === null) { out.push(tok); i++; continue; }
    // Digits from the speech engine are already final; never merge "140 90".
    if (/^\d/.test(tok)) { out.push(tok); i++; continue; }

    if (AMBIGUOUS.has(tok)) {
      const prev = tokens[i - 1];
      const next = tokens[i + 1];
      const ctx = isNumberish(prev) || isNumberish(next) ||
        NUMBER_CONTEXT.has(prev) || NUMBER_CONTEXT.has(next);
      if (!ctx) { out.push(tok); i++; continue; }
    }

    // Collect a run of number words and fold them into one value.
    let total = 0;
    let current = 0;
    let j = i;
    let consumed = 0;
    while (j < tokens.length) {
      const t = tokens[j];
      const val = wordValue(t);
      if (val === null || /^\d/.test(t)) break;
      if (t === 'sau' || t === 'hundred' || (t === 'so' && consumed > 0)) {
        current = (current || 1) * 100;
      } else if (current >= 100 && val < 100) {
        current += val;
      } else if (current > 0 && current < 10 && val >= 10 && val < 100 && consumed === 1) {
        // "ek chalis" / "one forty" -> 140 (common way of saying BP)
        current = current * 100 + val;
      } else if (current >= 20 && current < 100 && current % 10 === 0 && val < 10 && ENGLISH.has(t)) {
        // English "forty five" -> 45
        current += val;
      } else if (consumed > 0) {
        break; // two separate numbers like "140 90"
      } else {
        current = val;
      }
      consumed++;
      j++;
    }
    total += current;
    out.push(String(total));
    i = j;
  }
  return out;
}

export function ordinalValue(tok) {
  return ORDINALS.has(tok) ? ORDINALS.get(tok) : null;
}
