// Fuzzy matching for names said aloud: Meena / Mina / Meenu, Vinod / Binod,
// Sunita / Suneeta. Works on folded Roman text from normalize().

import { foldWord } from './normalize.js';

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Looser key just for names: drops aspiration (bh->b), v/b and y/i swaps. */
export function nameKey(word) {
  return foldWord(word)
    .replace(/([bcdgjkpt])h/g, '$1')
    .replace(/v/g, 'b')
    .replace(/y(?=[^aeiou]|$)/g, 'i');
}

/** 0..1 similarity of two single words. */
export function similarity(a, b) {
  const x = nameKey(a);
  const y = nameKey(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const d = levenshtein(x, y);
  return 1 - d / Math.max(x.length, y.length);
}
