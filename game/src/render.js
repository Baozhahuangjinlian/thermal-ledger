// THERMAL LEDGER — all canvas rendering: pseudo-3D chase & cockpit views,
// glass-cockpit HUD, campaign map, turnaround bench and logbook settlement.
import { SORTIES, FEATS, RIVAL, PILOT } from './data.js';
import { clamp, multFor, PATIENT_RATE } from './engine.js';

export const W = 1280, H = 800;
const INK = '#f4ead8', AMBER = '#ffb84d', CYAN = '#6ee7e0', PINK = '#ff5d73',
  GREEN = '#8be26b', PANEL = 'rgba(12,16,34,0.82)', LINE = 'rgba(255,184,77,0.55)';

function rr(c, x, y, w, h, r = 10) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function panel(c, x, y, w, h, title) {
  c.fillStyle = PANEL; rr(c, x, y, w, h); c.fill();
  c.strokeStyle = LINE; c.lineWidth = 1.4; c.stroke();
  if (title) {
    c.fillStyle = AMBER; c.font = '700 13px "Trebuchet MS",sans-serif'; c.textAlign = 'left';
    c.fillText(title, x + 14, y + 22);
    c.strokeStyle = 'rgba(255,184,77,0.3)'; c.beginPath(); c.moveTo(x + 14, y + 30); c.lineTo(x + w - 14, y + 30); c.stroke();
  }
}
function txt(c, s, x, y, size = 16, color = INK, align = 'left', weight = 600) {
  c.fillStyle = color; c.font = `${weight} ${size}px "Trebuchet MS",Verdana,sans-serif`;
  c.textAlign = align; c.fillText(s, x, y);
}
function wrap(c, s, x, y, maxW, lh, size = 15, color = INK) {
  c.font = `600 ${size}px "Trebuchet MS",sans-serif`; c.fillStyle = color; c.textAlign = 'left';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + w).width > maxW && line) { c.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) c.fillText(line, x, yy);
  return yy + lh;
}
function bar(c, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  c.fillStyle = bg; rr(c, x, y, w, h, h / 2); c.fill();
  if (frac > 0) { c.fillStyle = color; rr(c, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); c.fill(); }
}
// deterministic ridge silhouette
function ridge(c, baseY, amp, seed, scroll, color) {
  c.fillStyle = color; c.beginPath(); c.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 32) {
    const i = Math.floor((x + scroll) / 32);
    const n = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
    const n2 = Math.abs(Math.sin((i + 1) * 12.9898 + seed) * 43758.5453) % 1;
    const f = ((x + scroll) % 32) / 32;
    const hgt = amp * (0.35 + 0.65 * (n + (n2 - n) * f));
    // mesa steps: quantise a little for flat tops
    c.lineTo(x, baseY - Math.round(hgt / 14) * 14);
  }
  c.lineTo(W, baseY); c.closePath(); c.fill();
}

function sky(c, dusk, t) {
  const g = c.createLinearGradient(0, 0, 0, 500);
  g.addColorStop(0, dusk > 0.7 ? '#101736' : '#27406e');
  g.addColorStop(0.45, dusk > 0.7 ? '#4a2c5e' : '#7a5a8e');
  g.addColorStop(0.78, '#e2703a'); g.addColorStop(1, '#ffb84d');
  c.fillStyle = g; c.fillRect(0, 0, W, 505);
  if (dusk > 0.4) { // early stars
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 240;
      c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(i * 7 + t * 0.7)) * dusk;
      c.fillRect(x, y, 2, 2);
    }
    c.globalAlpha = 1;
  }
  // low sun + glow
  const sx = 300, sy = 452 - (1 - dusk) * 130;
  const glow = c.createRadialGradient(sx, sy, 10, sx, sy, 260);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)'); glow.addColorStop(0.25, 'rgba(255,150,70,0.45)');
  glow.addColorStop(1, 'rgba(255,120,60,0)');
  c.fillStyle = glow; c.fillRect(sx - 270, sy - 270, 540, 540);
  c.fillStyle = '#ffd98c'; c.beginPath(); c.arc(sx, sy, 42, 0, 7); c.fill();
  // cloud bands
  c.fillStyle = 'rgba(255,190,150,0.35)';
  for (let i = 0; i < 7; i++) {
    const y = 90 + i * 46, x = ((i * 331 + t * (4 + i)) % (W + 420)) - 210;
    c.beginPath(); c.ellipse(x, y, 150 - i * 9, 13, 0, 0, 7); c.ellipse(x + 80, y + 8, 100, 10, 0, 0, 7); c.fill();
  }
}

function ground(c, st, t) {
  const horizon = 498, vpX = W / 2 - st.x * 170 - st.bank * 60;
  const g = c.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#c97e4a'); g.addColorStop(0.35, '#a35a38'); g.addColorStop(1, '#5e3226');
  c.fillStyle = g; c.fillRect(0, horizon, W, H - horizon);
  // salt-pan perspective bands scrolling toward the viewer
  const scroll = (st.sortie.dist - st.dist) * 3.2;
  for (let i = 0; i < 14; i++) {
    const p = ((i / 14) + (scroll % (1 / 14))) % 1;
    const y = horizon + Math.pow(p, 2.1) * (H - horizon);
    c.strokeStyle = `rgba(255,226,180,${0.10 + p * 0.30})`; c.lineWidth = 1 + p * 3;
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }
  for (let i = -9; i <= 9; i++) {
    c.strokeStyle = 'rgba(255,226,180,0.20)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(vpX + i * 26, horizon); c.lineTo(vpX + i * 210, H); c.stroke();
  }
  // salt cracks / scrub speckle
  for (let i = 0; i < 130; i++) {
    const seed = i * 61.7, p = ((seed % 97) / 97 + scroll * 0.14) % 1;
    const y = horizon + Math.pow(p, 2) * 300, x = (seed * 13.3 % W) + (vpX - W / 2) * p;
    c.fillStyle = i % 5 ? 'rgba(70,40,30,0.5)' : 'rgba(255,240,210,0.55)';
    c.fillRect(x, y, 2 + p * 7, 1.6 + p * 2.4);
  }
  // clinic lights far ahead
  c.fillStyle = '#ffe9a8';
  for (let i = 0; i < 9; i++) {
    const x = vpX + (i - 4) * 17, y = horizon + 6 + (i % 3) * 3;
    c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3 + i); c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  return { horizon, vpX };
}

function thermalColumn(c, x, baseY, str, t, active) {
  c.save();
  for (let i = 0; i < 9; i++) {
    const p = ((i / 9) + (t * 0.16) % (1 / 9)) % 1;
    const y = baseY - p * 330, r = 16 + p * 58;
    c.strokeStyle = `rgba(255,196,86,${(active ? 0.75 : 0.4) * (1 - p)})`;
    c.lineWidth = 3.2 - p * 1.6;
    c.beginPath(); c.ellipse(x + Math.sin(p * 9 + t * 2) * 14, y, r, r * 0.30, 0, 0, 7); c.stroke();
  }
  c.fillStyle = active ? '#ffd98c' : 'rgba(255,217,140,0.75)';
  c.font = '800 15px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
  c.fillText(`▲ THERMAL +${str.toFixed(1)}`, x + 86, baseY - 330);
  c.restore();
}

function ringAhead(c, st, vpX) {
  if (st.phase !== 'rings') return;
  const ring = st.rings[st.ringIdx];
  const z = st.ringZ;
  const cx = vpX + (ring.x - st.x) * (120 + (1 - z) * 300);
  const cy = 430 - (ring.alt - st.alt) * 0.16 - (1 - z) * 30;
  const r = 34 + Math.pow(1 - z, 1.6) * 128;
  const aligned = Math.abs(st.x - ring.x) < 0.38 && Math.abs(st.alt - ring.alt) < 330;
  c.save();
  c.shadowColor = aligned ? GREEN : AMBER; c.shadowBlur = 26;
  c.strokeStyle = aligned ? GREEN : AMBER; c.lineWidth = 7;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke();
  c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
  c.beginPath(); c.arc(cx, cy, r - 8, 0, 7); c.stroke();
  // chevrons + label
  c.fillStyle = aligned ? GREEN : AMBER;
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const px = cx + Math.cos(a) * (r + 13), py = cy + Math.sin(a) * (r + 13);
    c.beginPath(); c.moveTo(px, py);
    c.lineTo(px - Math.cos(a - 0.5) * 15, py - Math.sin(a - 0.5) * 15);
    c.lineTo(px - Math.cos(a + 0.5) * 15, py - Math.sin(a + 0.5) * 15); c.closePath(); c.fill();
  }
  txt(c, `RING ${st.ringIdx + 1}/${st.sortie.rings}`, cx, cy - r - 24, 19, aligned ? GREEN : AMBER, 'center', 800);
  txt(c, `${ring.alt} ft`, cx, cy + r + 30, 15, INK, 'center', 700);
  c.restore();
}

function runway(c, st, vpX, horizon) {
  if (st.phase !== 'approach' && st.phase !== 'landed') return;
  const closeness = clamp(1 - st.dist / 1.7, 0.12, 1);
  const cx = vpX - st.x * 240;
  const topY = horizon + 8, botY = horizon + 60 + closeness * 235;
  const topW = 26 + closeness * 40, botW = 90 + closeness * 330;
  c.fillStyle = '#3a3f4a';
  c.beginPath(); c.moveTo(cx - topW, topY); c.lineTo(cx + topW, topY);
  c.lineTo(cx + botW, botY); c.lineTo(cx - botW, botY); c.closePath(); c.fill();
  c.strokeStyle = '#f4ead8'; c.lineWidth = 3; c.stroke();
  // centreline dashes + threshold + numbers
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const p = i / 6, y = topY + (botY - topY) * p, w = 3 + p * 12;
    c.fillRect(cx - w / 2, y, w, 5 + p * 20);
  }
  for (let i = -3; i <= 3; i++) if (i) c.fillRect(cx + i * botW * 0.16 - 4, botY - 34, 8, 26);
  txt(c, '27', cx, botY - 48, 15 + closeness * 26, '#ffffff', 'center', 900);
  // PAPI lights: 2 white 2 red = on glidepath
  const onPath = Math.abs(st.alt - st.dist * 300) < 130;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = (onPath ? i < 2 : st.alt > st.dist * 300) ? '#ffffff' : '#ff4040';
    c.shadowColor = c.fillStyle; c.shadowBlur = 12;
    c.beginPath(); c.arc(cx - botW - 26 - i * 20, botY - 30, 6, 0, 7); c.fill();
  }
  c.shadowBlur = 0;
  txt(c, `STRIP 27 · ${st.dist.toFixed(2)} nm`, cx, topY - 14, 17, CYAN, 'center', 800);
}

function glider(c, x, y, scale, bank, pitch, colors, label) {
  c.save(); c.translate(x, y); c.rotate(bank * 0.55); c.scale(scale, scale * (1 - Math.abs(pitch) * 0.12));
  // shadow handled by caller; long sailplane wings with winglets
  const wing = c.createLinearGradient(-270, 0, 270, 0);
  wing.addColorStop(0, colors[1]); wing.addColorStop(0.5, colors[0]); wing.addColorStop(1, colors[1]);
  c.fillStyle = wing;
  c.beginPath(); // left wing: broad chord, orange underside, upturned winglet
  c.moveTo(-10, -16); c.lineTo(-258, -52); c.lineTo(-284, -86); c.lineTo(-262, -90); c.lineTo(-246, -60);
  c.lineTo(-8, 26); c.closePath(); c.fill();
  c.beginPath(); // right wing
  c.moveTo(10, -16); c.lineTo(258, -52); c.lineTo(284, -86); c.lineTo(262, -90); c.lineTo(246, -60);
  c.lineTo(8, 26); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(30,20,40,0.6)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(-246, -60); c.lineTo(-8, 26); c.moveTo(246, -60); c.lineTo(8, 26); c.stroke();
  // aileron hinge lines + tip stripes
  c.strokeStyle = 'rgba(30,20,40,0.4)'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(-238, -44); c.lineTo(-70, 8); c.moveTo(238, -44); c.lineTo(70, 8); c.stroke();
  c.fillStyle = colors[1];
  c.beginPath(); c.moveTo(-258, -52); c.lineTo(-226, -46); c.lineTo(-214, -34); c.lineTo(-246, -60); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(258, -52); c.lineTo(226, -46); c.lineTo(214, -34); c.lineTo(246, -60); c.closePath(); c.fill();
  // fuselage (seen from behind-above)
  const fus = c.createLinearGradient(0, -95, 0, 95);
  fus.addColorStop(0, '#ffffff'); fus.addColorStop(0.55, colors[0]); fus.addColorStop(1, colors[1]);
  c.fillStyle = fus;
  c.beginPath(); c.ellipse(0, 0, 21, 98, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(30,20,40,0.5)'; c.stroke();
  // canopy
  c.fillStyle = '#173a5e'; c.beginPath(); c.ellipse(0, -38, 13.5, 34, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(160,225,255,0.75)'; c.beginPath(); c.ellipse(-4, -52, 5, 17, -0.25, 0, 7); c.fill();
  // T-tail
  c.fillStyle = colors[1];
  c.beginPath(); c.moveTo(-4, 78); c.lineTo(-64, 104); c.lineTo(-58, 114); c.lineTo(-3, 94); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(4, 78); c.lineTo(64, 104); c.lineTo(58, 114); c.lineTo(3, 94); c.closePath(); c.fill();
  c.fillStyle = colors[0]; c.beginPath(); c.moveTo(0, 62); c.lineTo(7, 98); c.lineTo(-7, 98); c.closePath(); c.fill();
  // registration + stripe
  c.fillStyle = colors[1]; c.fillRect(-19, 18, 38, 7);
  if (label) txt(c, label, 0, 52, 15, '#26304d', 'center', 900);
  c.restore();
}

function scene(c, st, t, view) {
  sky(c, st.sortie.dusk, t);
  const scroll = (st.sortie.dist - st.dist) * 900;
  ridge(c, 502, 150, 3.1, scroll * 0.12 - st.x * 40, 'rgba(74,44,84,0.85)');
  ridge(c, 506, 96, 7.7, scroll * 0.3 - st.x * 90, 'rgba(96,52,62,0.95)');
  ridge(c, 510, 52, 13.3, scroll * 0.65 - st.x * 150, '#6e3b33');
  const { horizon, vpX } = ground(c, st, t);
  // thermals near current position
  const frac = 1 - st.dist / st.sortie.dist;
  for (const th of st.thermals) {
    const ahead = th.at - frac;
    if (ahead > -0.05 && ahead < 0.16) {
      const x = vpX + (th.x - st.x) * 330;
      thermalColumn(c, x, horizon + 46 - ahead * 160, th.str, t, st.inThermal && Math.abs(st.x - th.x) < 0.5);
    }
  }
  runway(c, st, vpX, horizon);
  ringAhead(c, st, vpX);
  // Sable, ahead or behind, in pink
  const gap = st.dist - st.rivalDist; // >0 she is ahead
  if (gap > -0.4 && gap < 2.2 && st.phase !== 'landed') {
    const sc = clamp(0.42 - gap * 0.13, 0.13, 0.5);
    const rx = vpX + 255 - gap * 40, ry = 392 - gap * 26 + Math.sin(t * 2.1) * 5;
    glider(c, rx, ry, sc, Math.sin(t * 0.9) * 0.35, 0, ['#ffd7dd', PINK], null);
    txt(c, `${RIVAL.callsign} ${gap >= 0 ? gap.toFixed(2) + ' nm ahead' : (-gap).toFixed(2) + ' nm behind'}`,
      rx, ry + 128 * sc + 14, 15, PINK, 'center', 800);
  }
  if (view === 'chase') {
    // ground shadow
    c.fillStyle = 'rgba(40,18,20,0.35)';
    c.beginPath(); c.ellipse(W / 2 + 26, 716, 215, 17, 0, 0, 7); c.fill();
    // speed lines
    if (st.speed > 68) {
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const x = (i * 211 + t * 900) % W, y = 120 + (i * 67) % 480;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - 46, y + 7); c.stroke();
      }
    }
    glider(c, W / 2, 588 + Math.sin(t * 1.7) * 4, 1.0, st.bank, st.pitch, ['#fdf6e9', '#e2703a'], 'TL-07');
  } else {
    cockpit(c, st, t);
  }
}

function cockpit(c, st, t) {
  // canopy frame + nose + glareshield
  c.fillStyle = '#141a30';
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, 628); c.quadraticCurveTo(W / 2, 548, W, 628);
  c.lineTo(W, H); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,184,77,0.5)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, 628); c.quadraticCurveTo(W / 2, 548, W, 628); c.stroke();
  // nose ahead of the glareshield
  c.fillStyle = '#fdf6e9';
  c.beginPath(); c.moveTo(W / 2 - 44, 636); c.quadraticCurveTo(W / 2, 540, W / 2 + 44, 636);
  c.lineTo(W / 2 + 20, 676); c.lineTo(W / 2 - 20, 676); c.closePath(); c.fill();
  c.fillStyle = '#e2703a'; c.fillRect(W / 2 - 44, 628, 88, 8);
  txt(c, 'TL-07', W / 2, 612, 15, '#26304d', 'center', 900);
  // wing roots sweeping out of frame
  c.fillStyle = '#d9c9a8';
  c.beginPath(); c.moveTo(0, 726); c.lineTo(452, 652); c.lineTo(466, 676); c.lineTo(0, 782); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(W, 726); c.lineTo(828, 652); c.lineTo(814, 676); c.lineTo(W, 782); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(30,20,40,0.45)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, 752); c.lineTo(458, 664); c.moveTo(W, 752); c.lineTo(822, 664); c.stroke();
  // yaw string on canopy
  c.strokeStyle = '#ff4040'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(W / 2, 250);
  c.quadraticCurveTo(W / 2 + st.bank * 46, 292, W / 2 + st.bank * 74, 330); c.stroke();
  txt(c, 'yaw string', W / 2 + 86, 322, 13, 'rgba(255,255,255,0.75)', 'left', 600);
  // attitude ladder
  c.save(); c.translate(W / 2, 400); c.rotate(-st.bank * 0.5);
  c.strokeStyle = 'rgba(110,231,224,0.85)'; c.lineWidth = 2.4;
  for (const d of [-20, -10, 10, 20]) {
    const y = d * 3.4 - st.pitch * 60, w = d % 20 === 0 ? 130 : 84;
    c.beginPath(); c.moveTo(-w, y); c.lineTo(-26, y); c.moveTo(26, y); c.lineTo(w, y); c.stroke();
    txt(c, String(Math.abs(d)), -w - 26, y + 5, 14, CYAN, 'center', 700);
    txt(c, String(Math.abs(d)), w + 26, y + 5, 14, CYAN, 'center', 700);
  }
  c.restore();
  // fixed aircraft symbol
  c.strokeStyle = AMBER; c.lineWidth = 4;
  c.beginPath(); c.moveTo(W / 2 - 78, 400); c.lineTo(W / 2 - 22, 400); c.lineTo(W / 2 - 22, 416);
  c.moveTo(W / 2 + 78, 400); c.lineTo(W / 2 + 22, 400); c.lineTo(W / 2 + 22, 416); c.stroke();
  c.fillStyle = AMBER; c.beginPath(); c.arc(W / 2, 400, 4.5, 0, 7); c.fill();
}

function gauge(c, x, y, r, label, value, unit, frac, color) {
  c.fillStyle = 'rgba(10,14,30,0.92)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = LINE; c.lineWidth = 1.6; c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    c.strokeStyle = i % 5 === 0 ? INK : 'rgba(244,234,216,0.45)'; c.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    c.lineTo(x + Math.cos(a) * (r - 14), y + Math.sin(a) * (r - 14)); c.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  c.strokeStyle = color; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (r - 17), y + Math.sin(a) * (r - 17)); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
  txt(c, value, x, y + r * 0.52, 17, INK, 'center', 800);
  txt(c, label, x, y - r * 0.42, 11, AMBER, 'center', 800);
  if (unit) txt(c, unit, x, y + r * 0.52 + 15, 10, 'rgba(244,234,216,0.7)', 'center', 600);
}

function headingTape(c, st) {
  const x = W / 2 - 240, y = 14, w = 480, h = 44;
  panel(c, x, y, w, h);
  const pxPerDeg = 4;
  c.save(); rr(c, x + 4, y + 4, w - 8, h - 8, 8); c.clip();
  for (let v = Math.ceil((st.heading - 70) / 5) * 5; v <= st.heading + 70; v += 5) {
    const d = v - st.heading;
    const hdg = ((v % 360) + 360) % 360;
    const px = W / 2 + d * pxPerDeg;
    if (hdg % 30 === 0) {
      const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(hdg / 10).padStart(2, '0');
      txt(c, label, px, y + 30, 16, label.length === 1 ? AMBER : INK, 'center', 800);
    } else {
      c.fillStyle = 'rgba(244,234,216,0.6)'; c.fillRect(px - 1, y + 26, 2, 9);
    }
  }
  c.restore();
  c.fillStyle = AMBER;
  c.beginPath(); c.moveTo(W / 2 - 9, y + h); c.lineTo(W / 2 + 9, y + h); c.lineTo(W / 2, y + h - 11); c.closePath(); c.fill();
  c.fillStyle = 'rgba(12,16,34,0.95)'; rr(c, W / 2 - 34, y - 2, 68, 26, 6); c.fill();
  c.strokeStyle = AMBER; c.stroke();
  txt(c, `${String(Math.round(st.heading)).padStart(3, '0')}°`, W / 2, y + 17, 17, AMBER, 'center', 900);
}

function rivalBar(c, st) {
  const x = 300, y = 68, w = 680, h = 52;
  panel(c, x, y, w, h);
  const total = st.sortie.dist;
  const you = clamp(1 - st.dist / total, 0, 1), her = clamp(1 - st.rivalDist / total, 0, 1);
  txt(c, 'RACE TO THE CLINIC', x + 14, y + 19, 12, AMBER, 'left', 800);
  txt(c, `${st.sortie.to.toUpperCase()} ▸`, x + w - 14, y + 19, 12, CYAN, 'right', 800);
  bar(c, x + 118, y + 26, w - 132, 8, you, CYAN);
  bar(c, x + 118, y + 38, w - 132, 8, her, PINK);
  txt(c, `YOU ${st.dist.toFixed(2)} nm`, x + 14, y + 34, 13, CYAN, 'left', 800);
  txt(c, `${RIVAL.callsign} ${Math.max(0, st.rivalDist).toFixed(2)}`, x + 14, y + 46, 13, PINK, 'left', 800);
}

function hud(c, st, ui) {
  headingTape(c, st);
  rivalBar(c, st);
  // top-left sortie card
  panel(c, 16, 14, 268, 106, `SORTIE ${st.sortieIdx + 1}/8 · ${st.sortie.name.toUpperCase()}`);
  txt(c, `${st.sortie.from} → ${st.sortie.to}`, 30, 56, 15, INK);
  txt(c, `⏱ ${fmtTime(st.t)} / par ${fmtTime(st.sortie.par)}`, 30, 80, 15, CYAN);
  txt(c, `SCORE ${st.score.toLocaleString()}`, 30, 104, 17, AMBER, 'left', 800);
  // top-right chain
  const tier = multFor(st.chain);
  panel(c, W - 284, 14, 268, 106, 'CHAIN · MULTIPLIER');
  txt(c, `×${tier.mult} ${tier.name}`, W - 150, 64, 26, st.chain >= 6 ? GREEN : AMBER, 'center', 900);
  txt(c, `chain ${st.chain} · best ${st.bestChain} · rings ${st.ringsHit}/${st.sortie.rings}`, W - 150, 92, 14, INK, 'center');
  bar(c, W - 264, 100, 228, 8, (st.chain % 2 + (st.chain >= 10 ? 2 : 0)) / 2, GREEN);

  // left mission checklist
  panel(c, 16, 134, 268, 252, 'MISSION');
  let y = 182;
  st.sortie.stages.forEach((stage, i) => {
    const done = (i === 0 && st.thermalsRidden > 0) || (i === 1 && st.phase !== 'rings') || (i === 2 && st.phase === 'landed');
    const active = !done && ((i === 0 && st.thermalsRidden === 0) || (i === 1 && st.phase === 'rings') || (i === 2 && st.phase === 'approach'));
    txt(c, done ? '☑' : active ? '▸' : '☐', 30, y, 17, done ? GREEN : active ? AMBER : 'rgba(244,234,216,0.5)');
    txt(c, stage, 56, y, 15, done ? 'rgba(244,234,216,0.55)' : INK);
    y += 27;
  });
  txt(c, 'BONUS GOALS', 30, y + 8, 12, AMBER, 'left', 800); y += 32;
  for (const b of st.sortie.bonus) { txt(c, '★', 30, y, 14, AMBER); txt(c, b, 54, y, 14, INK); y += 24; }
  // ring pips
  txt(c, 'RINGS', 30, y + 10, 12, AMBER, 'left', 800);
  st.rings.forEach((r, i) => {
    const px = 92 + i * 15;
    c.fillStyle = r.done === 'hit' ? GREEN : r.done === 'miss' ? PINK : i === st.ringIdx ? AMBER : 'rgba(255,255,255,0.25)';
    c.beginPath(); c.arc(px, y + 5, 5.5, 0, 7); c.fill();
  });

  // right patient + damage + ledger
  panel(c, W - 284, 134, 268, 252, `PATIENT · ${st.sortie.patient}`);
  const pcol = st.patient > 55 ? GREEN : st.patient > 30 ? AMBER : PINK;
  txt(c, `${Math.round(st.patient)}%`, W - 150, 198, 40, pcol, 'center', 900);
  txt(c, st.sortie.ailment, W - 150, 220, 13.5, INK, 'center');
  bar(c, W - 264, 230, 228, 12, st.patient / 100, pcol);
  txt(c, `fading ${(st.sortie.decay * PATIENT_RATE).toFixed(2)}%/s · ${Math.max(0, Math.round(st.patient / (st.sortie.decay * PATIENT_RATE)))}s of grace`, W - 150, 260, 13, 'rgba(244,234,216,0.8)', 'center');
  txt(c, 'AIRFRAME', W - 264, 286, 12, AMBER, 'left', 800);
  let dy = 306;
  for (const part of ['wing', 'skid', 'canopy', 'radio']) {
    txt(c, part.toUpperCase(), W - 264, dy, 12.5, INK);
    bar(c, W - 196, dy - 10, 118, 9, 1 - st.damage[part] / 100,
      st.damage[part] > 45 ? PINK : st.damage[part] > 20 ? AMBER : GREEN);
    txt(c, `${100 - Math.round(st.damage[part])}%`, W - 66, dy, 12.5, INK);
    dy += 22;
  }

  // speed / altitude tapes flanking the glider
  tape(c, 300, st.speed, 'KT', 20, 100, st.speed < 36 ? PINK : CYAN);
  tape(c, W - 560, st.alt, 'FT', 0, 2000, st.alt < 320 ? PINK : AMBER);

  // decision box
  if (st.decision) decisionBox(c, st);
  // banner
  if (st.banner && ui.time < st.banner.until) {
    c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 14;
    txt(c, st.banner.text, W / 2, 188, 44, AMBER, 'center', 900);
    txt(c, st.banner.sub, W / 2, 216, 17, INK, 'center', 800);
    c.restore();
  }
  if (st.stall) {
    txt(c, '⚠ STALL — NOSE DOWN', W / 2, 262, 26, PINK, 'center', 900);
  }
  // radio strip
  panel(c, 300, 648, 680, 40);
  txt(c, `📻 ${st.radio.who}`, 316, 674, 15, st.radio.who === 'SABLE' ? PINK : CYAN, 'left', 800);
  txt(c, `“${st.radio.text}”`, 416, 674, 15.5, INK);
  // instruments row
  const gy = 742, r = 40;
  gauge(c, 356, gy, r, 'AIRSPEED', String(Math.round(st.speed)), 'kt', (st.speed - 20) / 80, CYAN);
  gauge(c, 452, gy, r, 'ALTITUDE', String(Math.round(st.alt)), 'ft', st.alt / 2000, AMBER);
  gauge(c, 548, gy, r, 'VARIO', (st.vario >= 0 ? '+' : '') + st.vario.toFixed(1), 'm/s', (st.vario + 4) / 9, st.vario >= 0 ? GREEN : PINK);
  gauge(c, 644, gy, r, 'HEADING', String(Math.round(st.heading)).padStart(3, '0') + '°', '', st.heading / 360, INK);
  gauge(c, 740, gy, r, 'THERMAL', st.inThermal ? '+' + st.thermal.toFixed(1) : '—', 'm/s lift', st.thermal / 5, AMBER);
  gauge(c, 836, gy, r, 'TO CLINIC', st.dist.toFixed(2), 'nm', 1 - st.dist / st.sortie.dist, CYAN);
  txt(c, 'W/S pitch · A/D bank · 1/2 decide · C cockpit · P pause · M mute', W / 2, 795, 13, 'rgba(244,234,216,0.75)', 'center');
}

function tape(c, x, value, unit, lo, hi, color) {
  const y = 300, h = 300, w = 56;
  panel(c, x, y, w, h);
  const frac = clamp((value - lo) / (hi - lo), 0, 1);
  const cy = y + h / 2;
  c.save(); rr(c, x + 3, y + 3, w - 6, h - 6, 8); c.clip();
  const step = unit === 'FT' ? 100 : 10, px = unit === 'FT' ? 0.55 : 5.5;
  for (let v = Math.floor(lo / step) * step; v <= hi; v += step) {
    const yy = cy - (v - value) * px;
    if (yy < y + 8 || yy > y + h - 8) continue;
    c.fillStyle = 'rgba(244,234,216,0.75)'; c.fillRect(x + w - 16, yy, 12, 2);
    if (v % (step * 2) === 0) txt(c, String(v), x + 22, yy + 5, 13, INK, 'center', 700);
  }
  c.restore();
  c.fillStyle = 'rgba(12,16,34,0.96)'; rr(c, x - 8, cy - 24, w + 16, 48, 8); c.fill();
  c.strokeStyle = color; c.lineWidth = 2; c.stroke();
  txt(c, String(Math.round(value)), x + w / 2, cy + 4, 27, color, 'center', 900);
  txt(c, unit, x + w / 2, cy + 20, 11, INK, 'center', 800);
  bar(c, x + 8, y + h - 16, w - 16, 6, frac, color);
}

function decisionBox(c, st) {
  const d = st.decision;
  const x = W - 492, y = 400, w = 476, h = 196;
  c.fillStyle = 'rgba(24,14,30,0.94)'; rr(c, x, y, w, h, 14); c.fill();
  c.strokeStyle = PINK; c.lineWidth = 2.4; c.stroke();
  txt(c, `⚖ ${d.title}`, x + 20, y + 34, 23, PINK, 'left', 900);
  const left = Math.max(0, d.deadline - st.t);
  txt(c, `${left.toFixed(0)}s`, x + w - 20, y + 34, 23, left < 3 ? PINK : AMBER, 'right', 900);
  wrap(c, d.body, x + 20, y + 62, w - 40, 21, 15.5);
  d.options.forEach((opt, i) => {
    const oy = y + 96 + i * 48;
    c.fillStyle = i === 0 ? 'rgba(110,231,224,0.16)' : 'rgba(255,184,77,0.16)';
    rr(c, x + 16, oy, w - 32, 42, 9); c.fill();
    c.strokeStyle = i === 0 ? CYAN : AMBER; c.lineWidth = 1.6; c.stroke();
    txt(c, `[${i + 1}] ${opt.label}`, x + 30, oy + 27, 18, INK, 'left', 800);
    txt(c, opt.effect, x + w - 30, oy + 27, 13.5, i === 0 ? CYAN : AMBER, 'right', 700);
  });
  bar(c, x + 16, y + h - 12, w - 32, 5, left / 9, PINK);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- screens
function titleScreen(c, ui) {
  const st = ui.preview;
  scene(c, st, ui.time, 'chase');
  c.fillStyle = 'rgba(10,12,28,0.66)'; c.fillRect(0, 0, W, H);
  txt(c, 'THERMAL LEDGER', W / 2, 104, 76, AMBER, 'center', 900);
  txt(c, 'An engineless glider. A rival named Sable. A patient fading by the minute.', W / 2, 140, 21, INK, 'center', 700);
  txt(c, 'Altitude is the only money you have — thermals pay it in, every dive spends it.', W / 2, 168, 18, CYAN, 'center', 700);

  // campaign map
  panel(c, 56, 196, 760, 430, 'CAMPAIGN · 8 SORTIES · 24 STAGES · 12 REFITS · 30 FEATS');
  const pts = SORTIES.map((s, i) => ({ x: 130 + i * 92, y: 470 - Math.sin(i * 1.15) * 105 - i * 8, s }));
  c.strokeStyle = 'rgba(255,184,77,0.65)'; c.lineWidth = 3; c.setLineDash([8, 7]);
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); c.setLineDash([]);
  pts.forEach((p, i) => {
    const res = ui.progress.results[i];
    const unlocked = i === 0 || ui.progress.results[i - 1];
    const selected = ui.selected === i;
    c.fillStyle = res ? GREEN : unlocked ? AMBER : 'rgba(255,255,255,0.25)';
    c.shadowColor = selected ? AMBER : 'transparent'; c.shadowBlur = selected ? 22 : 0;
    c.beginPath(); c.arc(p.x, p.y, selected ? 24 : 19, 0, 7); c.fill(); c.shadowBlur = 0;
    txt(c, res ? res.grade : unlocked ? String(i + 1) : '🔒', p.x, p.y + 7, 18, '#26304d', 'center', 900);
    const below = i % 2 === 0;
    txt(c, p.s.name, p.x, below ? p.y + 44 : p.y - 34, 13, selected ? AMBER : INK, 'center', 800);
    txt(c, `${p.s.rings} rings · ${p.s.dist} nm`, p.x, below ? p.y + 62 : p.y - 52, 11.5, 'rgba(244,234,216,0.75)', 'center');
    if (res) txt(c, res.beatRival ? 'beat Sable ★' : 'Sable won', p.x, p.y - 32, 12, res.beatRival ? GREEN : PINK, 'center', 800);
  });
  const sel = SORTIES[ui.selected];
  txt(c, `▸ ${sel.name}: ${sel.from} → ${sel.to} · patient ${sel.patient} (${sel.ailment}) · Sable at ${sel.rivalKt} kt`,
    436, 592, 16, INK, 'center', 700);

  // how to play + ledger wall
  panel(c, 840, 196, 384, 430, 'HOW TO FLY');
  const lines = [
    ['W / S', 'pitch — dive spends altitude, climb spends speed'],
    ['A / D', 'bank — turn toward the ring, the thermal, the strip'],
    ['Rings', 'thread them centred for chain ×2…×8 ON RAILS'],
    ['Thermals', 'gold columns pay altitude back in'],
    ['1 / 2', 'decisions — every option priced in ft, %, nm'],
    ['C', 'cockpit view · P pause · M mute'],
    ['Land', 'slow, centred, gentle: sink / centreline / speed graded'],
  ];
  let y = 252;
  for (const [k, v] of lines) {
    txt(c, k, 862, y, 15.5, AMBER, 'left', 800);
    y = wrap(c, v, 952, y, 252, 19, 14.5) + 7;
  }
  const tot = ui.totals;
  txt(c, `LEDGER: ${tot.sorties}/8 sorties · ${tot.rings} rings · beat Sable ${tot.winsVsRival}×`,
    1032, 578, 14.5, CYAN, 'center', 800);
  txt(c, `${tot.feats}/30 feats · ${tot.score.toLocaleString()} pts`, 1032, 600, 14.5, CYAN, 'center', 800);

  c.fillStyle = AMBER; rr(c, W / 2 - 210, 648, 420, 58, 14); c.fill();
  txt(c, `▶  FLY SORTIE ${ui.selected + 1}  (Enter)`, W / 2, 686, 24, '#26304d', 'center', 900);
  txt(c, '←/→ choose sortie · click a node · progress saved in this browser', W / 2, 736, 14, 'rgba(244,234,216,0.8)', 'center');
}

function turnaroundScreen(c, ui) {
  scene(c, ui.preview, ui.time, 'chase');
  c.fillStyle = 'rgba(10,12,28,0.62)'; c.fillRect(0, 0, W, H);
  txt(c, 'TURNAROUND BENCH', W / 2, 84, 52, AMBER, 'center', 900);
  const next = SORTIES[ui.nextSortie];
  txt(c, `Next: ${next.name} — ${next.from} → ${next.to} · patient ${next.patient} (${next.ailment})`,
    W / 2, 122, 19, INK, 'center', 700);
  txt(c, 'Pick ONE refit. The bench clock is real: every minute costs patient % and gives Sable a head start.',
    W / 2, 150, 16, CYAN, 'center', 700);
  ui.refitChoices.forEach((r, i) => {
    const x = 76 + i * 392, y = 196, w = 360, h = 300;
    const sel = ui.refitSel === i;
    c.fillStyle = sel ? 'rgba(46,34,18,0.96)' : PANEL; rr(c, x, y, w, h, 16); c.fill();
    c.strokeStyle = sel ? AMBER : LINE; c.lineWidth = sel ? 3.4 : 1.6; c.stroke();
    txt(c, r.icon, x + w / 2, y + 84, 58, AMBER, 'center', 900);
    txt(c, r.name.toUpperCase(), x + w / 2, y + 140, 24, INK, 'center', 900);
    wrap(c, r.desc, x + 34, y + 176, w - 68, 23, 16.5);
    txt(c, `⏱ ${r.cost} min on the bench`, x + w / 2, y + 248, 17, PINK, 'center', 800);
    txt(c, `= patient −${r.cost * 2}% · Sable +${(r.cost * 0.06).toFixed(2)} nm`, x + w / 2, y + 274, 14.5, 'rgba(244,234,216,0.85)', 'center');
    txt(c, `[${i + 1}]`, x + w / 2, y + h + 34, 20, sel ? AMBER : INK, 'center', 900);
  });
  // sortie board
  panel(c, 76, 552, 1128, 150, 'SORTIE BOARD');
  SORTIES.forEach((s, i) => {
    const res = ui.progress.results[i];
    const x = 104 + i * 134;
    txt(c, `${i + 1}. ${s.name}`, x, 606, 12.5, i === ui.nextSortie ? AMBER : INK, 'left', 800);
    txt(c, res ? `grade ${res.grade} · ${res.score} pts` : i === ui.nextSortie ? '▸ NEXT' : '—', x, 630, 13, res ? GREEN : 'rgba(244,234,216,0.6)');
    txt(c, res ? (res.beatRival ? 'beat Sable ★' : 'Sable won') : '', x, 652, 12.5, res?.beatRival ? GREEN : PINK);
  });
  txt(c, 'Owned refits: ' + (ui.progress.refits.length ? ui.progress.refits.join(', ') : 'none yet') +
    '   ·   ←/→ + Enter, or press 1–3', W / 2, 744, 15, CYAN, 'center', 700);
}

function settlementScreen(c, ui) {
  const st = ui.st, res = st.result, td = st.touchdown;
  scene(c, st, ui.time, 'chase');
  c.fillStyle = 'rgba(10,12,28,0.58)'; c.fillRect(0, 0, W, H);
  txt(c, res.won ? 'EVERYONE HOME' : 'THE LEDGER CLOSES', W / 2, 78, 54, res.won ? GREEN : PINK, 'center', 900);
  txt(c, res.reason, W / 2, 112, 18, INK, 'center', 700);

  panel(c, 56, 136, 560, 470, `LOGBOOK · SORTIE ${st.sortieIdx + 1} ${st.sortie.name.toUpperCase()}`);
  if (td) {
    txt(c, td.grade, 150, 286, 130, td.grade === 'S' ? AMBER : GREEN, 'center', 900);
    txt(c, 'TOUCHDOWN', 150, 322, 15, AMBER, 'center', 800);
    const rows = [
      ['Sink rate', `${td.sink} m/s`, td.sinkScore],
      ['Centreline', `${td.centre} off`, td.centreScore],
      ['Touchdown speed', `${td.speed} kt`, td.speedScore],
    ];
    let y = 196;
    for (const [k, v, sc] of rows) {
      txt(c, k, 250, y, 16, INK); txt(c, v, 470, y, 16, CYAN, 'right', 800);
      bar(c, 250, y + 9, 220, 9, sc / 100, sc > 75 ? GREEN : sc > 50 ? AMBER : PINK);
      txt(c, String(sc), 492, y + 18, 15, INK, 'left', 800);
      y += 52;
    }
  } else {
    txt(c, '✕', 150, 286, 110, PINK, 'center', 900);
    wrap(c, res.reason, 250, 210, 330, 24, 17);
  }
  const stats = [
    ['Rings', `${st.ringsHit}/${st.sortie.rings}`], ['Best chain', `×${st.bestChain}`],
    ['Patient', `${Math.round(st.patient)}%`], ['Time', `${fmtTime(st.t)} / par ${fmtTime(st.sortie.par)}`],
    ['Thermals ridden', String(st.thermalsRidden)], ['Decisions', `${st.decisionsTaken}/${st.decisionsSeen}`],
    ['Vs Sable', res.beatRival ? 'WON ★' : 'lost'], ['Score', st.score.toLocaleString()],
  ];
  let y = 392;
  stats.forEach(([k, v], i) => {
    const x = i % 2 ? 356 : 84;
    if (i % 2 === 0 && i) y += 40;
    txt(c, k, x, y, 14.5, 'rgba(244,234,216,0.75)');
    txt(c, v, x + 148, y, 16, INK, 'left', 800);
  });
  wrap(c, 'BONUS: ' + st.sortie.bonus.map((b, i) => `${res.bonus?.[i] ? '★' : '☆'} ${b}`).join('   '),
    84, 566, 500, 20, 13.5, AMBER);

  // flight recorder
  panel(c, 648, 136, 576, 300, 'FLIGHT RECORDER · ALTITUDE (amber) / SPEED (cyan)');
  const gx = 684, gy = 196, gw = 504, gh = 190;
  c.strokeStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(gx, gy + gh * i / 4); c.lineTo(gx + gw, gy + gh * i / 4); c.stroke(); }
  const rec = st.recorder.length > 1 ? st.recorder : [{ t: 0, alt: 1180, speed: 54 }, { t: 1, alt: st.alt, speed: st.speed }];
  const maxT = Math.max(1, rec[rec.length - 1].t);
  const plot = (key, max, color) => {
    c.strokeStyle = color; c.lineWidth = 3; c.beginPath();
    rec.forEach((p, i) => {
      const x = gx + (p.t / maxT) * gw, yy = gy + gh - clamp(p[key] / max, 0, 1) * gh;
      i ? c.lineTo(x, yy) : c.moveTo(x, yy);
    });
    c.stroke();
  };
  plot('alt', 2000, AMBER); plot('speed', 100, CYAN);
  txt(c, 'launch', gx, gy + gh + 24, 13, INK);
  txt(c, res.won ? 'touchdown' : 'end', gx + gw, gy + gh + 24, 13, INK, 'right');
  txt(c, `peak ${Math.max(...rec.map(p => p.alt))} ft · fastest ${Math.max(...rec.map(p => p.speed))} kt`,
    gx + gw / 2, gy + gh + 24, 13.5, CYAN, 'center', 700);

  panel(c, 648, 452, 576, 168, 'FEATS');
  const earned = ui.newFeats || [];
  txt(c, earned.length ? 'New: ' + earned.join(' · ') : 'No new feats this sortie — the sky keeps some.',
    672, 500, 15.5, earned.length ? GREEN : INK);
  wrap(c, FEATS.map(f => (ui.progress.feats.includes(f) ? '★ ' : '☆ ') + f).join('   '),
    672, 528, 528, 17, 11.5, 'rgba(244,234,216,0.8)');

  c.fillStyle = AMBER; rr(c, W / 2 - 260, 640, 520, 56, 14); c.fill();
  txt(c, ui.nextLabel, W / 2, 677, 22, '#26304d', 'center', 900);
  txt(c, 'Enter to continue · Esc for campaign map', W / 2, 732, 14, 'rgba(244,234,216,0.8)', 'center');
}

export function draw(c, ui) {
  c.clearRect(0, 0, W, H);
  if (ui.screen === 'title') titleScreen(c, ui);
  else if (ui.screen === 'turnaround') turnaroundScreen(c, ui);
  else if (ui.screen === 'settlement') settlementScreen(c, ui);
  else {
    scene(c, ui.st, ui.time, ui.view);
    hud(c, ui.st, ui);
    if (ui.paused) {
      c.fillStyle = 'rgba(10,12,28,0.55)'; c.fillRect(0, 0, W, H);
      txt(c, 'PAUSED', W / 2, 380, 64, AMBER, 'center', 900);
      txt(c, 'P to resume · Esc to abandon sortie', W / 2, 428, 19, INK, 'center');
    }
  }
}
