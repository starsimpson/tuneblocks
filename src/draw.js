// Pictures of notes: each note is a rounded bar. Higher notes sit higher,
// longer notes are longer, so the picture looks the way the tune sounds.
import { height } from './music.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

export const COLORS = ['#ff9f9f', '#ffc078', '#ffe066', '#a9e07a', '#7fd6c2', '#8ec5ff', '#c3a6ff', '#ffaad8', '#d8bf9a', '#9fe3f0'];
export const DARK = ['#c95353', '#d98a2b', '#c9a400', '#5ea535', '#2f9e86', '#3f86d6', '#7d5bd0', '#d0589a', '#9c7c4f', '#2aa5bd'];
// the colour of each pitch strip bar, low to high
export const PITCH_COLORS = ['#ff6b6b', '#ff9f43', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];

// The pictures on screen share one up-and-down scale, set to fit the notes
// being shown (so a small tune isn't drawn flat).
let LO = height(55) - 0.6, HI = height(76) + 0.6;
export function setRange(pitches) {
  [LO, HI] = rangeOf(pitches);
}
export function rangeOf(pitches) {
  const hs = pitches.map(height);
  let lo = Math.min(...hs), hi = Math.max(...hs);
  while (hi - lo < 6) { lo -= 0.5; hi += 0.5; }
  return [lo - 0.6, hi + 0.6];
}

// shapes for the badge in a card's corner, in a 20×20 box
const SHAPES = [
  (g, f) => g.append(el('circle', { cx: 10, cy: 10, r: 8, fill: f })),
  (g, f) => g.append(el('rect', { x: 2.5, y: 2.5, width: 15, height: 15, rx: 2, fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 1.5 L19 18 L1 18 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 0.5 L19.5 10 L10 19.5 L0.5 10 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 0.5 L12.6 7 L19.5 7.3 L14 11.6 L16 18.6 L10 14.6 L4 18.6 L6 11.6 L0.5 7.3 L7.4 7 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 18 C2 12 0 8 2.5 4.5 C5 1.5 8.5 2.5 10 5.5 C11.5 2.5 15 1.5 17.5 4.5 C20 8 18 12 10 18 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M7.5 1 H12.5 V7.5 H19 V12.5 H12.5 V19 H7.5 V12.5 H1 V7.5 H7.5 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 1 L18 5.5 L18 14.5 L10 19 L2 14.5 L2 5.5 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M13 1.5 A9 9 0 1 0 18.5 13 A7 7 0 1 1 13 1.5 Z', fill: f })),
  (g, f) => g.append(el('path', { d: 'M10 1 C10 1 17 9 17 13 A7 7 0 0 1 3 13 C3 9 10 1 10 1 Z', fill: f })),
];

// notes: [{p, d}]; unit: pixels per beat; h: picture height.
// segs: [{from, to, color}] colours the background under parts of the picture
// (the pieces inside a bundle). Returns the svg; each note bar has data-k.
export function notePicture(notes, { unit = 24, h = 72, segs = null, look = null, dark = '#24305e', range = null } = {}) {
  const [lo, hi] = range || [LO, HI];
  const total = notes.reduce((s, n) => s + n.d, 0);
  const pad = 6;
  const w = Math.max(total * unit + pad * 2, 40);
  const svg = el('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, class: 'pic' });
  if (segs) {
    for (const s of segs) {
      svg.append(el('rect', {
        x: pad + s.from * unit + 1, y: 2, width: Math.max(2, (s.to - s.from) * unit - 2), height: h - 4, rx: 6, fill: s.color,
      }));
    }
  }
  const bh = Math.max(8, Math.round(h / 7));
  const span = h - pad * 2 - bh;
  let t = 0;
  notes.forEach((n, k) => {
    const y = pad + Math.max(0, Math.min(1, (hi - height(n.p)) / (hi - lo))) * span;
    svg.append(el('rect', {
      x: pad + t * unit + 1.5, y, width: Math.max(4, n.d * unit - 3), height: bh, rx: bh / 2,
      fill: dark, 'data-k': k, class: 'dot',
    }));
    t += n.d;
  });
  if (look) svg.append(badge(look, w - 22, 2));
  return svg;
}

export function badge(look, x, y) {
  const g = el('g', { transform: `translate(${x} ${y})`, class: 'badge' });
  SHAPES[look.s % SHAPES.length](g, DARK[look.c % DARK.length]);
  return g;
}

export function shapeIcon(look, size = 28) {
  const svg = el('svg', { width: size, height: size, viewBox: '0 0 20 20' });
  SHAPES[look.s % SHAPES.length](svg, DARK[look.c % DARK.length]);
  return svg;
}
