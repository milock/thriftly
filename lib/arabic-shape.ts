/**
 * The image renderer behind next/og draws letters one by one from left to right. Arabic
 * letters join and run the other way, so this picks the joined form of each letter and
 * returns the word in the order it is drawn. Link preview images are its only use.
 */

// Letters in the order Unicode lists their forms, from U+FE80. The number says how many forms
// each has: 4 joins on both sides (alone, end, start, middle), 2 joins only the letter before it.
const FORMS: [string, number][] = [
  ['ء', 1], ['آ', 2], ['أ', 2], ['ؤ', 2], ['إ', 2], ['ئ', 4], ['ا', 2], ['ب', 4], ['ة', 2], ['ت', 4], ['ث', 4], ['ج', 4], ['ح', 4], ['خ', 4],
  ['د', 2], ['ذ', 2], ['ر', 2], ['ز', 2], ['س', 4], ['ش', 4], ['ص', 4], ['ض', 4], ['ط', 4], ['ظ', 4], ['ع', 4], ['غ', 4], ['ف', 4], ['ق', 4],
  ['ك', 4], ['ل', 4], ['م', 4], ['ن', 4], ['ه', 4], ['و', 2], ['ى', 2], ['ي', 4],
];
const LETTERS = new Map<string, {at: number; forms: number}>();
let at = 0xfe80;
for (const [letter, forms] of FORMS) { LETTERS.set(letter, {at, forms}); at += forms; }
/** Lam followed by an alef is always drawn as one shape: alone, then at the end. */
const LAM_ALEF: Record<string, number> = {'آ': 0xfef5, 'أ': 0xfef7, 'إ': 0xfef9, 'ا': 0xfefb};
const VOWEL_MARKS = /[\u064b-\u0652\u0640]/g;

export const isArabic = (text: string) => /[\u0600-\u06ff]/.test(text);

/** One word, joined and in drawing order. Vowel marks are left out, as in most signs. */
export function shapeArabic(word: string): string {
  // A comma follows its word, which puts it on the left.
  if (word.length > 1 && word.endsWith('،')) return `،${shapeArabic(word.slice(0, -1))}`;
  // Digits and Latin letters keep their own order.
  // A range of Arabic digits is read from the right, so its end is drawn first.
  if (/[\u0660-\u0669]/.test(word) && word.includes('–')) return word.split('–').reverse().join('–');
  const parts = word.replace(VOWEL_MARKS, '').match(/[\u0621-\u064a]+|[^\u0621-\u064a]+/g) ?? [];
  return parts.map(part => LETTERS.has(part[0]) ? joined([...part]) : part).reverse().join('');
}

/**
 * A line of words in the order they are drawn, for text that runs from the right. A brand or
 * a place in Latin letters keeps its own order: it is read from the left inside the line.
 */
export function arabicLine(words: readonly string[]): string[] {
  const runs: string[][] = [];
  let latin = false;
  for (const word of words) {
    if (isArabic(word)) { runs.push([shapeArabic(word)]); latin = false; }
    else if (latin) runs[runs.length - 1].push(word);
    else { runs.push([word]); latin = true; }
  }
  return runs.reverse().flat();
}

function joined(letters: string[]): string {
  const out: string[] = [];
  let before = false; // whether the letter before reaches this one
  for (let i = 0; i < letters.length; i++) {
    const letter = LETTERS.get(letters[i]), alef = letters[i] === 'ل' ? LAM_ALEF[letters[i + 1]] : undefined;
    if (alef) { out.push(String.fromCharCode(alef + (before ? 1 : 0))); before = false; i++; continue; }
    if (!letter) { out.push(letters[i]); before = false; continue; }
    const next = LETTERS.get(letters[i + 1]), after = letter.forms === 4 && !!next && next.forms > 1;
    out.push(String.fromCharCode(letter.at + (after ? before ? 3 : 2 : before && letter.forms > 1 ? 1 : 0)));
    before = after;
  }
  return out.reverse().join('');
}
