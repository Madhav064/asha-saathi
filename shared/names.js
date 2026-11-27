// Guess the person's name from a visit note when she is not on the list yet,
// so the "add new family" form can be pre-filled:
//   "Seema Rani, BP 120 by 60, high cholesterol"  -> "Seema Rani"
//   "seema rani ko iron ki goli di"               -> "Seema Rani"
//   "सीमा रानी का बीपी 120 बटा 60"                 -> "सीमा रानी"

import { normalize, foldWord } from './normalize.js';
import { G, NON_NAME_WORDS } from './glossary.js';
import { HINDI, ENGLISH } from './numbers.js';

const STOP = new Set([
  ...NON_NAME_WORDS,
  ...G.bp, ...G.month, ...G.weight, ...G.hb, ...G.temp, ...G.weightUnits, ...G.child,
  'ko', 'ka', 'ki', 'ke', 'ne', 'se', 'wali', 'vali', 'wala', 'ji', 'is', 'was', 'has', 'had', 'she', 'he', 'her', 'his',
  'the', 'a', 'an', 'today', 'visit', 'visited', 'went', 'gayi', 'gai', 'house', 'ghar', 'mrs', 'smt', 'shrimati',
].map(foldWord));

const VOCAB = new Set(
  [...G.medicines, ...G.vaccines, ...G.symptoms].flatMap((c) => c.folded.flatMap((p) => p.split(' '))),
);

function isNameWord(word) {
  const f = normalize(word).tokens[0];
  if (!f || f.length < 2) return false;
  if (/\d/.test(word)) return false;
  if (STOP.has(f) || VOCAB.has(f) || HINDI.has(f) || ENGLISH.has(f)) return false;
  return true;
}

const titleCase = (w) => (/[a-z]/i.test(w) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w);

/** Up to 3 leading words that look like a name, or '' if none. */
export function guessName(raw) {
  const first = String(raw ?? '').split(/[,.;।\n]/)[0];
  const words = first.split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of words) {
    const clean = w.replace(/[^\p{L}\p{M}]/gu, '');
    if (!clean || !isNameWord(clean)) break;
    out.push(titleCase(clean));
    if (out.length === 3) break;
  }
  return out.join(' ');
}
