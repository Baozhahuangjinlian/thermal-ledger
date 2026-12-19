// THERMAL LEDGER — WebAudio vario + UI sounds. No assets, no network.
let ctx = null, varioOsc = null, varioGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    varioOsc = ctx.createOscillator(); varioOsc.type = 'sine';
    varioGain = ctx.createGain(); varioGain.gain.value = 0;
    varioOsc.connect(varioGain).connect(ctx.destination);
    varioOsc.start();
  } catch { ctx = null; }
}

export function setMuted(m) { muted = m; if (varioGain) varioGain.gain.value = 0; }
export function isMuted() { return muted; }

// The singing vario: pitch rises with lift, the glider pilot's oldest instrument.
export function varioTone(lift) {
  if (!ctx || muted) return;
  const on = lift > 0.25;
  varioGain.gain.setTargetAtTime(on ? 0.035 : 0, ctx.currentTime, 0.08);
  if (on) varioOsc.frequency.setTargetAtTime(620 + lift * 130, ctx.currentTime, 0.05);
}

function blip(freq, dur = 0.12, type = 'triangle', vol = 0.08, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}

export const sfx = {
  ring: chain => { blip(740 + chain * 60, 0.16, 'triangle', 0.09); blip(1108 + chain * 60, 0.22, 'sine', 0.05); },
  miss: () => blip(220, 0.25, 'sawtooth', 0.04, -90),
  decision: () => { blip(520, 0.1, 'square', 0.04); setTimeout(() => blip(520, 0.1, 'square', 0.04), 130); },
  choose: () => blip(880, 0.14, 'triangle', 0.08, 220),
  land: () => { blip(392, 0.3, 'triangle', 0.09); setTimeout(() => blip(587, 0.4, 'triangle', 0.09), 160); },
  fail: () => blip(196, 0.7, 'sawtooth', 0.05, -110),
  click: () => blip(660, 0.06, 'triangle', 0.05),
  stall: () => blip(440, 0.09, 'square', 0.03),
};
