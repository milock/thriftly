// Color scale for the Thrift score. Half of all stores score from 58 to 71, so most of the
// change is there. Interpolated in OKLCH, which avoids muddy browns between the colors, and
// converted to sRGB.

interface Stop {
  at: number;
  l: number;
  c: number;
  h: number;
}

// Lightness stays high through the amber/lime midrange so it reads golden, never brown.
const STOPS: Stop[] = [
  { at: 40, l: 0.7, c: 0.085, h: 25 }, // soft coral
  { at: 52, l: 0.765, c: 0.115, h: 65 }, // golden amber
  { at: 64, l: 0.79, c: 0.13, h: 120 }, // fresh lime
  { at: 73, l: 0.695, c: 0.15, h: 150 }, // green
  { at: 87, l: 0.575, c: 0.155, h: 158 }, // deep emerald
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function oklchToRgb(L: number, C: number, H: number): string {
  const hr = (H * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const gamma = (x: number) =>
    x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055;
  const to255 = (x: number) => Math.max(0, Math.min(255, Math.round(gamma(x) * 255)));
  return `rgb(${to255(lr)}, ${to255(lg)}, ${to255(lb)})`;
}

function interp(score: number): { L: number; C: number; H: number } {
  const s = Math.max(STOPS[0].at, Math.min(STOPS[STOPS.length - 1].at, score));
  let lo = STOPS[0];
  let hi = STOPS[STOPS.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (s >= STOPS[i].at && s <= STOPS[i + 1].at) {
      lo = STOPS[i];
      hi = STOPS[i + 1];
      break;
    }
  }
  const t = (s - lo.at) / (hi.at - lo.at || 1);
  return { L: lerp(lo.l, hi.l, t), C: lerp(lo.c, hi.c, t), H: lerp(lo.h, hi.h, t) };
}

export function scoreColor(score: number): string {
  const { L, C, H } = interp(score);
  return oklchToRgb(L, C, H);
}

/** Readable text color to place on a scoreColor fill (dark on light pins, white on dark). */
export function scoreInk(score: number): string {
  return interp(score).L > 0.66 ? "#1c1917" : "#ffffff";
}
