// Notes with Web Audio. Safari allows sound only after a touch, so `wake`
// is called from every pointerdown (it does nothing once sound is on).
import { freq } from './music.js';

let ac = null;
let out = null;
let lastWake = null; // {audio, wall} times at the last touch, to spot a frozen clock

function fresh() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (ac) { try { ac.close(); } catch { /* already closed */ } }
  ac = new AC();
  out = ac.createGain();
  out.gain.value = 0.9;
  out.connect(ac.destination);
  // iOS: playing a silent sound inside the touch unlocks the speaker
  const b = ac.createBuffer(1, 1, 22050);
  const s = ac.createBufferSource();
  s.buffer = b;
  s.connect(ac.destination);
  s.start(0);
  lastWake = null;
}

// Browsers can pause sound by themselves: Safari "interrupts" it (another
// app, a call, the laptop sleeping), and changing speakers or headphones can
// leave the sound clock stuck. Every touch checks, and wakes the sound up or
// starts it again from scratch.
export function wake() {
  if (!ac || ac.state === 'closed') { fresh(); return; }
  const wall = performance.now() / 1000;
  if (ac.state !== 'running') {
    ac.resume().catch(() => fresh());
  } else if (lastWake && wall - lastWake.wall > 1 && ac.currentTime - lastWake.audio < 0.05) {
    fresh(); // running, but the clock hasn't moved: stuck
    return;
  }
  lastWake = { audio: ac.currentTime, wall };
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ac && ac.state !== 'running') ac.resume().catch(() => {});
});

export const now = () => (ac ? ac.currentTime : performance.now() / 1000);

// A soft music-box / marimba sound: a triangle wave with a quiet octave on
// top, quick to start and dying away.
function voice(dest, midi, t, len) {
  const f = freq(midi);
  const g = ac.createGain();
  const ring = Math.min(1.6, Math.max(0.35, len * 1.3));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
  g.connect(dest);
  const o1 = ac.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = f;
  o1.connect(g);
  const g2 = ac.createGain();
  g2.gain.value = 0.18;
  g2.connect(g);
  const o2 = ac.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = f * 2;
  o2.connect(g2);
  for (const o of [o1, o2]) { o.start(t); o.stop(t + ring + 0.05); }
}

export const BEAT = 0.42; // seconds per beat

// Play a list of {p, d, t} (t and d in beats). Returns the start time and a
// stop function; `onEnd` is called when it finishes by itself.
export function play(events, onEnd) {
  if (!ac) return { t0: now(), stop() {} };
  const bus = ac.createGain();
  bus.connect(out);
  const t0 = ac.currentTime + 0.06;
  for (const e of events) voice(bus, e.p, t0 + e.t * BEAT, e.d * BEAT);
  const end = events.length ? events[events.length - 1].t + events[events.length - 1].d : 0;
  let timer = setTimeout(() => { timer = 0; onEnd && onEnd(); }, (end * BEAT + 0.1) * 1000);
  return {
    t0,
    stop() {
      if (timer) clearTimeout(timer);
      timer = 0;
      const t = ac.currentTime;
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + 0.05);
      setTimeout(() => bus.disconnect(), 120);
    },
  };
}

// one note, straight away (the pitch strip)
export function note(midi, beats = 1) {
  if (!ac) return;
  voice(out, midi, ac.currentTime + 0.01, beats * BEAT);
}

function blip(f, at, len, type, vol) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.05);
}
export const snap = () => { blip(900, 0, 0.05, 'square', 0.04); blip(1400, 0.03, 0.06, 'square', 0.03); };
export const poof = () => blip(300, 0, 0.15, 'triangle', 0.08);
export const sparkle = () => [1047, 1319, 1568, 2093].forEach((f, i) => blip(f, i * 0.08, 0.4, 'sine', 0.08));

// for checking in the browser console
export async function debug(op) {
  if (!ac) return null;
  if (op === 'suspend') await ac.suspend();
  if (op === 'close') await ac.close();
  if (op) return ac.state;
  if (debug.ctx !== ac) { debug.ctx = ac; debug.an = null; }
  if (!debug.an) { debug.an = ac.createAnalyser(); out.connect(debug.an); }
  const a = new Float32Array(debug.an.fftSize);
  debug.an.getFloatTimeDomainData(a);
  return { state: ac.state, time: ac.currentTime, peak: Math.max(...a.map(Math.abs)), gain: out.gain.value };
}
