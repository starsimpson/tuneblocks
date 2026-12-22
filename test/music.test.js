import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  height, flatten, sameTune, insertAt, removeAt, moveTo, wrap, setTimes, nextTimes,
  notesOf, pieces, canDrop, STRIP,
} from '../src/music.js';
import { TUNES, seedDefs, tuneNotes } from '../src/tunes.js';

const defs = seedDefs();
const B = (ref) => ({ type: 'block', ref });
const line = (...refs) => refs.map(B);

test('higher notes sit higher; sharps sit between', () => {
  assert.ok(height(62) > height(60));
  assert.equal(height(72) - height(60), 7);
  assert.equal(height(61), height(60) + 0.5);
});

test('the pitch strip is pentatonic: no F or B', () => {
  for (const p of STRIP) assert.ok(![5, 11].includes(p % 12));
});

test('each tune can be rebuilt from its shelf pieces', () => {
  for (const t of TUNES) {
    assert.deepEqual([...t.shelf].sort(), Object.keys(t.blocks).sort(), t.id);
    const items = t.tune.map((k) => B(`${t.id}:${k}`));
    assert.ok(sameTune(items, defs, tuneNotes(t)), t.id);
    // the wrong order is not the tune
    assert.ok(!sameTune([...items].reverse(), defs, tuneNotes(t)) || t.tune.length < 2);
  }
});

test('a repeat box plays its inside again, with the pass counted', () => {
  const items = [B('star:a'), { type: 'repeat', times: 3, items: line('star:b') }];
  const ev = flatten(items, defs);
  assert.equal(ev.length, 4 + 3 * 3);
  const last = ev[ev.length - 1];
  assert.deepEqual(last.path, [1, 0]);
  assert.equal(last.pass, 2);
  assert.equal(last.dot, 2);
  assert.equal(ev[4].t, 4); // starts after four one-beat notes
});

test('twinkle with a repeat box is still twinkle', () => {
  const t = TUNES.find((x) => x.id === 'star');
  const s = (k) => B(`star:${k}`);
  const items = [s('a'), s('b'), s('c'), s('d'), { type: 'repeat', times: 2, items: [s('e'), s('f')] }, s('a'), s('b'), s('c'), s('d')];
  assert.ok(sameTune(items, defs, tuneNotes(t)));
});

test('a bundle plays what it was made from, and can go in a bundle', () => {
  const d = { ...defs };
  d.m1 = { id: 'm1', kind: 'bundle', items: [B('star:a'), { type: 'repeat', times: 2, items: line('star:b') }] };
  d.m2 = { id: 'm2', kind: 'bundle', items: line('m1', 'star:d') };
  assert.equal(notesOf('m1', d).length, 4 + 6);
  assert.equal(notesOf('m2', d).length, 10 + 3);
  const pcs = pieces('m2', d);
  assert.deepEqual(pcs.map((p) => p.id), ['star:a', 'star:b', 'star:b', 'star:d']);
  assert.deepEqual(pcs.map((p) => p.from), [0, 4, 8, 12]);
  // a bundle that (somehow) contains itself doesn't loop forever
  d.m3 = { id: 'm3', kind: 'bundle', items: line('star:a', 'm3') };
  assert.equal(notesOf('m3', d).length, 4);
});

test('editing returns a new line and leaves the old one alone', () => {
  const a = line('x', 'y');
  const b = insertAt(a, [1], B('z'));
  assert.deepEqual(b.map((i) => i.ref), ['x', 'z', 'y']);
  assert.deepEqual(a.map((i) => i.ref), ['x', 'y']);
  assert.deepEqual(removeAt(b, [0]).map((i) => i.ref), ['z', 'y']);
});

test('moving along the line and into and out of a repeat box', () => {
  const a = line('x', 'y', 'z');
  assert.deepEqual(moveTo(a, [0], [3]).map((i) => i.ref), ['y', 'z', 'x']);
  assert.deepEqual(moveTo(a, [2], [0]).map((i) => i.ref), ['z', 'x', 'y']);
  const w = wrap(a, 2); // x y [z]
  assert.equal(w[2].type, 'repeat');
  const into = moveTo(w, [0], [2, 1]); // y [z x]
  assert.deepEqual(into[0].ref, 'y');
  assert.deepEqual(into[1].items.map((i) => i.ref), ['z', 'x']);
  const out = moveTo(into, [1, 0], [0]); // z y [x]
  assert.deepEqual(out.map((i) => i.ref || 'R'), ['z', 'y', 'R']);
  assert.deepEqual(out[2].items.map((i) => i.ref), ['x']);
  // a repeat box can't go inside itself or another one
  assert.equal(moveTo(w, [2], [2, 0]), w);
  assert.ok(!canDrop({ type: 'repeat' }, [0, 1]));
});

test('the repeat number goes 2, 3, 4 and round again', () => {
  assert.deepEqual([2, 3, 4].map(nextTimes), [3, 4, 2]);
  const w = setTimes(wrap(line('x'), 0), [0], 4);
  assert.equal(w[0].times, 4);
});
