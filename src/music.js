// The pure part of Tune blocks: notes, blocks, the play line and what it plays.
// No DOM, no sound, so it can be tested with `npm test`.
//
//   note       { p: midi pitch, d: length in beats }
//   block def  { id, kind: 'notes', notes: [note...] }
//              { id, kind: 'bundle', items: [item...] }   (a block made of a line)
//   line item  { type: 'block', ref: defId }
//              { type: 'repeat', times: 2..4, items: [item...] }
//
// Every edit returns a new array (nothing is changed in place), which makes
// undo a simple stack of old lines.

// ---- pitch --------------------------------------------------------------
const STEP = { 0: 0, 1: 0.5, 2: 1, 3: 1.5, 4: 2, 5: 3, 6: 3.5, 7: 4, 8: 4.5, 9: 5, 10: 5.5, 11: 6 };
// How high a note sits on the picture: one step per letter (C D E F G A B),
// so a tune's shape looks the way it sounds.
export function height(midi) {
  return Math.floor(midi / 12) * 7 + STEP[((midi % 12) + 12) % 12];
}
export const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// The pitches the child can make blocks from: a pentatonic (C D E G A), so
// any order of them sounds pleasant together.
export const STRIP = [60, 62, 64, 67, 69, 72, 74, 76];

// ---- blocks -------------------------------------------------------------
// All the notes a block plays, in order (bundles are opened up).
export function notesOf(id, defs, seen = new Set()) {
  const def = defs[id];
  if (!def || seen.has(id)) return [];
  if (def.kind === 'notes') return def.notes;
  seen.add(id);
  const out = flatten(def.items, defs, seen).map(({ p, d }) => ({ p, d }));
  seen.delete(id);
  return out;
}

export const beats = (notes) => notes.reduce((s, n) => s + n.d, 0);

// The plain blocks a bundle is made from, in playing order, with where each
// starts (in beats): used to colour the inside of a bundle's picture.
export function pieces(id, defs, seen = new Set()) {
  const def = defs[id];
  if (!def || seen.has(id)) return [];
  if (def.kind === 'notes') return [{ id, from: 0, to: beats(def.notes) }];
  seen.add(id);
  const out = [];
  let t = 0;
  const walk = (items) => {
    for (const it of items) {
      if (it.type === 'repeat') {
        for (let k = 0; k < it.times; k++) walk(it.items);
      } else {
        for (const pc of pieces(it.ref, defs, seen)) out.push({ id: pc.id, from: t + pc.from, to: t + pc.to });
        t += beats(notesOf(it.ref, defs, seen));
      }
    }
  };
  walk(def.items);
  seen.delete(id);
  return out;
}

// ---- playing a line -----------------------------------------------------
// Every note the line plays, with when it starts (t, in beats) and where it
// is drawn: `path` is the card's place in the line ([i] or [i, j] inside a
// repeat box), `dot` the note's place in that card's picture, and `pass`
// which time round a repeat box is playing (0 when not in one).
export function flatten(items, defs, seen = new Set()) {
  const out = [];
  let t = 0;
  const walk = (list, prefix, pass) => {
    list.forEach((it, i) => {
      const path = [...prefix, i];
      if (it.type === 'repeat') {
        for (let k = 0; k < it.times; k++) walk(it.items, path, k);
      } else {
        notesOf(it.ref, defs, seen).forEach((n, dot) => {
          out.push({ p: n.p, d: n.d, t, path, dot, pass });
          t += n.d;
        });
      }
    });
  };
  walk(items, [], 0);
  return out;
}

// Does the line play exactly these notes?
export function sameTune(items, defs, notes) {
  const ev = flatten(items, defs);
  return ev.length === notes.length && ev.every((e, i) => e.p === notes[i].p && e.d === notes[i].d);
}

// ---- editing a line -----------------------------------------------------
// A path is [i] for the line itself or [i, j] for inside the repeat box at i.
// For inserting, the last number is the gap to put the item in (0 = first).
const clone = (x) => JSON.parse(JSON.stringify(x));

export function itemAt(items, path) {
  let list = items, it = null;
  for (const i of path) {
    it = list[i];
    if (!it) return null;
    list = it.items || [];
  }
  return it;
}

function listAt(items, prefix) {
  let list = items;
  for (const i of prefix) list = list[i].items;
  return list;
}

export function insertAt(items, path, item) {
  const out = clone(items);
  const list = listAt(out, path.slice(0, -1));
  const at = Math.max(0, Math.min(list.length, path[path.length - 1]));
  list.splice(at, 0, clone(item));
  return out;
}

export function removeAt(items, path) {
  const out = clone(items);
  const list = listAt(out, path.slice(0, -1));
  list.splice(path[path.length - 1], 1);
  return out;
}

// Moving: take it out, then put it in, allowing for the gap shifting when
// both are in the same list.
export function moveTo(items, from, to) {
  const item = itemAt(items, from);
  if (!item) return items;
  // can't put a repeat box inside itself
  if (to.length > from.length && from.every((v, k) => v === to[k])) return items;
  let dest = [...to];
  const same = from.length === to.length && from.slice(0, -1).every((v, k) => v === to[k]);
  if (same && from[from.length - 1] < to[to.length - 1]) dest[dest.length - 1] -= 1;
  // taking out a top-level item before a repeat box shifts the box's place
  if (from.length === 1 && to.length === 2 && from[0] < to[0]) dest[0] -= 1;
  return insertAt(removeAt(items, from), dest, item);
}

// Put a repeat box around the card at the top-level place i.
export function wrap(items, i, times = 2) {
  const out = clone(items);
  if (!out[i] || out[i].type !== 'block') return out;
  out[i] = { type: 'repeat', times, items: [out[i]] };
  return out;
}

export const MAX_TIMES = 4;
export function nextTimes(n) {
  return n >= MAX_TIMES ? 2 : n + 1;
}

export function setTimes(items, path, times) {
  const out = clone(items);
  const it = itemAt(out, path);
  if (it && it.type === 'repeat') it.times = times;
  return out;
}

// A repeat box can only sit in the line itself, not inside another one.
export function canDrop(item, path) {
  return !(item.type === 'repeat' && path.length > 1);
}
