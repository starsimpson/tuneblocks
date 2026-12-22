// Tune blocks: hear short blocks of notes, drag them into the play line, and
// build tunes out of them. Everything on screen is plain HTML; the pure
// music logic is in music.js.
import {
  flatten, sameTune, insertAt, removeAt, moveTo, wrap, setTimes, nextTimes, itemAt,
  notesOf, beats, pieces, canDrop, STRIP,
} from './music.js';
import { TUNES, seedDefs, tuneNotes } from './tunes.js';
import { notePicture, setRange, rangeOf, shapeIcon, COLORS, DARK, PITCH_COLORS } from './draw.js';
import * as sound from './sound.js';

const $ = (s, root = document) => root.querySelector(s);
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// ---- state ----------------------------------------------------------------
const SAVE = 'tuneblocks-v1';
const STRIP_RANGE = rangeOf(STRIP);
const FREE = 'free';
const defs = seedDefs();
for (const t of TUNES) {
  Object.keys(t.blocks).forEach((k, i) => { defs[`${t.id}:${k}`].look = { c: i, s: i }; });
}
let mine = [];            // ids of the blocks the child made, newest last
let lines = {};           // tune id (or 'free') -> play line
let done = {};            // tune id -> true once rebuilt
let mode = TUNES[0].id;
const undos = {};         // tune id -> earlier lines
let selected = null;      // path (as 'i' or 'i.j') of the line card showing its ✕
let playing = null;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
    for (const d of s.mine || []) { defs[d.id] = d; mine.push(d.id); }
    lines = s.lines || {};
    done = s.done || {};
    if (s.mode && (s.mode === FREE || TUNES.some((t) => t.id === s.mode))) mode = s.mode;
  } catch { /* start fresh */ }
}
function save() {
  try {
    localStorage.setItem(SAVE, JSON.stringify({ mine: mine.map((id) => defs[id]), lines, done, mode }));
  } catch { /* storage full or off: keep going */ }
}
const line = () => lines[mode] || [];
const tune = () => TUNES.find((t) => t.id === mode);

function commit(next) {
  stop();
  (undos[mode] ||= []).push(line());
  if (undos[mode].length > 60) undos[mode].shift();
  lines[mode] = next;
  selected = null;
  save();
  renderLine();
  checkDone();
}

function checkDone() {
  const t = tune();
  const match = !!t && sameTune(line(), defs, tuneNotes(t));
  $('#target').classList.toggle('match', match);
  if (match && !done[mode]) {
    done[mode] = true;
    save();
    renderTunes();
    sound.sparkle();
    const tg = $('#target');
    tg.classList.remove('cheer');
    void tg.offsetWidth;
    tg.classList.add('cheer');
  }
}

// ---- pictures of blocks -----------------------------------------------------
function cardEl(id, { unit = 22, h = 64, max = 330 } = {}) {
  const def = defs[id];
  const notes = notesOf(id, defs);
  const u = Math.min(unit, max / Math.max(1, beats(notes)));
  const c = make('div', 'card' + (def.kind === 'bundle' ? ' bundle' : ''));
  c.style.setProperty('--c', COLORS[def.look.c % COLORS.length]);
  c.style.setProperty('--d', DARK[def.look.c % DARK.length]);
  const tag = make('div', 'tag');
  if (def.kind === 'bundle') {
    tag.append(make('span', 'emoji', def.pic || '🎁'));
    if (def.name) tag.append(make('span', 'name', def.name));
  } else {
    tag.append(shapeIcon(def.look, 26));
  }
  c.append(tag);
  const segs = def.kind === 'bundle'
    ? pieces(id, defs).map((p) => ({ from: p.from, to: p.to, color: COLORS[defs[p.id].look.c % COLORS.length] }))
    : null;
  // blocks made on the pitch strip always share the strip's scale
  const range = def.kind === 'notes' && !id.includes(':') ? STRIP_RANGE : null;
  c.append(notePicture(notes, { unit: u, h, segs, range }));
  return c;
}

const LOOP = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 12a7 7 0 0 1 12-5l2-2v6h-6l2-2a4.5 4.5 0 1 0 1.3 4.6h2.6A7 7 0 0 1 5 12z" fill="currentColor"/></svg>';

function repEl(times, items, path) {
  const r = make('div', 'rep');
  const side = make('div', 'rep-side');
  side.innerHTML = LOOP;
  const n = make('button', 'rep-n', `×${times}`);
  n.setAttribute('aria-label', `Play ${times} times. Tap for more.`);
  side.append(n);
  const pips = make('div', 'pips');
  for (let k = 0; k < times; k++) pips.append(make('i'));
  side.append(pips);
  r.append(side);
  const body = make('div', 'rep-body');
  items.forEach((it, j) => {
    const c = cardEl(it.ref, { unit: 20, h: 60 });
    c.dataset.path = `${path}.${j}`;
    c.dataset.drag = 'line';
    body.append(c);
  });
  r.append(body);
  return r;
}

// ---- drawing the screen ---------------------------------------------------
function renderTunes() {
  const bar = $('#tunes');
  bar.replaceChildren();
  for (const t of [...TUNES, { id: FREE, pic: '🎨' }]) {
    const b = make('button', 'tune-btn' + (t.id === mode ? ' on' : ''), t.pic);
    b.dataset.tune = t.id;
    if (done[t.id]) b.append(make('span', 'got', '★'));
    bar.append(b);
  }
}

function renderTarget() {
  const box = $('#target');
  box.replaceChildren();
  const t = tune();
  box.hidden = !t;
  if (!t) return;
  const ear = make('button', 'ear', '👂');
  ear.setAttribute('aria-label', 'Hear the whole tune');
  box.append(ear);
  const notes = tuneNotes(t);
  const avail = Math.max(300, box.clientWidth - 140);
  const pic = notePicture(notes, { unit: Math.min(26, avail / beats(notes)), h: 70, dark: '#5b6382' });
  pic.classList.add('whole');
  box.append(pic);
  box.append(make('div', 'star', '★'));
}

function renderLine() {
  const el = $('#line');
  el.replaceChildren();
  const items = line();
  items.forEach((it, i) => {
    let e;
    if (it.type === 'repeat') e = repEl(it.times, it.items, i);
    else e = cardEl(it.ref, { unit: 22, h: 66 });
    e.dataset.path = String(i);
    e.dataset.drag = 'line';
    el.append(e);
  });
  if (!items.length) {
    const hint = make('div', 'empty');
    hint.innerHTML = '<span>⬇︎</span>';
    el.append(hint);
  }
  if (selected) {
    const c = el.querySelector(`[data-path="${selected}"]`);
    if (c) {
      c.classList.add('sel');
      const x = make('button', 'x', '✕');
      x.setAttribute('aria-label', 'Take this out');
      c.append(x);
    } else selected = null;
  }
  $('#undo').disabled = !(undos[mode] && undos[mode].length);
  $('#bundle').disabled = !items.length;
  $('#clear').disabled = !items.length;
  renderPlay();
}

function renderPlay() {
  const b = $('#play');
  b.textContent = playing && playing.kind === 'line' ? '■' : '▶';
  b.classList.toggle('stop', !!(playing && playing.kind === 'line'));
}

function renderShelf() {
  const el = $('#shelf');
  el.replaceChildren();
  const t = tune();
  el.append(make('div', 'shelf-icon', t ? t.pic : '🎨'));
  const row = make('div', 'shelf-row');
  const rep = repEl(2, [], 'new');
  rep.classList.add('new');
  rep.dataset.drag = 'rep';
  row.append(rep);
  if (t) {
    for (const k of t.shelf) {
      const c = cardEl(`${t.id}:${k}`);
      c.dataset.drag = 'def';
      c.dataset.def = `${t.id}:${k}`;
      row.append(c);
    }
  }
  el.append(row);
}

function renderMine() {
  const el = $('#mine');
  el.replaceChildren();
  const pen = make('button', 'pen', '✏️');
  pen.setAttribute('aria-label', 'Make a new block');
  el.append(pen);
  const row = make('div', 'shelf-row');
  for (const id of mine) {
    const c = cardEl(id, { unit: 18, h: 56, max: 260 });
    c.dataset.drag = 'def';
    c.dataset.def = id;
    row.append(c);
  }
  el.append(row);
}

function renderAll() {
  const t = tune();
  setRange(t ? tuneNotes(t).map((n) => n.p) : [...STRIP, 55, 65]);
  renderTunes();
  renderTarget();
  renderLine();
  renderShelf();
  renderMine();
  checkDone();
}

// ---- playing ----------------------------------------------------------------
// events: from flatten(); find(e) gives the card for an event (or null).
function playEvents(kind, events, find) {
  stop();
  if (!events.length) return;
  const h = sound.play(events, () => { if (playing === p) stop(); });
  const p = { kind, stop: h.stop, lit: [] };
  playing = p;
  renderPlay();
  let last = -1;
  const tick = () => {
    if (playing !== p) return;
    const b = (sound.now() - h.t0) / sound.BEAT;
    let i = last;
    while (i + 1 < events.length && events[i + 1].t <= b) i++;
    if (i !== last && i >= 0) {
      last = i;
      unlight(p);
      const e = events[i];
      const card = find(e);
      if (card) {
        card.classList.add('on');
        p.lit.push(card);
        const dot = card.querySelector(`.dot[data-k="${e.dot}"]`);
        if (dot) { dot.classList.add('on'); p.lit.push(dot); }
        // a repeat box shows which time round it is
        const rep = card.closest('.rep');
        if (rep) {
          rep.classList.add('on');
          p.lit.push(rep);
          const pip = rep.querySelectorAll('.pips i')[e.pass];
          if (pip) { pip.classList.add('on'); p.lit.push(pip); }
        }
      }
    }
    p.raf = requestAnimationFrame(tick);
  };
  p.raf = requestAnimationFrame(tick);
}
function unlight(p) {
  for (const e of p.lit) e.classList.remove('on');
  p.lit = [];
}
function stop() {
  if (!playing) return;
  const p = playing;
  playing = null;
  p.stop();
  cancelAnimationFrame(p.raf);
  unlight(p);
  renderPlay();
}

function playLine() {
  const line = $('#line');
  playEvents('line', flatten(lines[mode] || [], defs), (e) => line.querySelector(`[data-path="${e.path.join('.')}"]`));
}
function playCard(card, id) {
  const events = flatten([{ type: 'block', ref: id }], defs);
  playEvents('card', events, () => card);
}
function playTarget() {
  const t = tune();
  const box = $('#target');
  const notes = tuneNotes(t);
  let at = 0;
  const events = notes.map((n, k) => { const e = { ...n, t: at, dot: k, path: [], pass: 0 }; at += n.d; return e; });
  playEvents('target', events, () => box);
}

// ---- dragging and tapping ------------------------------------------------
// A touch on a card either becomes a tap (hear it) or, once it moves a
// little, a drag. Dropping in the line puts a copy there; dragging a card
// out of the line takes it away (it can also be tapped and ✕'d, or undone).
let drag = null;

function itemFor(el) {
  if (el.dataset.drag === 'def') return { type: 'block', ref: el.dataset.def };
  if (el.dataset.drag === 'rep') return { type: 'repeat', times: 2, items: [] };
  return itemAt(line(), el.dataset.path.split('.').map(Number));
}

document.addEventListener('pointerdown', (e) => {
  sound.wake();
  if (drag || !$('#maker').hidden || !$('#namer').hidden) return;
  const src = e.target.closest('[data-drag]');
  if (!src) return;
  e.preventDefault();
  drag = { src, pid: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, target: e.target };
});

window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pid) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moving) {
    if (dx * dx + dy * dy < 100) return;
    startDrag();
  }
  drag.ghost.style.transform = `translate(${e.clientX - drag.ox}px, ${e.clientY - drag.oy}px) scale(1.06)`;
  drag.drop = dropAt(e.clientX, e.clientY);
  showDrop(drag.drop);
});

function startDrag() {
  stop();
  const { src } = drag;
  drag.moving = true;
  drag.item = itemFor(src);
  drag.from = src.dataset.drag === 'line' ? src.dataset.path.split('.').map(Number) : null;
  const r = src.getBoundingClientRect();
  drag.ox = drag.x0 - r.left;
  drag.oy = drag.y0 - r.top;
  const g = src.cloneNode(true);
  g.classList.remove('sel', 'on');
  g.querySelector('.x')?.remove();
  g.classList.add('ghost');
  g.style.width = r.width + 'px';
  document.body.append(g);
  drag.ghost = g;
  if (drag.from) src.classList.add('lifted');
  selected = null;
  $('#line').querySelector('.x')?.remove();
}

// Where would it go? {path} to put it in a gap, {wrap: i} to put a new
// repeat box round the card at i, or null (outside the line).
function dropAt(x, y) {
  const lineEl = $('#line');
  const lr = lineEl.getBoundingClientRect();
  const pad = 30;
  if (x < lr.left - pad || x > lr.right + pad || y < lr.top - pad || y > lr.bottom + pad) return null;
  const hit = document.elementFromPoint(x, y);
  const item = drag.item;
  // a new repeat box dropped onto a card in the line goes round it
  if (drag.src.dataset.drag === 'rep' && hit) {
    const c = hit.closest('#line > .card');
    if (c) return { wrap: Number(c.dataset.path), el: c };
  }
  // into a repeat box
  const body = hit && hit.closest('#line .rep-body');
  if (body && item.type === 'block') {
    const i = Number(body.parentElement.dataset.path);
    const j = gapIn([...body.children].filter((c) => !c.classList.contains('lifted')), x, y, body);
    const kids = [...body.children];
    return { path: [i, realIndex(kids, j.index)], caret: j.caret };
  }
  const kids = [...lineEl.children].filter((c) => c.dataset.path);
  const g = gapIn(kids.filter((c) => !c.classList.contains('lifted')), x, y, lineEl);
  return { path: [realIndex(kids, g.index)], caret: g.caret };
}

// gap index among the visible (not lifted) children -> index in the line
function realIndex(kids, visibleIndex) {
  let v = 0;
  for (let i = 0; i < kids.length; i++) {
    if (kids[i].classList.contains('lifted')) continue;
    if (v === visibleIndex) return i;
    v++;
  }
  return kids.length;
}

// The gap nearest the finger, among cards that may wrap onto several rows.
function gapIn(kids, x, y, box) {
  if (!kids.length) {
    const r = box.getBoundingClientRect();
    return { index: 0, caret: { x: r.left + 12, y: r.top + 8, h: Math.min(90, r.height - 16) } };
  }
  let best = null;
  kids.forEach((k, i) => {
    const r = k.getBoundingClientRect();
    for (const [gx, idx] of [[r.left - 4, i], [r.right + 4, i + 1]]) {
      const cy = (r.top + r.bottom) / 2;
      const dy = Math.max(0, Math.abs(y - cy) - r.height / 2);
      const score = Math.abs(x - gx) + dy * 4;
      if (!best || score < best.score) best = { score, index: idx, caret: { x: gx, y: r.top, h: r.height } };
    }
  });
  return best;
}

function showDrop(d) {
  const caret = $('#caret');
  document.querySelectorAll('.wrap-me').forEach((e) => e.classList.remove('wrap-me'));
  $('#line').classList.toggle('hot', !!d);
  if (d && d.caret) {
    caret.hidden = false;
    caret.style.transform = `translate(${d.caret.x - 4}px, ${d.caret.y}px)`;
    caret.style.height = d.caret.h + 'px';
  } else caret.hidden = true;
  if (d && d.el) d.el.classList.add('wrap-me');
  if (drag && drag.ghost) drag.ghost.classList.toggle('away', !d && !!drag.from);
}

function endDrag(e, cancelled) {
  const d = drag;
  drag = null;
  if (!d) return;
  if (!d.moving) {
    if (!cancelled) tap(d.src, d.target);
    return;
  }
  d.ghost.remove();
  d.src.classList.remove('lifted');
  showDrop(null);
  if (cancelled) return;
  const drop = d.drop;
  let next = null;
  if (!drop) {
    if (d.from) { next = removeAt(line(), d.from); sound.poof(); }
  } else if (drop.wrap != null) {
    next = wrap(line(), drop.wrap);
    sound.snap();
  } else if (canDrop(d.item, drop.path)) {
    next = d.from ? moveTo(line(), d.from, drop.path) : insertAt(line(), drop.path, d.item);
    sound.snap();
  }
  if (next) {
    commit(next);
    // hear what was just added
    if (!d.from && d.item.type === 'block') {
      const p = drop.path.join('.');
      const card = $('#line').querySelector(`[data-path="${p}"]`);
      if (card) setTimeout(() => playCard(card, d.item.ref), 120);
    }
  }
}
window.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.pid) endDrag(e, false); });
window.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.pid) endDrag(e, true); });

function tap(src, target) {
  const kind = src.dataset.drag;
  if (kind === 'line') {
    const path = src.dataset.path;
    const it = itemAt(line(), path.split('.').map(Number));
    if (target.closest('.x')) { commit(removeAt(line(), path.split('.').map(Number))); sound.poof(); return; }
    if (it.type === 'repeat') {
      if (target.closest('.rep-n')) commit(setTimes(line(), [Number(path)], nextTimes(it.times)));
      return;
    }
    selected = selected === path ? null : path;
    renderLine();
    const card = $('#line').querySelector(`[data-path="${path}"]`);
    playCard(card, it.ref);
  } else if (kind === 'def') {
    playCard(src, src.dataset.def);
  } else if (kind === 'rep') {
    src.classList.remove('wiggle');
    void src.offsetWidth;
    src.classList.add('wiggle');
  }
}

// ---- buttons ----------------------------------------------------------------
document.addEventListener('click', (e) => {
  sound.wake();
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.tune) {
    stop();
    mode = t.dataset.tune;
    selected = null;
    save();
    renderAll();
  } else if (t.classList.contains('ear')) {
    if (playing && playing.kind === 'target') stop(); else playTarget();
  } else if (t.id === 'play') {
    if (playing && playing.kind === 'line') stop(); else playLine();
  } else if (t.id === 'undo') {
    const u = undos[mode];
    if (!u || !u.length) return;
    stop();
    lines[mode] = u.pop();
    selected = null;
    save();
    renderLine();
    checkDone();
  } else if (t.id === 'clear') {
    if (line().length) { commit([]); sound.poof(); }
  } else if (t.id === 'bundle') {
    if (line().length) openNamer();
  } else if (t.classList.contains('pen')) {
    openMaker();
  }
});

// Tapping anywhere else hides the ✕.
document.addEventListener('pointerdown', (e) => {
  if (selected && !e.target.closest('#line [data-drag]')) { selected = null; renderLine(); }
});

// ---- making a block from notes ----------------------------------------------
const MAX_NOTES = 10;
let draft = [];
let len = 1;

function nextLook() {
  const n = mine.length + 3;
  return { c: n % COLORS.length, s: (n * 3 + 1) % 10 };
}

function openMaker() {
  stop();
  draft = [];
  const strip = $('#maker .mk-strip');
  strip.replaceChildren();
  STRIP.forEach((p, i) => {
    const b = make('button', 'bar');
    b.style.background = PITCH_COLORS[i];
    b.style.height = `${46 + i * 7.5}%`;
    b.dataset.p = p;
    b.setAttribute('aria-label', `Note ${i + 1}`);
    strip.append(b);
  });
  $('#maker').hidden = false;
  drawDraft();
}
function drawDraft() {
  const box = $('#maker .mk-preview');
  const c = make('div', 'card big');
  const look = nextLook();
  c.style.setProperty('--c', COLORS[look.c]);
  c.style.setProperty('--d', DARK[look.c]);
  const tag = make('div', 'tag');
  tag.append(shapeIcon(look, 30));
  c.append(tag);
  c.append(notePicture(draft, { unit: 34, h: 96, range: STRIP_RANGE }));
  if (!draft.length) c.classList.add('blank');
  box.replaceChildren(c);
  $('#maker .ok').disabled = !draft.length;
}
$('#maker').addEventListener('pointerdown', (e) => {
  const bar = e.target.closest('.bar');
  if (!bar) return;
  e.preventDefault();
  sound.wake();
  const p = Number(bar.dataset.p);
  sound.note(p, len);
  bar.classList.remove('hit');
  void bar.offsetWidth;
  bar.classList.add('hit');
  if (draft.length < MAX_NOTES) { draft.push({ p, d: len }); drawDraft(); }
});
$('#maker').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('len')) {
    len = Number(b.dataset.len);
    document.querySelectorAll('#maker .len').forEach((x) => x.classList.toggle('on', x === b));
  } else if (b.classList.contains('mk-undo')) {
    draft.pop();
    drawDraft();
  } else if (b.classList.contains('mk-play')) {
    const card = $('#maker .mk-preview .card');
    let at = 0;
    const ev = draft.map((n, k) => { const x = { ...n, t: at, dot: k, path: [], pass: 0 }; at += n.d; return x; });
    playEvents('draft', ev, () => card);
  } else if (b.classList.contains('cancel')) {
    stop();
    $('#maker').hidden = true;
    renderAll();
  } else if (b.classList.contains('ok') && draft.length) {
    stop();
    $('#maker').hidden = true;
    renderAll();
    addMine({ id: `m${Date.now().toString(36)}`, kind: 'notes', notes: draft, look: nextLook() });
  }
});

function addMine(def) {
  defs[def.id] = def;
  mine.push(def.id);
  save();
  renderMine();
  sound.sparkle();
  const c = $('#mine').querySelector(`[data-def="${def.id}"]`);
  if (c) { c.classList.add('fresh'); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}

// ---- bundling the line into one block (a procedure) ------------------------
const PICS = ['🐱', '🐶', '🦊', '🐸', '🐟', '🐝', '🚂', '🚀', '🌈', '🌙', '🍎', '🎈'];
let pic = PICS[0];

function openNamer() {
  stop();
  pic = PICS[mine.length % PICS.length];
  const pics = $('#namer .nm-pics');
  pics.replaceChildren();
  for (const p of PICS) {
    const b = make('button', 'pic-btn' + (p === pic ? ' on' : ''), p);
    b.dataset.pic = p;
    pics.append(b);
  }
  $('#namer .nm-name').value = '';
  $('#namer').hidden = false;
  drawBundle();
}
function bundleDef() {
  return {
    id: `m${Date.now().toString(36)}`, kind: 'bundle', items: JSON.parse(JSON.stringify(line())),
    look: nextLook(), pic, name: $('#namer .nm-name').value.trim(),
  };
}
function drawBundle() {
  const d = bundleDef();
  defs.__draft = d;
  const c = cardEl('__draft', { unit: 22, h: 70, max: 700 });
  delete defs.__draft;
  c.classList.add('big');
  $('#namer .nm-preview').replaceChildren(c);
}
$('#namer .nm-name').addEventListener('input', drawBundle);
$('#namer').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.pic) {
    pic = b.dataset.pic;
    document.querySelectorAll('#namer .pic-btn').forEach((x) => x.classList.toggle('on', x === b));
    drawBundle();
  } else if (b.classList.contains('cancel')) {
    $('#namer').hidden = true;
  } else if (b.classList.contains('ok')) {
    $('#namer .nm-name').blur();
    addMine(bundleDef());
    $('#namer').hidden = true;
  }
});

// ---- start ----------------------------------------------------------------
load();
renderAll();
let rt = 0;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { stop(); renderTarget(); checkDone(); }, 150); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
