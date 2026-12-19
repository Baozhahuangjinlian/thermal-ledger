// THERMAL LEDGER — pure flight model. No DOM, no canvas: the sim and the
// self-test run this exact code, so what the screenshots show is what plays.
import { SORTIES, DECISIONS, MULT_TIERS, RADIO } from './data.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const PATIENT_RATE = 1.35; // %/s multiplier on sortie decay

export function multFor(chain) {
  let t = MULT_TIERS[0];
  for (const tier of MULT_TIERS) if (chain >= tier.at) t = tier;
  return t;
}

export function createRun(sortieIdx, refitIds = [], seed = 20261219) {
  const s = SORTIES[sortieIdx];
  const rand = rng(seed + sortieIdx * 7919);
  const rings = [];
  for (let i = 0; i < s.rings; i++) {
    rings.push({
      x: Math.round((rand() * 1.3 - 0.65) * 100) / 100,       // lateral −1..1
      alt: 520 + Math.round(rand() * 620),                      // ring centre ft
      done: null,                                               // 'hit' | 'miss'
    });
  }
  const thermals = [];
  for (let i = 0; i < 5; i++) {
    thermals.push({ at: 0.12 + i * 0.19 + rand() * 0.05, x: rand() * 1.2 - 0.6, str: 2.4 + rand() * 2.2 });
  }
  return {
    sortieIdx, sortie: s, refits: new Set(refitIds),
    phase: 'rings',            // rings -> approach -> landed | failed
    t: 0, dist: s.dist, rivalDist: s.dist + 0.15,
    alt: 1180, speed: 54, heading: 274, bank: 0, pitch: 0, x: 0,
    vario: 0, thermal: 0, inThermal: false, stall: false, stalled: false,
    rings, ringIdx: 0, ringZ: 1, thermals, thermalsRidden: 0, wasInThermal: false,
    chain: 0, bestChain: 0, score: 0, ringsHit: 0,
    patient: 100, damage: { wing: 0, skid: 0, radio: 0, canopy: 0 },
    decision: null, decisionsSeen: 0, decisionsTaken: 0, nextDecisionAt: 3,
    radio: { who: 'TOWER', text: RADIO.start[sortieIdx % RADIO.start.length][1], until: 6 },
    banner: null, recorder: [], recT: 0, goArounds: 0, flareUsed: false,
    touchdown: null, result: null, minAlt: 1180, rand,
  };
}

function say(st, who, text, dur = 4.5) { st.radio = { who, text, until: st.t + dur }; }
function pick(st, arr) { return arr[Math.floor(st.rand() * arr.length)]; }

export function applyDecision(st, optIdx) {
  if (!st.decision) return false;
  const opt = st.decision.options[optIdx];
  const fx = opt.fx;
  if (fx.alt) st.alt = Math.max(60, st.alt + fx.alt);
  if (fx.speed) st.speed = clamp(st.speed + fx.speed, 30, 96);
  if (fx.gain) st.dist = Math.max(0.2, st.dist - fx.gain);
  if (fx.rivalGain) st.rivalDist = Math.max(0.2, st.rivalDist - fx.rivalGain);
  if (fx.patient) st.patient = clamp(st.patient + fx.patient, 0, 100);
  if (fx.dmg) st.damage[fx.dmg[0]] = clamp(st.damage[fx.dmg[0]] + fx.dmg[1], 0, 100);
  if (fx.chain) st.chain = Math.max(0, st.chain + fx.chain);
  if (fx.thermal) st.thermalBoost = fx.thermal;
  st.decisionsTaken++;
  st.banner = { text: opt.label.toUpperCase(), sub: opt.effect, until: st.t + 2.2 };
  st.decision = null;
  return true;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// input: {pitch:-1..1 (1 = nose down / dive), bank:-1..1}
export function step(st, input, dt) {
  if (st.phase === 'landed' || st.phase === 'failed') return st;
  const s = st.sortie;
  st.t += dt;

  // --- attitude -----------------------------------------------------------
  const bankRate = st.refits.has('tips') ? 2.6 : 2.0;
  st.bank += clamp(input.bank * 0.85 - st.bank, -bankRate * dt, bankRate * dt);
  st.pitch += clamp(input.pitch - st.pitch, -1.8 * dt, 1.8 * dt);
  st.heading = (st.heading + st.bank * 26 * dt + 360) % 360;
  st.x = clamp(st.x + st.bank * 0.55 * dt, -1.25, 1.25);

  // --- thermals: altitude income -----------------------------------------
  const frac = 1 - st.dist / s.dist;
  let lift = 0;
  const width = st.refits.has('vario') ? 0.52 : 0.42;
  for (const th of st.thermals) {
    const near = Math.abs(frac - th.at) < 0.045 && Math.abs(st.x - th.x) < width;
    if (near) lift = Math.max(lift, th.str * (st.refits.has('light') ? 1.25 : 1));
  }
  if (st.thermalBoost) { lift += st.thermalBoost; st.thermalBoost = Math.max(0, st.thermalBoost - dt * 0.5); }
  st.inThermal = lift > 0.4;
  if (st.inThermal && !st.wasInThermal) {
    st.thermalsRidden++;
    const [who, text] = pick(st, RADIO.thermal); say(st, who, text);
  }
  st.wasInThermal = st.inThermal;
  st.thermal = lift;

  // --- energy ledger: dive spends altitude, climb spends speed -----------
  const sinkBase = (st.refits.has('polish') ? 1.05 : 1.2)
    + Math.pow(Math.max(0, st.speed - 46), 2) / 1400 + st.bank * st.bank * 1.6;
  st.stall = st.speed < 36;
  if (st.stall) st.stalled = true;
  const stallSink = st.stall ? (36 - st.speed) * 0.55 : 0;
  st.vario = lift - sinkBase - stallSink + (-st.pitch) * 3.8;
  st.alt += st.vario * 3.28 * dt * 3.0;              // m/s -> ft, arcade-scaled
  const diveGain = st.refits.has('ballast') ? 11 : 9;
  st.speed += (st.pitch * diveGain - (st.speed - 52) * 0.10 - lift * 0.35) * dt;
  st.speed = clamp(st.speed, 26, 96);
  st.minAlt = Math.min(st.minAlt, st.alt);

  // --- progress: you, Sable, the patient ----------------------------------
  const nmPerSec = st.speed / 360;                    // arcade scale: 54 kt ≈ 0.15 nm/s
  st.dist -= nmPerSec * dt;
  const rubber = clamp((st.rivalDist - st.dist) * 0.6, -3.5, 3.5);
  st.rivalDist -= ((s.rivalKt - 9 + rubber) / 360) * dt; // she is beatable, barely
  const decay = s.decay * (st.refits.has('radio') ? 0.8 : 1);
  st.patient = clamp(st.patient - decay * dt * PATIENT_RATE, 0, 100);
  if (st.patient < 30 && st.t > (st.patientWarnedAt || 0) + 18) {
    st.patientWarnedAt = st.t;
    const [who, text] = pick(st, RADIO.patientLow); say(st, who, text, 5);
  }
  if (st.rivalDist < st.dist - 0.55 && st.t > (st.rivalWarnedAt || 0) + 22) {
    st.rivalWarnedAt = st.t;
    const [who, text] = pick(st, RADIO.rivalAhead); say(st, who, text);
  }

  // --- rings ---------------------------------------------------------------
  if (st.phase === 'rings') {
    const segNm = (s.dist * 0.70) / s.rings; // last 30% is the final glide
    st.ringZ -= (nmPerSec / segNm) * dt;
    if (st.ringZ <= 0) {
      const ring = st.rings[st.ringIdx];
      const dx = Math.abs(st.x - ring.x), dAlt = Math.abs(st.alt - ring.alt);
      if (dx < 0.38 && dAlt < 330) {
        ring.done = 'hit'; st.ringsHit++; st.chain++;
        st.bestChain = Math.max(st.bestChain, st.chain);
        const tier = multFor(st.chain);
        const pts = 100 * tier.mult;
        st.score += pts;
        st.banner = { text: `${tier.name} +${pts}`, sub: `RING ${st.ringIdx + 1}/${s.rings} · CHAIN ×${st.chain}`, until: st.t + 1.9 };
        if (st.chain % 3 === 0) { const [who, text] = pick(st, RADIO.ring); say(st, who, text); }
      } else {
        ring.done = 'miss'; st.chain = 0;
        st.banner = { text: 'RING MISSED', sub: dx >= 0.38 ? 'WIDE OF THE RING' : 'WRONG HEIGHT', until: st.t + 1.9 };
        const [who, text] = pick(st, RADIO.miss); say(st, who, text);
      }
      st.ringIdx++; st.ringZ = 1;
      if (st.ringIdx >= s.rings) {
        st.phase = 'approach';
        const [who, text] = pick(st, RADIO.final); say(st, who, text, 5);
      } else if (st.ringIdx === st.nextDecisionAt && !st.decision) {
        const d = DECISIONS[st.decisionsSeen % DECISIONS.length];
        st.decision = { ...d, deadline: st.t + (st.refits.has('tea') ? 11 : 9) };
        st.decisionsSeen++; st.nextDecisionAt += 4;
      }
    }
  }

  // --- decision clock ------------------------------------------------------
  if (st.decision && st.t > st.decision.deadline) {
    // No choice is a choice: the sky decides, and it is not kind.
    st.alt = Math.max(60, st.alt - 140); st.patient = clamp(st.patient - 3, 0, 100);
    st.banner = { text: 'THE SKY DECIDED', sub: '−140 ft · patient −3%', until: st.t + 2.2 };
    st.decision = null;
  }

  // --- ground truth ---------------------------------------------------------
  if (st.alt <= 0) {
    if (st.phase === 'approach' && st.dist < 2.2) land(st);
    else if (st.refits.has('flare') && !st.flareUsed) {
      st.flareUsed = true; st.alt = 300; st.goArounds++;
      st.banner = { text: 'FLARE! GO AROUND', sub: '+300 ft · one free mistake spent', until: st.t + 2.4 };
      say(st, 'TOWER', 'Flare seen, Ledger. Climb away, come back kinder.');
    } else {
      st.phase = 'failed';
      st.result = { won: false, reason: 'Put her down in the scrub, short of the strip.' };
    }
  }
  if (st.patient <= 0 && st.phase !== 'landed') {
    st.phase = 'failed';
    st.result = { won: false, reason: `${s.patient} faded before you arrived. The ledger does not forgive.` };
  }
  if (st.dist <= 0 && st.phase === 'approach' && st.alt > 520) {
    // Overshot the strip with height to burn: one circuit, patient pays.
    st.dist = 1.8; st.goArounds++; st.patient = clamp(st.patient - 5, 0, 100);
    st.banner = { text: 'GO AROUND', sub: 'TOO HIGH · patient −5% · circuit again', until: st.t + 2.4 };
  } else if (st.dist <= 0 && st.phase === 'approach') {
    st.dist = 0.05; // on short final; ground will decide
  }

  // --- flight recorder -------------------------------------------------------
  st.recT += dt;
  if (st.recT > 1) { st.recT = 0; st.recorder.push({ t: Math.round(st.t), alt: Math.round(st.alt), speed: Math.round(st.speed) }); }
  return st;
}

function land(st) {
  const s = st.sortie;
  const sink = Math.max(0, -st.vario);
  const centre = Math.abs(st.x);
  const speedErr = Math.abs(st.speed - 50);
  const kind = st.refits.has('seat') ? 0.8 : 1;
  const sinkScore = clamp(100 - sink * 22 * kind, 0, 100);
  const centreScore = clamp(100 - centre * 130, 0, 100);
  const speedScore = clamp(100 - speedErr * 4, 0, 100);
  const total = Math.round(sinkScore * 0.45 + centreScore * 0.3 + speedScore * 0.25);
  const hard = sink > 2.6;
  if (hard) {
    const dmg = (sink - 2.6) * 14 * (st.refits.has('skid') ? 0.5 : 1) * (st.refits.has('light') ? 1.4 : 1);
    st.damage.skid = clamp(st.damage.skid + dmg, 0, 100);
    st.damage.wing = clamp(st.damage.wing + dmg * 0.4, 0, 100);
  }
  const beatRival = st.rivalDist > 0.02;
  const bonus = [
    st.ringsHit === s.rings,
    st.bestChain >= 6,
    beatRival,
  ];
  st.score += total * 4 + Math.round(st.patient) * 6 + (beatRival ? 500 : 0);
  st.touchdown = {
    sink: Math.round(sink * 10) / 10, centre: Math.round(centre * 100) / 100,
    speed: Math.round(st.speed), total,
    grade: total >= 88 ? 'S' : total >= 76 ? 'A' : total >= 62 ? 'B' : total >= 45 ? 'C' : 'D',
    sinkScore: Math.round(sinkScore), centreScore: Math.round(centreScore), speedScore: Math.round(speedScore),
  };
  st.phase = 'landed';
  st.result = {
    won: true, beatRival, bonus,
    reason: beatRival
      ? `${s.patient} is safe — and Sable is still out there, watching you land.`
      : `${s.patient} is safe. Sable beat you home, and she will mention it.`,
  };
}

// Campaign bookkeeping (localStorage handled by main.js).
export function campaignTotals(progress) {
  const done = progress.results.filter(Boolean);
  return {
    sorties: done.length,
    score: done.reduce((a, r) => a + (r.score || 0), 0),
    rings: done.reduce((a, r) => a + (r.ringsHit || 0), 0),
    winsVsRival: done.filter(r => r.beatRival).length,
    feats: progress.feats.length,
  };
}

export function featsFor(st) {
  const out = [];
  const s = st.sortie;
  if (st.thermalsRidden > 0) out.push('First Thermal');
  if (st.ringsHit >= 5) out.push('Ring Threader');
  if (st.bestChain >= 4) out.push('Chain ×4');
  if (st.bestChain >= 6) out.push('Chain ×6');
  if (st.bestChain >= 8) out.push('Chain ×8');
  if (st.bestChain >= 10) out.push('ON RAILS ×10');
  if (st.touchdown && st.touchdown.sink < 1.2) out.push('Greased It');
  if (st.touchdown && st.touchdown.centre < 0.08) out.push('On the Numbers');
  if (st.result?.beatRival) out.push('Beat Sable');
  if (st.patient > 50 && st.phase === 'landed') out.push('Patient Above 50%');
  if (!st.stalled && st.phase === 'landed') out.push('No Stall');
  if (st.ringsHit === s.rings) out.push('All Rings');
  if (st.goArounds > 0) out.push('Go-Around');
  if (st.minAlt < 220 && st.phase === 'landed') out.push('Bingo Altitude Survived');
  return out;
}
