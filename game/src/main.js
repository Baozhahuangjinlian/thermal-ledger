// THERMAL LEDGER — screens, input, campaign flow, screenshot states, self-test.
import { SORTIES, REFITS } from './data.js';
import { createRun, step, applyDecision, clamp, multFor, featsFor, campaignTotals } from './engine.js';
import { draw, W, H } from './render.js';
import { ensureAudio, varioTone, sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem('thermal-ledger') || 'null');
    if (p && Array.isArray(p.results)) return p;
  } catch { /* fresh ledger */ }
  return { results: Array(8).fill(null), refits: [], feats: [] };
}
const progress = loadProgress();
function saveProgress() {
  try { localStorage.setItem('thermal-ledger', JSON.stringify(progress)); } catch { /* private mode */ }
}

const ui = {
  progress,
  screen: 'title', view: 'chase', paused: false, time: 0,
  selected: Math.min(7, progress.results.findIndex(r => !r) === -1 ? 7 : progress.results.findIndex(r => !r)),
  st: null, preview: null, nextSortie: 0, refitChoices: [], refitSel: 0,
  newFeats: [], nextLabel: '', totals: campaignTotals(progress),
  pendingPenalty: null,
};
ui.preview = previewState(6);

function previewState(idx) {
  const st = createRun(idx, progress.refits);
  st.alt = 940; st.speed = 58; st.x = 0.1; st.dist = st.sortie.dist * 0.55;
  st.rivalDist = st.dist - 0.3; st.ringIdx = Math.min(4, st.sortie.rings - 1);
  st.rings.forEach((r, i) => { if (i < st.ringIdx) r.done = 'hit'; });
  st.ringsHit = st.ringIdx; st.chain = 4; st.bestChain = 4; st.score = 3200;
  return st;
}

function startSortie(idx) {
  const st = createRun(idx, progress.refits);
  if (ui.pendingPenalty) {
    st.patient = clamp(st.patient - ui.pendingPenalty.patient, 30, 100);
    st.rivalDist = Math.max(0.5, st.rivalDist - ui.pendingPenalty.rival);
    ui.pendingPenalty = null;
  }
  ui.st = st; ui.screen = 'flight'; ui.view = 'chase'; ui.paused = false;
  ensureAudio();
}

function finishSortie() {
  const st = ui.st;
  ui.newFeats = featsFor(st).filter(f => !progress.feats.includes(f));
  progress.feats.push(...ui.newFeats);
  if (st.result.won) {
    const prev = progress.results[st.sortieIdx];
    const rec = {
      grade: st.touchdown.grade, score: st.score, ringsHit: st.ringsHit,
      beatRival: st.result.beatRival, patient: Math.round(st.patient),
    };
    if (!prev || rec.score > prev.score) progress.results[st.sortieIdx] = rec;
    ui.nextLabel = st.sortieIdx < 7
      ? `▶  TURNAROUND BENCH — THEN SORTIE ${st.sortieIdx + 2}`
      : '▶  CAMPAIGN COMPLETE — BACK TO THE MAP';
  } else {
    ui.nextLabel = `↻  FLY SORTIE ${st.sortieIdx + 1} AGAIN`;
  }
  ui.totals = campaignTotals(progress);
  saveProgress();
  ui.screen = 'settlement';
  if (st.result.won) sfx.land(); else sfx.fail();
  varioTone(0);
}

function toTurnaround(nextIdx) {
  ui.nextSortie = nextIdx;
  const pool = REFITS.filter(r => !progress.refits.includes(r.id));
  const seed = nextIdx * 37 + progress.refits.length * 11;
  ui.refitChoices = [0, 1, 2].map(i => pool[(seed + i * 4) % pool.length]);
  ui.refitSel = 0;
  ui.preview = previewState(nextIdx);
  ui.screen = 'turnaround';
}

function chooseRefit(i) {
  const r = ui.refitChoices[i];
  if (!r) return;
  if (!progress.refits.includes(r.id)) progress.refits.push(r.id);
  ui.pendingPenalty = { patient: r.cost * 2, rival: r.cost * 0.06 };
  saveProgress();
  sfx.choose();
  startSortie(ui.nextSortie);
}

// ------------------------------------------------------------- input
const keys = new Set();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (ui.screen === 'title') {
    if (k === 'arrowleft' || k === 'a') ui.selected = clamp(ui.selected - 1, 0, 7);
    if (k === 'arrowright' || k === 'd') ui.selected = clamp(ui.selected + 1, 0, 7);
    if (k === 'enter' || k === ' ') {
      const unlocked = ui.selected === 0 || progress.results[ui.selected - 1] || params.has('shot');
      if (unlocked) { sfx.click(); startSortie(ui.selected); }
    }
    return;
  }
  if (ui.screen === 'turnaround') {
    if (k === 'arrowleft' || k === 'a') ui.refitSel = clamp(ui.refitSel - 1, 0, 2);
    if (k === 'arrowright' || k === 'd') ui.refitSel = clamp(ui.refitSel + 1, 0, 2);
    if (k === 'enter' || k === ' ') chooseRefit(ui.refitSel);
    if (['1', '2', '3'].includes(k)) chooseRefit(Number(k) - 1);
    if (k === 'escape') { ui.screen = 'title'; ui.preview = previewState(ui.selected); }
    return;
  }
  if (ui.screen === 'settlement') {
    if (k === 'enter' || k === ' ') {
      const st = ui.st;
      if (st.result.won && st.sortieIdx < 7) toTurnaround(st.sortieIdx + 1);
      else if (st.result.won) { ui.screen = 'title'; ui.preview = previewState(7); }
      else startSortie(st.sortieIdx);
    }
    if (k === 'escape') { ui.screen = 'title'; ui.preview = previewState(ui.selected); }
    return;
  }
  // flight
  keys.add(k);
  if (k === 'c') ui.view = ui.view === 'chase' ? 'cockpit' : 'chase';
  if (k === 'p') ui.paused = !ui.paused;
  if (k === 'escape') { ui.screen = 'title'; ui.preview = previewState(ui.selected); varioTone(0); }
  if ((k === '1' || k === '2') && ui.st?.decision) {
    if (applyDecision(ui.st, Number(k) - 1)) sfx.choose();
  }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', e => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  if (ui.screen === 'title') {
    SORTIES.forEach((s, i) => {
      const px = 130 + i * 92, py = 470 - Math.sin(i * 1.15) * 105 - i * 8;
      if (Math.hypot(x - px, y - py) < 34) ui.selected = i;
    });
    if (x > W / 2 - 210 && x < W / 2 + 210 && y > 648 && y < 706) {
      const unlocked = ui.selected === 0 || progress.results[ui.selected - 1];
      if (unlocked) startSortie(ui.selected);
    }
  } else if (ui.screen === 'turnaround') {
    ui.refitChoices.forEach((r, i) => {
      const cx = 76 + i * 392;
      if (x > cx && x < cx + 360 && y > 196 && y < 496) chooseRefit(i);
    });
  } else if (ui.screen === 'settlement') {
    if (x > W / 2 - 260 && x < W / 2 + 260 && y > 640 && y < 696) {
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    }
  } else if (ui.screen === 'flight' && ui.st?.decision) {
    const bx = W - 492, by = 400;
    ui.st.decision.options.forEach((opt, i) => {
      const oy = by + 96 + i * 48;
      if (x > bx + 16 && x < bx + 460 && y > oy && y < oy + 42) {
        if (applyDecision(ui.st, i)) sfx.choose();
      }
    });
  }
});

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

// ------------------------------------------------------------- loop
let last = performance.now(), stallBeepAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  ui.time = now / 1000;
  if (ui.screen === 'flight' && ui.st && !ui.paused && !params.has('shot')) {
    const st = ui.st;
    const input = {
      pitch: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
      bank: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
    };
    const wasDecision = !!st.decision, wasPhase = st.phase, ringsBefore = st.ringsHit;
    step(st, input, dt);
    if (!wasDecision && st.decision) sfx.decision();
    if (st.ringsHit > ringsBefore) sfx.ring(st.chain);
    if (st.stall && now - stallBeepAt > 700) { stallBeepAt = now; sfx.stall(); }
    varioTone(st.inThermal ? st.thermal : 0);
    ui.time = st.t; // banner/radio clocks run on sortie time
    if ((st.phase === 'landed' || st.phase === 'failed') && wasPhase !== st.phase) {
      setTimeout(finishSortie, 900);
      ui.screen = 'flight-done';
    }
  }
  if (ui.screen === 'flight' || ui.screen === 'flight-done') {
    const keep = ui.screen; ui.screen = 'flight';
    draw(ctx, ui); ui.screen = keep;
  } else {
    draw(ctx, ui);
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------- screenshot states
// Real game code, pre-played to the moment that tells the story.
function shotCover() {
  const st = createRun(6, ['polish', 'vario', 'radio']);
  st.t = 104; st.phase = 'rings'; st.ringIdx = 10; st.ringZ = 0.42;
  st.rings.forEach((r, i) => { if (i < 10) r.done = i === 5 ? 'miss' : 'hit'; });
  st.rings[10] = { x: 0.05, alt: 320, done: null };
  st.ringsHit = 9; st.chain = 6; st.bestChain = 6; st.score = 4860;
  st.alt = 284; st.speed = 67; st.heading = 274; st.bank = 0.18; st.pitch = 0.35; st.x = 0.02;
  st.vario = -1.8; st.dist = 0.82; st.rivalDist = 0.61; st.patient = 38;
  st.damage = { wing: 18, skid: 9, canopy: 22, radio: 5 };
  st.thermalsRidden = 3; st.decisionsSeen = 2; st.decisionsTaken = 1;
  st.decision = {
    title: 'BINGO ALTITUDE', body: 'The ledger is nearly empty. Dive for speed, or milk the last lift?',
    deadline: st.t + 7,
    options: [
      { label: 'Dive for the strip', effect: '+14 kt · −240 ft · arrive 20 s sooner' },
      { label: 'Milk the lift', effect: '+320 ft · patient −5% · chain kept' },
    ],
  };
  st.banner = { text: 'RIDING THE LIFT +300', sub: 'RING 10/12 · CHAIN ×6', until: st.t + 99 };
  st.radio = { who: 'SABLE', text: 'Nice thermal. Shame it is mine now.', until: st.t + 99 };
  ui.st = st; ui.screen = 'flight'; ui.view = 'chase'; ui.time = st.t;
}
function shotCockpit() {
  const st = createRun(2, ['tips']);
  st.t = 64; st.ringIdx = 3; st.ringZ = 0.55;
  st.rings.forEach((r, i) => { if (i < 3) r.done = 'hit'; });
  st.rings[3] = { x: -0.08, alt: 880, done: null };
  st.ringsHit = 3; st.chain = 4; st.bestChain = 4; st.score = 2910;
  st.alt = 862; st.speed = 58; st.heading = 91; st.bank = -0.22; st.pitch = -0.1; st.x = -0.05;
  st.vario = 2.4; st.thermal = 3.6; st.inThermal = true;
  st.dist = 4.9; st.rivalDist = 5.25; st.patient = 71;
  st.damage = { wing: 6, skid: 0, canopy: 4, radio: 0 };
  st.thermalsRidden = 2;
  st.banner = { text: 'SMOOTH +300', sub: 'RING 3/9 · CHAIN ×4', until: st.t + 99 };
  st.radio = { who: 'CLINIC', text: 'That climb — we felt it down here.', until: st.t + 99 };
  ui.st = st; ui.screen = 'flight'; ui.view = 'cockpit'; ui.time = st.t;
}
function shotTurnaround() {
  progress.results = [
    { grade: 'A', score: 5210, ringsHit: 6, beatRival: true },
    { grade: 'B', score: 4980, ringsHit: 7, beatRival: false },
    { grade: 'A', score: 6340, ringsHit: 9, beatRival: true },
    { grade: 'S', score: 8120, ringsHit: 10, beatRival: true },
    { grade: 'B', score: 5870, ringsHit: 8, beatRival: false },
    { grade: 'A', score: 7240, ringsHit: 11, beatRival: true },
    null, null,
  ];
  progress.refits = ['polish', 'vario', 'tips'];
  progress.feats = ['First Thermal', 'Ring Threader', 'Chain ×4', 'Chain ×6', 'Greased It', 'Beat Sable', 'All Rings'];
  ui.totals = campaignTotals(progress);
  toTurnaround(6);
  ui.refitChoices = [REFITS[1], REFITS[6], REFITS[10]]; // Strip Frame / Clinic Relay / Sable's Map
  ui.refitSel = 1;
}
function shotSettlement() {
  const st = createRun(6, ['polish', 'vario', 'radio']);
  st.t = 112; st.phase = 'landed'; st.ringIdx = 12; st.ringsHit = 11;
  st.rings.forEach((r, i) => { r.done = i === 5 ? 'miss' : 'hit'; });
  st.chain = 6; st.bestChain = 8; st.score = 6420; st.patient = 34;
  st.alt = 0; st.speed = 49; st.heading = 270; st.dist = 0; st.rivalDist = 0.18;
  st.thermalsRidden = 4; st.decisionsSeen = 3; st.decisionsTaken = 3;
  st.damage = { wing: 18, skid: 14, canopy: 22, radio: 5 };
  st.touchdown = { sink: 0.9, centre: 0.05, speed: 49, total: 92, grade: 'S', sinkScore: 94, centreScore: 94, speedScore: 96 };
  st.result = { won: true, beatRival: true, bonus: [true, true, true],
    reason: 'NIA is safe — and Sable is still out there, watching you land.' };
  st.recorder = [];
  for (let t = 0; t <= 112; t += 2) {
    const alt = 1180 + Math.sin(t / 15) * 380 - t * 4.6 + (t > 88 ? -(t - 88) * 34 : 0);
    st.recorder.push({ t, alt: Math.max(0, Math.round(alt)), speed: Math.round(54 + Math.sin(t / 10) * 12 + (t > 88 ? -7 : 0)) });
  }
  progress.feats = ['First Thermal', 'Ring Threader', 'Chain ×4', 'Chain ×6', 'Chain ×8', 'Greased It',
    'On the Numbers', 'Beat Sable', 'All Rings', 'Serum Delivered', 'Bingo Altitude Survived'];
  ui.st = st; ui.screen = 'settlement';
  ui.newFeats = ['Serum Delivered', 'Bingo Altitude Survived'];
  ui.nextLabel = '▶  TURNAROUND BENCH — THEN SORTIE 8';
}

// ------------------------------------------------------------- self-test
function autopilot(st) {
  // A competent club pilot: chase the ring, milk thermals when low, land gentle.
  let guard = 0;
  while (st.phase !== 'landed' && st.phase !== 'failed' && guard++ < 60 * 420) {
    let targetX = 0, targetAlt = 700;
    if (st.phase === 'rings') {
      const ring = st.rings[st.ringIdx];
      targetX = ring.x; targetAlt = ring.alt;
    } else {
      targetX = 0; targetAlt = Math.max(0, st.dist * 300);
    }
    if (st.alt < 420 && st.phase === 'rings') {
      const frac = 1 - st.dist / st.sortie.dist;
      const th = st.thermals.find(t => Math.abs(t.at - frac) < 0.06);
      if (th) { targetX = th.x; targetAlt = 1100; }
    }
    const input = {
      bank: clamp((targetX - st.x) * 2.2, -1, 1),
      pitch: clamp((st.alt - targetAlt) / 260, -1, 1),
    };
    if (st.speed < 42) input.pitch = Math.max(input.pitch, 0.55);
    if (st.speed > 74) input.pitch = Math.min(input.pitch, -0.4);
    if (st.decision) applyDecision(st, st.alt < 500 ? 1 : 0);
    step(st, input, 1 / 60);
  }
  return st;
}

function selftest() {
  const checks = [];
  const ok = (name, cond) => checks.push([name, !!cond]);
  ok('8 sorties, 24 stages', SORTIES.length === 8 && SORTIES.reduce((a, s) => a + s.stages.length, 0) === 24);
  ok('12 refits', REFITS.length === 12);
  ok('mult tiers', multFor(0).mult === 1 && multFor(6).mult === 4 && multFor(10).name === 'ON RAILS');
  const st = createRun(0, []);
  ok('run starts airborne', st.alt > 1000 && st.phase === 'rings' && st.rings.length === 6);
  autopilot(st);
  ok('autopilot finishes sortie 1', st.phase === 'landed' || st.phase === 'failed');
  ok('autopilot lands sortie 1', st.phase === 'landed');
  ok('touchdown graded', !!st.touchdown && st.touchdown.total > 0);
  ok('recorder recorded', st.recorder.length > 20);
  ok('patient/rival moved', st.patient < 100 && st.rivalDist < st.sortie.dist);
  const st2 = createRun(6, ['polish', 'flare', 'radio']);
  autopilot(st2);
  ok('autopilot finishes serum run', st2.phase === 'landed' || st2.phase === 'failed');
  const st3 = createRun(3, []);
  st3.decision = { title: 'T', body: '', deadline: 99, options: [
    { label: 'a', effect: '', fx: { alt: -180, gain: 0.4 } },
    { label: 'b', effect: '', fx: { alt: 260, patient: -4 } }] };
  const altBefore = st3.alt;
  ok('decision applies numeric fx', applyDecision(st3, 0) && st3.alt === altBefore - 180 && !st3.decision);
  const st4 = createRun(1, []);
  st4.decision = { title: 'T', body: '', deadline: st4.t + 0.01, options: [
    { label: 'a', effect: '', fx: {} }, { label: 'b', effect: '', fx: {} }] };
  step(st4, { pitch: 0, bank: 0 }, 0.05);
  ok('expired decision penalised', !st4.decision);
  const st5 = createRun(0, []);
  for (let i = 0; i < 600; i++) step(st5, { pitch: 1, bank: 0 }, 1 / 60);
  ok('sustained dive gains speed, spends altitude', st5.speed > 54 && st5.alt < 1180);
  const st6 = createRun(0, []);
  st6.x = st6.thermals[0].x; st6.dist = st6.sortie.dist * (1 - st6.thermals[0].at);
  const alt6 = st6.alt;
  for (let i = 0; i < 300; i++) step(st6, { pitch: -0.2, bank: 0 }, 1 / 60);
  ok('thermal pays altitude', st6.alt > alt6 - 60 && st6.thermalsRidden >= 1);
  ok('feats computed', Array.isArray(featsFor(st)));
  ok('campaign totals', campaignTotals({ results: [null], feats: [] }).sorties === 0);
  const failed = checks.filter(([, c]) => !c);
  const msg = failed.length
    ? `SELFTEST FAIL ${failed.map(([n]) => n).join('; ')}`
    : `SELFTEST OK ${checks.length} checks · sortie1 ${st.phase} grade ${st.touchdown?.grade} rings ${st.ringsHit}/${st.sortie.rings} patient ${Math.round(st.patient)}% · serum ${st2.phase} rings ${st2.ringsHit}/${st2.sortie.rings} patient ${Math.round(st2.patient)}%`;
  document.title = msg;
  const div = document.createElement('div');
  div.id = 'selftest'; div.textContent = msg;
  div.style.cssText = 'position:fixed;left:8px;bottom:8px;color:#8be26b;font:14px monospace;z-index:9';
  document.body.appendChild(div);
  console.log(msg);
  return msg;
}

const shot = params.get('shot');
if (shot) document.body.classList.add('shot');
if (shot === 'cover') shotCover();
else if (shot === 'cockpit') shotCockpit();
else if (shot === 'turnaround') shotTurnaround();
else if (shot === 'settlement') shotSettlement();
if (params.has('selftest')) selftest();
requestAnimationFrame(frame);
