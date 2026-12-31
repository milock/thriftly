import {arabicLine, isArabic} from '@/lib/arabic-shape';

/**
 * Sets text in lines for link preview images. The renderer behind next/og measures without
 * kerning and gives wrapped text too little height when it sits in a column, so lines are
 * measured and broken here and it only draws them.
 */
export type Face = {
  /** Width of a text as it is drawn, in ems. */
  width: (text: string) => number;
  has: (letter: string) => boolean;
};

/** The space of these fonts under a second name, which the renderer draws as part of the line (link-image-fonts/build.py). */
const SPACE = '\u2009';

/** Reads the letters, their widths and their kerning from one of our own font files. */
export function readFace(data: Buffer): Face {
  const tables = new Map(Array.from({length: data.readUInt16BE(4)}, (_, i) => 12 + i * 16).map(at => [data.toString('latin1', at, at + 4), data.readUInt32BE(at + 8)]));
  const table = (name: string) => { const at = tables.get(name); if (at === undefined) throw new Error(`The font has no ${name} table`); return at; };
  const glyphs = new Map<number, number>(), cmap = table('cmap');
  for (let i = 0; i < data.readUInt16BE(cmap + 2); i++) {
    const at = cmap + data.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (data.readUInt16BE(at) !== 4) continue;
    const size = data.readUInt16BE(at + 6);
    for (let end = at + 14; end < at + 14 + size; end += 2) {
      const start = end + size + 2, delta = start + size, range = delta + size, from = data.readUInt16BE(start), offset = data.readUInt16BE(range);
      for (let code = from; code <= data.readUInt16BE(end) && code !== 0xffff; code++) {
        const glyph = offset ? data.readUInt16BE(range + offset + (code - from) * 2) : code;
        if (glyph || !offset) glyphs.set(code, (glyph + data.readUInt16BE(delta)) & 0xffff);
      }
    }
  }
  const em = data.readUInt16BE(table('head') + 18), widths = data.readUInt16BE(table('hhea') + 34), hmtx = table('hmtx');
  const kern = table('kern') + 4, pairs = new Map<number, number>();
  for (let i = 0, at = kern + 14; i < data.readUInt16BE(kern + 6); i++, at += 6) pairs.set(data.readUInt32BE(at), data.readInt16BE(at + 4));
  return {
    has: letter => glyphs.has(letter.codePointAt(0)!),
    width: text => {
      let sum = 0, before = -1;
      for (const letter of text) {
        const glyph = glyphs.get(letter.codePointAt(0)!) ?? 0;
        sum += data.readUInt16BE(hmtx + Math.min(glyph, widths - 1) * 4) + (before < 0 ? 0 : pairs.get(before * 65536 + glyph) ?? 0);
        before = glyph;
      }
      return sum / em;
    },
  };
}

const CHINESE = /[\u3000-\u9fff\uff00-\uffef]/;
type Piece = {text: string; space: boolean};
/** Where a line may break: at spaces, but not before a slash, and between Chinese letters. */
const pieces = (text: string): Piece[] => text.replace(/ \//g, '\u00a0/').split(' ').filter(Boolean).flatMap(word =>
  (word.match(/[\u3000-\u9fff\uff00-\uffef]|[^\u3000-\u9fff\uff00-\uffef]+/g) ?? []).map((part, i) => ({text: part, space: i === 0})));

/** A line as it is drawn, from left to right. */
function drawn(line: readonly Piece[]): string {
  const text = line.map((piece, i) => (piece.space && i ? ' ' : '') + piece.text).join('');
  return (isArabic(text) ? arabicLine(text.split(' ')).join(' ') : text).replace(/[ \u00a0]/g, SPACE);
}

/** Space between letters, in ems. Arabic letters are joined and take none. */
export const tracking = (text: string, tight: boolean) => /[\ufe70-\ufeff]/.test(text) || isArabic(text) ? 0 : CHINESE.test(text) ? 0 : tight ? -0.03 : -0.01;

export const lineWidth = (face: Face, line: string, tight = false) => face.width(line) + tracking(line, tight) * line.length;

export const oneLine = (text: string) => drawn(pieces(text));

/** The fewest lines no wider than the limit (in ems), then as even as they can be, so no word is left alone. */
export function breakLines(face: Face, text: string, limit: number, tight = false): string[] {
  const parts = pieces(text);
  const fill = (width: number) => {
    const lines: Piece[][] = [[]];
    for (const piece of parts) {
      const line = lines[lines.length - 1];
      if (line.length && lineWidth(face, drawn([...line, piece]), tight) > width) lines.push([piece]); else line.push(piece);
    }
    return lines.map(drawn);
  };
  const widest = (lines: string[]) => Math.max(...lines.map(line => lineWidth(face, line, tight)));
  let best = fill(limit);
  for (;;) {
    const width = widest(best), next = fill(width - 0.01);
    if (next.length > best.length || widest(next) >= width) return best;
    best = next;
  }
}

/** The widest word, which sets how large a wrapped text can be. */
export const widestWord = (face: Face, text: string, tight = false) => Math.max(...pieces(text).map(piece => lineWidth(face, drawn([piece]), tight)));

/** Height of a line, in ems. */
export const leading = (line: string, tight: boolean) => tight ? /[\ufe70-\ufeff]/.test(line) ? 1.24 : 1.08 : 1.25;

/**
 * A piece of the words beside the picture. It stays on one line, as large as `most`, while
 * that is no smaller than `least`. Otherwise it wraps at the size `wrapped`.
 */
export type Part = {text: string; most: number; least: number; wrapped: number; color?: string; tight?: boolean; space?: number};

/** Sizes that fit the width, and together stay within the height. */
export function setParts(face: Face, parts: readonly Part[], width: number, height: number) {
  for (let scale = 1; ; scale -= 0.04) {
    const set = parts.map(({text, most, least, wrapped, color, tight = false, space = 0}) => {
      const single = Math.floor(width / lineWidth(face, oneLine(text), tight));
      const size = single >= least * scale ? Math.min(Math.round(most * scale), single) : Math.floor(Math.min(wrapped * scale, width / widestWord(face, text, tight)));
      const lines = breakLines(face, text, width / size, tight);
      return {lines, size, color, tight, space, height: lines.reduce((sum, line) => sum + Math.round(size * leading(line, tight)), 0)};
    });
    if (scale < 0.5 || set.reduce((sum, part, i) => sum + part.height + (i ? part.space : 0), 0) <= height) return set;
  }
}
