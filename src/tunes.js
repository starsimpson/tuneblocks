// The starting tunes. All four melodies are old folk tunes in the public
// domain, cut into short pieces. `tune` lists the pieces in playing order;
// the shelf shows each different piece once, mixed up.
//
// Pitches are midi numbers (60 = middle C); lengths are in beats.
const C3 = 55, C = 60, D = 62, E = 64, F = 65, G = 67, A = 69;
const n = (p, d = 1) => ({ p, d });

export const TUNES = [
  {
    id: 'buns',
    pic: '🍞',
    blocks: {
      a: [n(E), n(D), n(C, 2)],
      b: [n(C, 0.5), n(C, 0.5), n(C, 0.5), n(C, 0.5), n(D, 0.5), n(D, 0.5), n(D, 0.5), n(D, 0.5)],
    },
    tune: ['a', 'a', 'b', 'a'],
    shelf: ['b', 'a'],
  },
  {
    id: 'lamb',
    pic: '🐑',
    blocks: {
      a: [n(E), n(D), n(C), n(D)],
      b: [n(E), n(E), n(E, 2)],
      c: [n(D), n(D), n(D, 2)],
      d: [n(E), n(G), n(G, 2)],
      e: [n(E), n(E), n(E), n(E)],
      f: [n(D), n(D), n(E), n(D)],
      g: [n(C, 4)],
    },
    tune: ['a', 'b', 'c', 'd', 'a', 'e', 'f', 'g'],
    shelf: ['d', 'g', 'b', 'f', 'a', 'c', 'e'],
  },
  {
    id: 'star',
    pic: '⭐',
    blocks: {
      a: [n(C), n(C), n(G), n(G)],
      b: [n(A), n(A), n(G, 2)],
      c: [n(F), n(F), n(E), n(E)],
      d: [n(D), n(D), n(C, 2)],
      e: [n(G), n(G), n(F), n(F)],
      f: [n(E), n(E), n(D, 2)],
    },
    tune: ['a', 'b', 'c', 'd', 'e', 'f', 'e', 'f', 'a', 'b', 'c', 'd'],
    shelf: ['c', 'f', 'a', 'e', 'd', 'b'],
  },
  {
    id: 'bell',
    pic: '🔔',
    blocks: {
      a: [n(C), n(D), n(E), n(C)],
      b: [n(E), n(F), n(G, 2)],
      c: [n(G, 0.5), n(A, 0.5), n(G, 0.5), n(F, 0.5), n(E), n(C)],
      d: [n(C), n(C3), n(C, 2)],
    },
    tune: ['a', 'a', 'b', 'b', 'c', 'c', 'd', 'd'],
    shelf: ['c', 'a', 'd', 'b'],
  },
];

// Block ids for a tune's pieces look like 'star:a'.
export function seedDefs() {
  const defs = {};
  for (const t of TUNES) {
    for (const [k, notes] of Object.entries(t.blocks)) {
      defs[`${t.id}:${k}`] = { id: `${t.id}:${k}`, kind: 'notes', notes };
    }
  }
  return defs;
}

export function tuneNotes(t) {
  return t.tune.flatMap((k) => t.blocks[k]);
}
