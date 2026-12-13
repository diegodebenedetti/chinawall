/* Muralla del Dragón — arte vectorial dibujado en canvas.
   Todos los personajes se dibujan con los pies en (0,0) mirando a la derecha. */
'use strict';
let ctx = null;
const OUT = '#120d0a';
const TAU = Math.PI * 2;
let TINT = 0, TINTC = [255, 255, 255];
const _cc = new Map();
// «Shader» de pigmento: todo color pasa por aquí y sale como pigmento mineral sobre papel de arroz.
const _pg = new Map();
function PIG(hex) {
  let v = _pg.get(hex); if (v) return v;
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  const l = 0.3 * r + 0.59 * g + 0.11 * b, sat = 0.74;
  r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
  r = (r * 0.86 + 236 * 0.14) * 0.97; g = (g * 0.86 + 222 * 0.14) * 0.96; b = (b * 0.86 + 190 * 0.14) * 0.93;
  v = [r | 0, g | 0, b | 0]; _pg.set(hex, v); return v;
}
function K(hex) {
  const q = TINT ? Math.round(TINT * 4) : 0, key = q ? hex + q + TINTC[0] + TINTC[2] : hex;
  let v = _cc.get(key); if (v) return v;
  const p = PIG(hex), a = q / 4;
  v = `rgb(${p[0] + (TINTC[0] - p[0]) * a | 0},${p[1] + (TINTC[1] - p[1]) * a | 0},${p[2] + (TINTC[2] - p[2]) * a | 0})`;
  _cc.set(key, v); return v;
}
function setTint(a, c) { TINT = a; TINTC = c || [255, 255, 255]; }

function E(x, y, rx, ry, c, o = 2.5, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = K(c); ctx.fill();
  if (o) { ctx.lineWidth = o; ctx.strokeStyle = K(OUT); ctx.stroke(); }
}
function rpath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function R(x, y, w, h, r, c, o = 2.5) {
  rpath(x, y, w, h, r); ctx.fillStyle = K(c); ctx.fill();
  if (o) { ctx.lineWidth = o; ctx.strokeStyle = K(OUT); ctx.stroke(); }
}
function P(p, c, o = 2.5) {
  ctx.beginPath(); ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  ctx.closePath(); ctx.lineJoin = 'round';
  ctx.fillStyle = K(c); ctx.fill();
  if (o) { ctx.lineWidth = o; ctx.strokeStyle = K(OUT); ctx.stroke(); }
}
function L(p, c, w = 2) {
  ctx.beginPath(); ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = K(c); ctx.lineWidth = w; ctx.stroke();
}
function LB(x1, y1, x2, y2, w, c) {
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = K(OUT); ctx.lineWidth = w + 4.5; ctx.stroke();
  ctx.strokeStyle = K(c); ctx.lineWidth = w; ctx.stroke();
}
function Q(x1, y1, cx, cy, x2, y2, w, c, outline = true) {
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2);
  if (outline) { ctx.strokeStyle = K(OUT); ctx.lineWidth = w + 4.5; ctx.stroke(); }
  ctx.strokeStyle = K(c); ctx.lineWidth = w; ctx.stroke();
}
function shadow(x, y, r) {
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  ctx.fillStyle = 'rgba(20,30,10,.28)'; ctx.fill();
}
let BLINK = false, WALK = 0; // WALK: fase de caminata de los héroes (0 = quieto)
// Volumen de aguada: sombra húmeda abajo y reserva de papel arriba.
function SHD(x, y, rx, ry) {
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.clip();
  ctx.globalAlpha *= 0.17; ctx.fillStyle = '#1c1410'; ctx.beginPath(); ctx.ellipse(x + rx * 0.1, y + ry * 0.85, rx * 1.15, ry * 0.62, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha *= 1.6; ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.ellipse(x - rx * 0.3, y - ry * 0.55, rx * 0.5, ry * 0.26, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
function eye(x, y, r = 2.6) {
  if (BLINK) { L([x - r, y, x + r, y + 0.5], OUT, 2); return; }
  E(x, y, r, r * 1.15, '#1a1210', 0);
  E(x + r * 0.35, y - r * 0.4, r * 0.38, r * 0.38, '#ffffff', 0);
}
const OWN = [
  { main: '#cf3b2e', dark: '#8e1f1a', lite: '#ee7a66' },
  { main: '#2fa07a', dark: '#1b6a50', lite: '#6fd2ac' },
];
const SKIN = '#f3cba3', SKIN2 = '#e2b189';

/* ───────────── Defensores ───────────── */
function dTea(t, o, sh) {
  const b = Math.sin(t * 2.4) * 1.2, puff = 1 + sh * 0.14;
  shadow(0, 0, 28);
  // mesa lacada
  R(-27, -16, 54, 9, 3, OWN[o].main);
  R(-22, -8, 7, 8, 2, OWN[o].dark); R(15, -8, 7, 8, 2, OWN[o].dark);
  L([-22, -12, 22, -12], '#f1c65a', 1.5);
  ctx.save(); ctx.translate(0, -16 + b * 0.4); ctx.scale(puff, 2 - puff);
  // pico y asa
  Q(17, -18, 32, -20, 31, -34, 6, '#f7f3ea');
  ctx.beginPath(); ctx.ellipse(-20, -19, 9, 10, 0, 0, TAU);
  ctx.strokeStyle = K(OUT); ctx.lineWidth = 8.5; ctx.stroke();
  ctx.strokeStyle = K('#f7f3ea'); ctx.lineWidth = 4; ctx.stroke();
  // cuerpo de porcelana
  E(0, -19, 21, 18, '#f7f3ea'); SHD(0, -19, 21, 18);
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, -19, 20, 17, 0, 0, TAU); ctx.clip();
  E(-6, -4, 26, 8, '#3d6fb8', 0); // franja azul
  for (let i = -2; i <= 2; i++) E(i * 9, -8, 3, 3, '#f7f3ea', 0);
  E(12, -30, 9, 5, '#ffffff', 0);
  ctx.restore();
  // tapa
  E(0, -36, 11, 4, '#3d6fb8', 2); E(0, -41, 3.5, 3.5, '#f1c65a', 2);
  // carita
  eye(-6, -22, 2.4); eye(7, -22, 2.4);
  E(-11, -17, 3, 2, '#f4a6a0', 0); E(12, -17, 3, 2, '#f4a6a0', 0);
  Q(-2, -16, 0.5, -13.5, 3, -16, 1.6, OUT, false);
  ctx.restore();
  // vapor
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.55 + i / 3) % 1, x = 30 + Math.sin(p * 6 + i) * 5, y = -52 - p * 26;
    ctx.globalAlpha = (1 - p) * 0.7; E(x, y, 3 + p * 5, 3 + p * 5, '#ffffff', 0);
  }
  ctx.globalAlpha = 1;
}

function dArcher(t, o, sh) {
  const b = WALK ? Math.abs(Math.cos(WALK)) * 2.5 : Math.sin(t * 3) * 1.3, rc = sh * 7;
  shadow(0, 0, 22);
  const ws = WALK ? Math.sin(WALK) * 10 : 0, wl = WALK ? Math.max(0, Math.sin(WALK)) * 4 : 0, wr = WALK ? Math.max(0, -Math.sin(WALK)) * 4 : 0;
  LB(-6, -18, -8 - ws, -3 - wl, 7, '#3a3f5c'); LB(6, -18, 8 + ws, -3 - wr, 7, '#454b6e');
  E(-7 - ws, -1.5 - wl, 7, 3.6, '#1d1d28', 2); E(10 + ws, -1.5 - wr, 7, 3.6, '#1d1d28', 2);
  ctx.save(); ctx.translate(-rc * 0.35, b);
  // carcaj
  R(-21, -48, 8, 24, 3, '#7a4a22'); L([-19, -50, -19, -56], '#e9e2cf', 2); L([-15, -50, -14, -57], '#e9e2cf', 2);
  // túnica
  R(-15, -44, 30, 29, 9, OWN[o].main);
  R(-15, -27, 30, 6, 2, OWN[o].dark, 2);
  L([-5, -43, 1, -35, 7, -43], '#f6ead0', 3);
  E(-10, -38, 4, 6, OWN[o].lite, 0);
  // cabeza
  SHD(0, -30, 15, 15); E(1, -56, 14.5, 13.5, SKIN); SHD(1, -56, 14.5, 13.5);
  E(-9, -50, 4, 3, '#f4a6a0', 0);
  eye(4, -55); eye(11.5, -55, 2.3);
  L([0, -61, 7, -60], OUT, 2.2); L([10, -60, 14, -61], OUT, 2.2);
  Q(6, -49, 8, -47.5, 10, -49, 1.6, OUT, false);
  // sombrero cónico de bambú
  P([-25, -61, 1, -84, 27, -61, 1, -65], '#e0bb66');
  L([1, -83, -11, -63], '#b38d3e', 1.4); L([1, -83, 13, -63], '#b38d3e', 1.4); L([1, -83, 1, -65], '#b38d3e', 1.4);
  E(1, -84, 2.5, 2.5, OWN[o].main, 2);
  // ballesta
  const bx = 8 - rc;
  R(bx - 6, -38, 36, 6.5, 2, '#7a4a22');
  ctx.beginPath(); ctx.moveTo(bx + 24, -54); ctx.quadraticCurveTo(bx + 40, -35, bx + 24, -16);
  ctx.lineCap = 'round'; ctx.strokeStyle = K(OUT); ctx.lineWidth = 7.5; ctx.stroke();
  ctx.strokeStyle = K('#b9722f'); ctx.lineWidth = 3.5; ctx.stroke();
  const sx = bx + 10 + sh * 12;
  L([bx + 24, -54, sx, -35, bx + 24, -16], '#f6ead0', 1.4);
  if (sh < 0.35) { L([sx, -35, bx + 38, -35], '#5a3a1c', 2.5); P([bx + 36, -39, bx + 45, -35, bx + 36, -31], '#d8dde3', 1.5); }
  E(bx + 2, -33, 4.5, 4.5, SKIN, 2); E(bx + 15, -34, 4.5, 4.5, SKIN, 2);
  ctx.restore();
}

function dPanda(t, o, sh, hpf) {
  const b = Math.sin(t * 2) * 1.2, chew = Math.sin(t * 9) * 1.2, ws = WALK ? Math.sin(WALK) : 0, pw = Math.sin(Math.min(1, sh) * Math.PI);
  shadow(0, 0, 30);
  // piernas
  E(-15 - ws * 5, -6 - Math.max(0, ws) * 4, 12, 8, '#262228'); E(15 + ws * 5, -6 - Math.max(0, -ws) * 4, 12, 8, '#262228');
  ctx.rotate(ws * 0.07 + pw * 0.22); ctx.translate(pw * 8, 0);
  E(-19, -4, 5, 4, '#6b6470', 0); E(19, -4, 5, 4, '#6b6470', 0);
  ctx.save(); ctx.translate(0, b * 0.5);
  // cuerpo
  E(0, -26, 25, 23, '#f8f5ee'); SHD(0, -26, 25, 23);
  E(0, -20, 15, 14, '#ffffff', 0);
  // faja del dueño
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, -26, 24, 22, 0, 0, TAU); ctx.clip();
  R(-30, -42, 60, 7, 0, OWN[o].main, 2); ctx.restore();
  // orejas
  E(-17, -68, 8, 8, '#262228'); E(17, -68, 8, 8, '#262228');
  // cabeza
  ctx.save(); ctx.translate(0, b * 0.6 + chew * 0.3);
  E(0, -54, 23, 19, '#f8f5ee'); SHD(0, -54, 23, 19);
  E(-9, -55, 7, 8.5, '#262228', 0, -0.35); E(9, -55, 7, 8.5, '#262228', 0, 0.35);
  if (hpf < 0.3) { L([-12, -57, -6, -53], '#ffffff', 2); L([-12, -53, -6, -57], '#ffffff', 2); L([6, -57, 12, -53], '#ffffff', 2); L([6, -53, 12, -57], '#ffffff', 2); }
  else { E(-8, -55, 2.6, 3, '#ffffff', 0); E(8, -55, 2.6, 3, '#ffffff', 0); E(-7.4, -54.6, 1.3, 1.5, '#1a1210', 0); E(8.6, -54.6, 1.3, 1.5, '#1a1210', 0); }
  E(0, -47, 4, 2.8, '#262228', 0);
  Q(-4, -43 + chew * 0.4, 0, -41 + chew, 4, -43 + chew * 0.4, 1.6, OUT, false);
  E(-15, -46, 3.5, 2.2, '#f4a6a0', 0); E(15, -46, 3.5, 2.2, '#f4a6a0', 0);
  if (hpf < 0.6) { R(-14, -74, 16, 6, 2, '#efe3c4', 1.5); L([-11, -73, -9, -69], '#b9a98a', 1.2); L([-6, -73, -4, -69], '#b9a98a', 1.2); }
  ctx.restore();
  // bambú
  ctx.save(); ctx.translate(14, -30); ctx.rotate(0.35 + Math.sin(t * 2) * 0.03);
  R(-3.5, -34, 7, 48, 3, '#7cc05a');
  L([-3.5, -20, 3.5, -20], '#4f8a35', 1.5); L([-3.5, -6, 3.5, -6], '#4f8a35', 1.5);
  P([3, -30, 16, -38, 12, -27], '#5aa843', 2); P([-3, -22, -15, -31, -11, -19], '#5aa843', 2);
  ctx.restore();
  // brazos
  E(-13, -28, 8, 11, '#262228', 2.5, 0.5); E(15, -27, 8, 10, '#262228', 2.5, -0.6);
  if (hpf < 0.3) { L([-8, -22, -2, -14], '#c9bfb0', 1.5); L([-4, -24, 2, -15], '#c9bfb0', 1.5); }
  ctx.restore();
}

function dMonk(t, o, sh) {
  const b = WALK ? Math.abs(Math.cos(WALK)) * 2.5 : Math.sin(t * 2.6) * 1.3, sw = Math.sin(Math.min(1, sh) * Math.PI);
  shadow(0, 0, 23);
  const ws = WALK ? Math.sin(WALK) * 10 : 0, wl = WALK ? Math.max(0, Math.sin(WALK)) * 4 : 0, wr = WALK ? Math.max(0, -Math.sin(WALK)) * 4 : 0;
  LB(-6, -18, -9 - sw * 3 - ws, -3 - wl, 7, '#f0e4c8'); LB(6, -18, 10 + sw * 6 + ws, -3 - wr, 7, '#f0e4c8');
  E(-9 - sw * 3 - ws, -1.5 - wl, 7, 3.5, '#3a2a20', 2); E(12 + sw * 6 + ws, -1.5 - wr, 7, 3.5, '#3a2a20', 2);
  ctx.save(); ctx.translate(sw * 6, b); ctx.rotate(sw * 0.12);
  // túnica naranja
  R(-15, -45, 30, 31, 9, '#ee8a2c');
  P([-15, -40, 15, -22, 15, -15, -15, -15], '#c9601a', 0);
  ctx.beginPath(); rpath(-15, -45, 30, 31, 9); ctx.lineWidth = 2.5; ctx.strokeStyle = K(OUT); ctx.stroke();
  // faja del dueño cruzada
  L([-13, -43, 13, -22], OWN[o].main, 6); L([-13, -43, 13, -22], OWN[o].lite, 1.5);
  // cuentas
  for (let i = 0; i < 6; i++) { const a = 0.4 + i * 0.47; E(Math.cos(a) * 9, -42 + Math.sin(a) * 7, 2.2, 2.2, '#6b3a1c', 1); }
  // cabeza
  SHD(0, -30, 15, 15); E(1, -57, 14, 13.5, SKIN); SHD(1, -57, 14, 13.5);
  E(-2, -66, 1.2, 1.2, '#c98f6a', 0); E(2, -67, 1.2, 1.2, '#c98f6a', 0); E(6, -66, 1.2, 1.2, '#c98f6a', 0);
  eye(4, -56); eye(11, -56, 2.3);
  L([0, -62, 7, -60 - sw], OUT, 2.4); L([9.5, -60 - sw, 14, -62], OUT, 2.4);
  if (sw > 0.3) E(8, -49, 3, 3.2, '#7a2a1c', 1.5); else L([5, -50, 10, -50], OUT, 1.8);
  E(-9, -51, 4, 3, '#f4a6a0', 0);
  // bastón
  ctx.save(); ctx.translate(10, -36); ctx.rotate(-1.15 + sw * 1.75);
  R(-40, -2.5, 82, 5, 2, '#8a5a2b'); R(-40, -3.5, 9, 7, 2, '#f1c65a', 2); R(33, -3.5, 9, 7, 2, '#f1c65a', 2);
  ctx.restore();
  E(8, -35, 4.8, 4.8, SKIN, 2); E(17 + sw * 4, -30, 4.8, 4.8, SKIN, 2);
  ctx.restore();
  if (sw > 0.45) {
    ctx.globalAlpha = (sw - 0.45) * 1.6;
    ctx.beginPath(); ctx.arc(22, -34, 52, -0.9, 0.75);
    ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function dJade(t, o, sh) {
  const b = Math.sin(t * 2.2) * 1.5, open = sh;
  shadow(0, 0, 26);
  if (WALK) { ctx.translate(Math.sin(WALK * 1.4) * 3, -Math.abs(Math.sin(WALK * 0.7)) * 3); ctx.rotate(Math.sin(WALK * 1.4) * 0.06); }
  const G1 = '#3fbf8f', G2 = '#2a8c69', G3 = '#b9f0d6';
  // espiras
  E(0, -9, 24, 9, G2); E(0, -11, 20, 5, G3, 0);
  E(0, -20, 18, 8, G1); E(0, -22, 14, 4, G3, 0);
  // cola
  Q(-18, -18, -32, -24, -26, -38, 6, G1);
  P([-30, -38, -25, -50, -21, -38], OWN[o].main, 2);
  // cuello
  ctx.save(); ctx.translate(0, b * 0.4);
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.bezierCurveTo(-18, -36, 12, -44, 2, -58);
  ctx.lineCap = 'round'; ctx.strokeStyle = K(OUT); ctx.lineWidth = 19; ctx.stroke();
  ctx.strokeStyle = K(G1); ctx.lineWidth = 14.5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -24); ctx.bezierCurveTo(-13, -36, 16, -44, 6, -56);
  ctx.strokeStyle = K(G3); ctx.lineWidth = 4; ctx.stroke();
  // melena
  P([-8, -52, -18, -60, -8, -60, -15, -70, -4, -66], OWN[o].main, 2);
  // cabeza
  ctx.save(); ctx.translate(4, -62 + b * 0.4); ctx.rotate(-0.1 - open * 0.15);
  // cuernos
  Q(-3, -9, -8, -22, -2, -26, 3, '#f1c65a'); Q(3, -9, 4, -20, 11, -22, 3, '#f1c65a');
  // mandíbula
  ctx.save(); ctx.rotate(open * 0.5); P([-2, 4, 22, 5, 18, 11, 0, 11], G2); ctx.restore();
  E(0, 0, 13, 11, G1); SHD(0, 0, 13, 11);
  R(4, -7, 23, 12, 5, G1);
  E(25, -4, 3, 3, G2, 2); E(25.5, -4.5, 1, 1, OUT, 0);
  eye(4, -3, 3.2);
  L([-1, -9, 9, -6], OUT, 2.4);
  // bigotes
  const w = Math.sin(t * 3) * 3;
  Q(24, 0, 34, 4 + w, 40, -4 + w, 1.6, '#f1c65a', false); Q(22, 2, 28, 12 + w, 36, 10 + w, 1.6, '#f1c65a', false);
  ctx.restore(); ctx.restore();
  if (open > 0.3) {
    ctx.globalAlpha = (open - 0.3) * 1.2;
    E(40, -60, 8 + open * 4, 6 + open * 3, '#d6f4ff', 0); E(50, -62, 5, 4, '#ffffff', 0);
    ctx.globalAlpha = 1;
  }
}

function dRocket(t, o, sh) {
  const rc = sh * 6;
  shadow(0, 0, 28);
  ctx.save(); ctx.translate(-rc, 0);
  // patas / bastidor
  L([-20, -12, 20, -12], '#6b4423', 6); L([-20, -12, 20, -12], '#8a5a2b', 3);
  // caja lanzadora inclinada
  ctx.save(); ctx.translate(0, -30); ctx.rotate(-0.32 - sh * 0.06);
  R(-24, -17, 48, 34, 5, OWN[o].main);
  R(-24, -17, 48, 7, 3, OWN[o].dark, 2); R(-24, 10, 48, 7, 3, OWN[o].dark, 2);
  E(-6, 0, 8, 8, '#f1c65a', 2); E(-6, 0, 3, 3, OWN[o].dark, 0);
  // bocas con cohetes
  for (let i = 0; i < 3; i++) {
    const y = -9 + i * 9;
    R(18, y - 3.5, 12, 7, 2, '#3a2a20', 2);
    if (sh < 0.5 || i !== 1) P([26, y - 3, 37, y, 26, y + 3], '#f6ead0', 1.5);
  }
  // cara de dragón frontal
  P([-24, -17, -34, -26, -22, -24], '#f1c65a', 2);
  ctx.restore();
  // ruedas
  for (const x of [-16, 16]) {
    E(x, -9, 10, 10, '#8a5a2b'); E(x, -9, 3, 3, '#f1c65a', 1.5);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + rc * 0.2; L([x - Math.cos(a) * 9, -9 - Math.sin(a) * 9, x + Math.cos(a) * 9, -9 + Math.sin(a) * 9], '#5a3a1c', 1.4); }
  }
  ctx.restore();
  if (sh > 0.5) { ctx.globalAlpha = (sh - 0.5) * 2; E(-30, -24, 9, 7, '#ffe9a8', 0); E(-38, -20, 6, 5, '#d9d2c4', 0); ctx.globalAlpha = 1; }
}

function dBomb(t, o, fuse) { // fuse 0..1 (1 = a punto de explotar)
  const s = 1 + fuse * 0.28 + Math.sin(t * 30) * 0.03 * fuse;
  shadow(0, 0, 24 * s);
  ctx.save(); ctx.scale(s, s); ctx.translate(Math.sin(t * 50) * fuse * 1.5, 0);
  const red = fuse > 0.5 && Math.sin(t * 40) > 0 ? '#ff6a4a' : '#d5322a';
  for (const [x, h] of [[-18, 40], [-6, 46], [6, 46], [18, 40]]) {
    R(x - 6.5, -h - 4, 13, h, 4, red);
    R(x - 6.5, -h - 4, 13, 5, 2, '#f1c65a', 2);
    L([x, -h - 4, x + 1, -h - 11], '#6b4423', 2);
  }
  R(-27, -30, 54, 8, 3, '#f1c65a'); R(-27, -16, 54, 5, 2, OWN[o].dark, 2);
  // carita enojada
  eye(-7, -38, 2.8); eye(7, -38, 2.8);
  L([-12, -45, -3, -42], OUT, 2.6); L([12, -45, 3, -42], OUT, 2.6);
  // mecha
  Q(0, -50, 8, -62, 16, -58, 2.2, '#6b4423', false);
  const sp = 4 + Math.sin(t * 40) * 2;
  E(16, -58, sp, sp, '#ffd34d', 0); E(16, -58, sp * 0.5, sp * 0.5, '#ffffff', 0);
  ctx.restore();
}

/* ───────────── Invasores (se dibujan mirando a la derecha; el llamador los voltea) ───────────── */
function dAshigaru(ph, atk, flag) {
  const s = Math.sin(ph), b = Math.abs(Math.cos(ph)) * 2;
  shadow(0, 0, 21);
  LB(-4, -20, -4 - s * 9, -3, 7, '#2c3350'); LB(4, -20, 4 + s * 9, -3, 7, '#39426a');
  E(-2 - s * 9, -1.5, 6.5, 3.2, '#c9b38a', 2); E(6 + s * 9, -1.5, 6.5, 3.2, '#c9b38a', 2);
  ctx.save(); ctx.translate(0, -b);
  if (flag) {
    L([-11, -28, -11, -104], '#3a2a1c', 3.5);
    R(-10, -104, 24, 44, 2, '#f6f1e4');
    E(2, -90, 4, 4, '#2c3350', 0); E(-3, -81, 4, 4, '#2c3350', 0); E(7, -81, 4, 4, '#2c3350', 0); L([-6, -68, 10, -68], '#2b1810', 2);
  }
  R(-13, -47, 26, 29, 7, '#3b4a7a');
  R(-11, -45, 22, 15, 4, '#252b42', 2);
  L([-9, -40, 9, -40], '#c9a23f', 1.3); L([-9, -35, 9, -35], '#c9a23f', 1.3);
  R(-14, -25, 9, 9, 2, '#252b42', 2); R(-4.5, -25, 9, 10, 2, '#252b42', 2); R(5, -25, 9, 9, 2, '#252b42', 2);
  SHD(0, -32, 13, 14); E(2, -57, 12.5, 12, '#eac39b'); SHD(2, -57, 12.5, 12);
  eye(6, -57); eye(12, -57, 2.2);
  L([2, -63, 9, -60], OUT, 2.4); L([10.5, -60, 14, -62], OUT, 2.2);
  L([6, -50, 11, -51], OUT, 1.8);
  P([-18, -62, 2, -77, 23, -62, 2, -65], '#22222b');
  L([-10, -64, 14, -64], '#3c3c4a', 1.2);
  E(2, -70, 3, 3, '#e0b040', 1.2);
  L([-6, -61, -3, -50, 2, -47], '#22222b', 1.4);
  const tx = Math.sin(atk * Math.PI) * 15;
  LB(-18 + tx, -30, 44 + tx, -41, 2.2, '#8a5a2b');
  P([43 + tx, -45.5, 58 + tx, -43.5, 44 + tx, -37.5], '#dfe4ea', 1.8);
  E(2 + tx, -34, 4.6, 4.6, '#eac39b', 2); E(16 + tx, -36.5, 4.6, 4.6, '#eac39b', 2);
  ctx.restore();
}

function dNinja(ph, atk, air) {
  const s = Math.sin(ph * 1.3), b = Math.abs(Math.cos(ph * 1.3)) * 2.5;
  if (!air) shadow(0, 0, 19);
  ctx.save(); ctx.rotate(air ? 0.5 : 0.16);
  if (air) { LB(-4, -20, -14, -10, 7, '#1d2238'); LB(4, -20, 14, -14, 7, '#2a3050'); }
  else {
    LB(-4, -20, -4 - s * 12, -4, 7, '#1d2238'); LB(4, -20, 4 + s * 12, -4, 7, '#2a3050');
    E(-3 - s * 12, -2, 6, 3, '#11131f', 2); E(6 + s * 12, -2, 6, 3, '#11131f', 2);
  }
  ctx.translate(0, -b);
  // bufanda
  const w = Math.sin(ph * 2) * 4;
  ctx.beginPath(); ctx.moveTo(-8, -46); ctx.quadraticCurveTo(-24, -52 + w, -38, -44 - w); ctx.lineTo(-36, -38 - w); ctx.quadraticCurveTo(-22, -44 + w, -8, -40); ctx.closePath();
  ctx.fillStyle = K('#c8372d'); ctx.fill(); ctx.strokeStyle = K(OUT); ctx.lineWidth = 2; ctx.stroke();
  // katana a la espalda
  LB(-14, -30, 8, -66, 2.2, '#3a2a1c');
  R(-12, -45, 24, 27, 8, '#2a3050');
  L([-10, -28, 10, -28], '#c8372d', 4);
  L([-6, -44, 2, -32, 8, -44], '#1d2238', 2);
  SHD(0, -32, 12, 13); E(2, -55, 12, 11.5, '#2a3050'); SHD(2, -55, 12, 11.5);
  R(-6, -60, 18, 8, 4, '#eac39b', 2);
  E(3, -56, 2, 2.2, '#1a1210', 0); E(9, -56, 2, 2.2, '#1a1210', 0);
  L([-1, -60, 5, -58.5], OUT, 2.2); L([7.5, -58.5, 12, -60], OUT, 2.2);
  L([-10, -62, 14, -62], '#c8372d', 3);
  const tx = Math.sin(atk * Math.PI) * 12;
  LB(4, -38, 16 + tx, -34, 6, '#2a3050');
  P([18 + tx, -38, 34 + tx, -34, 18 + tx, -30], '#dfe4ea', 1.8);
  E(17 + tx, -34, 4.2, 4.2, '#eac39b', 2);
  ctx.restore();
}

function dSamurai(ph, atk, boss) {
  const s = Math.sin(ph), b = Math.abs(Math.cos(ph)) * 2;
  const A1 = boss ? '#2a2630' : '#b8322a', A2 = boss ? '#17151c' : '#7d1d19', TR = '#e9b949';
  shadow(0, 0, 25);
  LB(-5, -22, -5 - s * 9, -3, 9, A2); LB(5, -22, 5 + s * 9, -3, 9, A1);
  E(-3 - s * 9, -1.5, 7.5, 3.6, '#1d1d28', 2); E(7 + s * 9, -1.5, 7.5, 3.6, '#1d1d28', 2);
  ctx.save(); ctx.translate(0, -b);
  // faldones
  for (let i = 0; i < 3; i++) R(-17 + i * 11.5, -28, 11, 13, 2, i % 2 ? A1 : A2, 2);
  // peto
  R(-16, -52, 32, 27, 6, A1);
  for (let i = 0; i < 3; i++) L([-13, -45 + i * 6.5, 13, -45 + i * 6.5], TR, 1.5);
  // hombreras
  R(-25, -53, 13, 17, 3, A2); R(12, -53, 13, 17, 3, A2);
  L([-23, -46, -14, -46], TR, 1.3); L([14, -46, 23, -46], TR, 1.3);
  // cabeza + máscara
  SHD(0, -38, 16, 14); E(2, -62, 12.5, 12, boss ? '#c8372d' : '#eac39b'); SHD(2, -62, 12.5, 12);
  if (boss) {
    E(6, -63, 3, 3.4, '#ffe14d', 1.5); E(12, -63, 2.6, 3, '#ffe14d', 1.5);
    E(6.5, -63, 1.2, 1.4, OUT, 0); E(12.3, -63, 1.1, 1.3, OUT, 0);
    L([1, -69, 9, -66], OUT, 3); L([10.5, -66, 15, -69], OUT, 3);
    R(3, -57, 11, 5, 2, '#2b1810', 0);
    P([4, -57, 6, -52, 8, -57], '#ffffff', 1); P([10, -57, 12, -52, 14, -57], '#ffffff', 1);
  } else {
    eye(6, -63); eye(12, -63, 2.2);
    L([1, -68, 9, -66], OUT, 2.6); L([10.5, -66, 15, -68], OUT, 2.6);
    R(1, -59, 14, 8, 3, A2, 2); L([4, -55, 12, -55], TR, 1.3);
  }
  // kabuto
  ctx.beginPath(); ctx.arc(2, -65, 14, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = K(A2); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = K(OUT); ctx.stroke();
  P([-12, -65, -20, -58, -12, -56], A2, 2); P([-13, -65, -22, -52, -10, -54], A1, 2);
  if (boss) { P([-6, -76, -16, -96, -1, -80], '#f6ead0', 2); P([8, -77, 20, -96, 13, -76], '#f6ead0', 2); }
  // media luna dorada
  ctx.beginPath(); ctx.arc(4, -84, 12, 0.25, Math.PI - 0.25); ctx.arc(4, -89, 12.5, Math.PI - 0.6, 0.6, true); ctx.closePath();
  ctx.fillStyle = K(TR); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = K(OUT); ctx.stroke();
  E(4, -72, 3, 3, TR, 1.5);
  // katana
  const sw = Math.sin(atk * Math.PI);
  ctx.save(); ctx.translate(14, -40); ctx.rotate(-1.25 + sw * 1.7);
  R(-8, -2.5, 12, 5, 2, '#3a2a1c', 2); R(3, -5, 3, 10, 1, TR, 1.5);
  P([6, -2.6, 46, -3.4, 52, 0.5, 6, 2.6], '#e6ebf0', 1.8);
  ctx.restore();
  E(13, -40, 5, 5, boss ? '#c8372d' : '#eac39b', 2);
  ctx.restore();
  if (sw > 0.5) {
    ctx.globalAlpha = (sw - 0.5) * 1.6;
    ctx.beginPath(); ctx.arc(14, -40, 50, -0.9, 0.5); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function dSumo(ph, atk) {
  const s = Math.sin(ph), b = Math.abs(Math.cos(ph)) * 3, sw = Math.sin(atk * Math.PI);
  shadow(0, 0, 36);
  const SK = '#efc19a', SK2 = '#dba67e';
  LB(-13, -24, -14 - s * 6, -5 - Math.max(0, s) * 5, 15, SK2); LB(13, -24, 14 + s * 6, -5 - Math.max(0, -s) * 5, 15, SK);
  ctx.save(); ctx.translate(0, -b * 0.6);
  // cuerpo
  E(0, -44, 33, 30, SK); SHD(0, -44, 33, 30);
  E(10, -40, 18, 17, '#f7d3b0', 0);
  Q(-6, -50, 4, -44, 16, -50, 1.6, SK2, false);
  E(8, -30, 1.8, 2.4, SK2, 0);
  // mawashi
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, -44, 32, 29, 0, 0, TAU); ctx.clip();
  R(-40, -27, 80, 16, 0, '#5a3b8c', 2); ctx.restore();
  R(-5, -27, 14, 22, 3, '#5a3b8c'); L([-2, -10, -2, -22], '#e9b949', 1.5); L([2, -8, 2, -22], '#e9b949', 1.5); L([6, -10, 6, -22], '#e9b949', 1.5);
  // cabeza
  E(6, -80, 15, 14, SK); SHD(6, -80, 15, 14);
  E(-2, -93, 6, 5, '#1d1d28'); R(-4, -99, 10, 5, 2, '#1d1d28', 2);
  ctx.beginPath(); ctx.arc(5, -83, 15, Math.PI * 1.02, Math.PI * 1.9); ctx.lineWidth = 5; ctx.strokeStyle = K('#1d1d28'); ctx.stroke();
  eye(10, -81); eye(17, -81, 2.2);
  L([5, -87, 13, -85], OUT, 3); L([14.5, -85, 20, -87], OUT, 3);
  Q(9, -73, 13, -75, 17, -73, 2, OUT, false);
  E(1, -75, 4, 3, '#f0a090', 0);
  // brazos (empujón)
  LB(-22, -58, -30, -40, 12, SK2);
  LB(22, -58, 34 + sw * 18, -50 + sw * 4, 12, SK);
  E(38 + sw * 18, -50 + sw * 4, 8, 9, SK, 2.5);
  ctx.restore();
}

function dLion(t, run) {
  // león de danza: última línea de defensa
  const b = Math.sin(t * (run ? 22 : 3)) * (run ? 3 : 1);
  shadow(0, 0, 30);
  ctx.save(); ctx.translate(0, b);
  // cuerpo / capa
  for (let i = 3; i >= 0; i--) {
    const x = -22 - i * 15, y = -20 + Math.sin(t * (run ? 22 : 3) + i) * (run ? 4 : 1);
    E(x, y, 14, 15, i % 2 ? '#e8b63a' : '#d5322a');
    L([x - 9, y + 13, x - 6, y + 20], '#f6ead0', 2.5); L([x + 2, y + 14, x + 4, y + 21], '#f6ead0', 2.5);
  }
  LB(-6, -12, -8 - (run ? Math.sin(t * 22) * 8 : 0), -2, 7, '#e8b63a'); LB(8, -12, 10 + (run ? Math.sin(t * 22) * 8 : 0), -2, 7, '#e8b63a');
  // cabeza
  E(4, -34, 25, 24, '#d5322a'); SHD(4, -34, 25, 24);
  E(4, -26, 18, 13, '#f6ead0', 2);
  E(-14, -54, 7, 8, '#e8b63a'); E(20, -54, 7, 8, '#e8b63a');
  P([0, -58, 4, -72, 9, -58], '#e8b63a', 2);
  E(-4, -42, 8, 8, '#ffffff', 2); E(13, -42, 8, 8, '#ffffff', 2);
  E(-2, -41, 3.5, 4, OUT, 0); E(15, -41, 3.5, 4, OUT, 0);
  L([-13, -52, 0, -50], '#3a2a1c', 4); L([9, -50, 22, -52], '#3a2a1c', 4);
  E(6, -31, 5, 3.5, '#3a2a1c', 0);
  R(-8, -24, 26, run ? 11 : 6, 3, '#7a1d19', 2);
  if (run) { P([-6, -24, -3, -19, 0, -24], '#ffffff', 1); P([10, -24, 13, -19, 16, -24], '#ffffff', 1); }
  for (let i = 0; i < 5; i++) L([-10 + i * 7, -14, -11 + i * 7, -6 + Math.sin(t * 8 + i) * 2], '#f6ead0', 3);
  ctx.restore();
}

function dCoin(t, r = 15) {
  const w = Math.abs(Math.cos(t * 2.2)) * 0.25 + 0.75;
  ctx.save(); ctx.scale(w, 1);
  E(0, 0, r + 5, r + 5, '#fff3b0', 0);
  E(0, 0, r, r, '#f4c430', 2.5);
  E(0, 0, r - 4, r - 4, '#ffdf6b', 0);
  R(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6, 1, '#b07d12', 2);
  E(-r * 0.45, -r * 0.5, r * 0.18, r * 0.12, '#ffffff', 0, -0.6);
  ctx.restore();
}

function drawUnit(k, t, o, sh, extra) {
  switch (k) {
    case 't': dTea(t, o, sh); break;
    case 'a': dArcher(t, o, sh); break;
    case 'p': dPanda(t, o, sh, extra == null ? 1 : extra); break;
    case 'm': dMonk(t, o, sh); break;
    case 'd': dJade(t, o, sh); break;
    case 'r': dRocket(t, o, sh); break;
    case 'b': dBomb(t, o, extra || 0); break;
  }
}
function drawEnemy(k, ph, atk, air) {
  switch (k) {
    case 'a': dAshigaru(ph, atk, false); break;
    case 'f': dAshigaru(ph, atk, true); break;
    case 'n': dNinja(ph, atk, air); break;
    case 's': dSamurai(ph, atk, false); break;
    case 'u': dSumo(ph, atk); break;
    case 'g': ctx.scale(1.45, 1.45); dSamurai(ph, atk, true); break;
  }
}

/* Iconos de las cartas de poder (caja de ~40 px centrada en 0,0) */
function spellIcon(id, t) {
  switch (id) {
    case 'rain': for (let i = -1; i <= 1; i++) { const x = i * 11; L([x + 7, -14, x - 5, 10], '#5a3a1c', 2.5); P([x - 8, 6, x - 4, 15, x, 8], '#dfe4ea', 1.5); L([x + 5, -15, x + 10, -12], '#cf3b2e', 2.5); } break;
    case 'frost': for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + t * 0.4, c = Math.cos(a) * 15, d = Math.sin(a) * 15; L([-c, -d, c, d], '#8fdcff', 4); L([-c, -d, c, d], '#ffffff', 1.5); } E(0, 0, 4, 4, '#ffffff', 1.5); break;
    case 'tea': case 'loot': ctx.save(); ctx.translate(id === 'loot' ? -5 : 0, id === 'loot' ? 3 : 0); dCoin(t, 11); ctx.restore(); if (id === 'loot') { ctx.save(); ctx.translate(8, -5); dCoin(t + 1, 9); ctx.restore(); } break;
    case 'gong': L([-12, -16, 12, -16], '#5a3a1c', 3); L([-8, -16, -6, -8], '#5a3a1c', 2); L([8, -16, 6, -8], '#5a3a1c', 2); E(0, 2, 13, 13, '#e8b63a', 2.5); E(0, 2, 6, 6, '#b07d12', 1.5); break;
    case 'heal': E(0, 0, 15, 15, '#2fa07a', 2.5); R(-3.5, -10, 7, 20, 2, '#ffffff', 0); R(-10, -3.5, 20, 7, 2, '#ffffff', 0); break;
    case 'fire': for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.5; L([Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 16, Math.sin(a) * 16], ['#cf3b2e', '#e8b63a', '#2fa07a', '#3d6fb8'][i % 4], 3.5); } E(0, 0, 4, 4, '#fff3b0', 1.5); break;
    case 'fog': E(-6, 4, 12, 8, '#b9b4aa', 2); E(7, 2, 11, 8, '#d6d1c6', 2); E(0, -6, 10, 7, '#e8e3d8', 2); break;
    case 'rage': P([-12, 12, -4, -14, 0, -2, 6, -16, 13, 12, 0, 6], '#cf3b2e', 2.5); P([-4, 10, 1, -2, 6, 10], '#e8b63a', 0); break;
    case 'reinf': for (const x of [-8, 8]) { E(x, 4, 7, 7, '#eac39b', 2); P([x - 11, 1, x, -10, x + 11, 1, x, -1], '#22222b', 2); } break;
    case 'sake': R(-7, -4, 14, 18, 4, '#f7f3ea', 2.5); R(-3.5, -14, 7, 11, 2, '#f7f3ea', 2.5); R(-7, 2, 14, 6, 0, '#cf3b2e', 0); break;
    case 'dash': for (let i = -1; i <= 1; i++) L([i * 10 - 6, -11, i * 10 + 4, 0, i * 10 - 6, 11], i === 1 ? '#cf3b2e' : '#3a2a1c', 4); break;
    case 'shield': P([-13, -13, 13, -13, 13, 2, 0, 16, -13, 2], '#2fa07a', 2.5); P([-7, -8, 7, -8, 7, 1, 0, 9, -7, 1], '#e8b63a', 0); break;
    case 'sword': P([-2.5, -17, 2.5, -17, 3.5, 5, -3.5, 5], '#dfe4ea', 2); R(-9, 5, 18, 4, 1, '#e8b63a', 1.8); R(-2.5, 9, 5, 9, 1, '#5a3a1c', 1.8); break;
    case 'bow': ctx.beginPath(); ctx.arc(-8, 0, 16, -1.1, 1.1); ctx.strokeStyle = K('#8a5a2b'); ctx.lineWidth = 4; ctx.stroke(); L([-0.8, -14, -0.8, 14], '#f6ead0', 1.5); L([-10, 0, 13, 0], '#3a2a1c', 2.5); break;
    case 'boot': P([-8, -14, 3, -14, 3, 2, 14, 6, 14, 13, -8, 13], '#8a5a2b', 2.5); L([-8, 8, 14, 8], '#e8b63a', 2); break;
    case 'amulet': L([-8, -16, 0, -4, 8, -16], '#5a3a1c', 2); E(0, 4, 10, 10, '#3fbf8f', 2.5); E(0, 4, 3.5, 3.5, '#f3ecd6', 1.5); break;
    case 'burn': L([10, -12, -8, 10], '#5a3a1c', 3); P([-12, 6, -6, 15, -3, 8], '#dfe4ea', 1.5); P([4, -16, 14, -18, 16, -6, 10, -10], '#e8862e', 2); break;
  }
}
