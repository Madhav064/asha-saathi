// Text normalisation for mixed Hindi / Bhojpuri / Awadhi / English speech.
//
// Speech-to-text can hand us the same sentence in very different shapes:
//   "मीना देवी सातवां महीना बीपी 140 बाई 90"   (Chrome hi-IN, Devanagari)
//   "Meena Devi saatvaan mahina BP 140 by 90"  (Roman Hinglish)
//   "meena devi 7th month bp one forty by ninety"
// Everything is folded into one lowercase Roman form so the parser only has
// to understand a single spelling of each word.

// ---------------------------------------------------------------------------
// 1. Devanagari -> Roman transliteration (simplified, tuned for matching)
// ---------------------------------------------------------------------------

const VOWELS = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e',
};

const MATRAS = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};

const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh',
  'स': 's', 'ह': 'h', 'ळ': 'l',
  'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
};

const NUKTA = '़';
const VIRAMA = '्';
const SIGNS = { 'ं': 'n', 'ँ': 'n', 'ः': 'h' };
const DEV_DIGITS = '०१२३४५६७८९';

export function hasDevanagari(text) {
  return /[ऀ-ॿ]/.test(text);
}

// Split "क़" style pairs so lookups work with both precomposed and
// decomposed nukta characters.
function readConsonant(chars, i) {
  const ch = chars[i];
  if (chars[i + 1] === NUKTA && CONSONANTS[ch + NUKTA]) return [ch + NUKTA, 2];
  if (CONSONANTS[ch]) return [ch, 1];
  return [null, 0];
}

export function transliterate(text) {
  let out = '';
  // NFD splits precomposed nukta letters (क़ -> क + ़) so readConsonant sees pairs
  const chars = [...text.normalize('NFD')];
  let prevVowel = false; // was the last sound a vowel (incl. inherent 'a')?
  for (let i = 0; i < chars.length; i++) {
    const [cons, len] = readConsonant(chars, i);
    if (cons) {
      out += CONSONANTS[cons];
      i += len - 1;
      const next = chars[i + 1];
      if (next === VIRAMA) { i++; prevVowel = false; continue; }
      if (next && MATRAS[next]) { out += MATRAS[next]; i++; prevVowel = true; continue; }
      const [nextCons, nextLen] = readConsonant(chars, i + 1);
      const nextIsLetter = Boolean(nextCons) || Boolean(next && VOWELS[next]);
      if (!nextIsLetter) { prevVowel = false; continue; } // word-final: no schwa
      // Hindi schwa deletion: V C(a) C V  ->  the 'a' is not pronounced
      // e.g. कमज़ोरी = kam-zori, सरदार = sar-daar, but महीना keeps ma-hina.
      const afterNext = chars[i + 1 + nextLen];
      if (prevVowel && nextCons && afterNext && MATRAS[afterNext]) {
        prevVowel = false;
        continue;
      }
      out += 'a';
      prevVowel = true;
      continue;
    }
    const ch = chars[i];
    if (VOWELS[ch]) { out += VOWELS[ch]; prevVowel = true; continue; }
    if (MATRAS[ch]) { out += MATRAS[ch]; prevVowel = true; continue; }
    if (SIGNS[ch]) { out += SIGNS[ch]; continue; }
    if (ch === NUKTA) continue;
    const d = DEV_DIGITS.indexOf(ch);
    if (d >= 0) { out += String(d); prevVowel = false; continue; }
    if (ch === '।' || ch === '॥') { out += ' . '; prevVowel = false; continue; }
    out += ch;
    prevVowel = false;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Phonetic folding of Roman text
// ---------------------------------------------------------------------------

// Fold a single Roman word into a loose phonetic key, so that
// "saatvaan" / "satvan", "nabbe" / "nabe" / "navve", "chhah" / "cha"
// all land on the same spelling.
export function foldWord(word) {
  let w = word.toLowerCase();
  if (/^\d+(\.\d+)?$/.test(w)) return w;
  w = w
    .replace(/chh/g, 'ch')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/sh/g, 's')
    .replace(/aa+/g, 'a')
    .replace(/(ee|ii|ey)/g, 'i')
    .replace(/(oo|uu)/g, 'u')
    .replace(/([bcdfgjklmnprstvy])\1+/g, '$1') // double consonants
    .replace(/([aeiou])h$/g, '$1'); // trailing h after a vowel: "barah" -> "bara"
  return w;
}

// ---------------------------------------------------------------------------
// 3. Full pipeline
// ---------------------------------------------------------------------------

/**
 * Normalise a raw transcript.
 * @returns {{ text: string, tokens: string[] }} folded lowercase Roman text
 */
export function normalize(raw) {
  let t = String(raw || '');
  if (hasDevanagari(t)) t = transliterate(t);
  t = t.toLowerCase();
  // "140/90" and "140-90" keep their separator as its own token
  t = t.replace(/(\d)\s*\/\s*(\d)/g, '$1 / $2');
  // "7th", "2nd" -> "7 th" so the number stands alone
  t = t.replace(/(\d+)(st|nd|rd|th)\b/g, '$1 th');
  t = t.replace(/(\d)(kg|kilo)\b/g, '$1 $2');
  // drop punctuation except decimal points and slashes
  t = t.replace(/[,!?;:"'()\[\]{}|।]/g, ' ');
  t = t.replace(/(?<!\d)\.|\.(?!\d)/g, ' ');
  t = t.replace(/-/g, ' ');
  const tokens = t.split(/\s+/).filter(Boolean).map(foldWord);
  return { text: tokens.join(' '), tokens };
}
