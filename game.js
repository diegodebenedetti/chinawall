/* Muralla del Dragón — simulación, render, entrada y sincronización cooperativa. */
'use strict';
const cv = document.getElementById('cv');
ctx = cv.getContext('2d');
const COLS = 9, ROWS = 5, CW = 88, CH = 84, GW = COLS * CW, GH = ROWS * CH, GY = 104, H = 540;
let W = 960, SC = 1, ROT = false, OX = 0, OY = 0, GX = 118, DPR = 1, SW = 0, SH = 0, T = 0, bg = null;
const FONT = '"Caveat Brush","Lilita One","Trebuchet MS",sans-serif';
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const U = {
  t: { n: 'Tetera', cost: 50, hp: 300, cd: 5, rate: 13, first: 5 },
  a: { n: 'Ballestero', cost: 100, hp: 300, cd: 5, rate: 1.4, dmg: 20 },
  p: { n: 'Panda', cost: 50, hp: 2600, cd: 18 },
  m: { n: 'Monje', cost: 125, hp: 700, cd: 8, rate: 0.9, dmg: 55 },
  d: { n: 'Dragón', cost: 175, hp: 300, cd: 8, rate: 1.5, dmg: 20 },
  r: { n: 'Cohetes', cost: 225, hp: 300, cd: 10, rate: 2.8, dmg: 50 },
  b: { n: 'Petardos', cost: 150, hp: 99999, cd: 25, rate: 1.1 },
};
const ORDER = ['t', 'a', 'p', 'm', 'd', 'r', 'b'];
const EN = {
  a: { hp: 200, sp: 17, dmg: 90, cost: 1 },
  f: { hp: 260, sp: 17, dmg: 90, cost: 1 },
  n: { hp: 150, sp: 36, dmg: 70, cost: 2 },
  s: { hp: 560, sp: 14, dmg: 130, cost: 4 },
  u: { hp: 1400, sp: 9, dmg: 260, cost: 8 },
  g: { hp: 3200, sp: 8, dmg: 400, cost: 20 },
};
const START_CHI = 150, DUEL = 240, ICARDS = ['a', 'n', 's', 'u', 'g'];
const EC = { a: { cost: 50, cd: 1.2 }, n: { cost: 75, cd: 3 }, s: { cost: 150, cd: 5 }, u: { cost: 300, cd: 10 }, g: { cost: 900, cd: 45 } };
const ESC = { a: 0.5, n: 0.5, s: 0.45, u: 0.36, g: 0.3 };
// Lado del jugador local: en duelo uno defiende y el otro ataca.
function side() { return !G.pvp ? 'def' : ((G.role === 'host') === (G.hostSide === 'd') ? 'def' : 'inv'); }

const G = {
  scene: 'menu', role: 'solo', me: 0, code: '', st: 'play', lv: 1, ep: 0, t: 0,
  units: new Array(45).fill(null), en: [], pr: [], fx: [], coins: [], mow: [],
  chi: START_CHI, cds: {}, sel: null, sched: [], total: 1, spawned: 0, wave: 0, waves: 0, waveT: [], bw: 0,
  banner: null, nextId: 1, skyT: 6, lastAct: 0, guestPeer: null, guestSeen: 0, acts: [], actId: 0,
  taken: new Set(), hand: [], drawT: 12, spSel: null, sp: null, spSeen: 0, fogU: 0, rageU: 0, fog: false, toast: null, tap: {}, chiShow: START_CHI, pgShow: 0, endT: 0, paused: false, offline: false, btnDown: null, pvp: false, hostSide: 'd', mode: 'coop', chiAcc: 0, partner: null, pnSeen: 0, myPing: null, pingN: 0, gf: 0, gfSeen: 0, kills: [0, 0], fresh: false, rdy: {}, flash: 0, placed: false, hostSeen: 0, q: 0, shake: 0, linked: false, px: -99, py: -99, down: false, drag: null, pg: 0,
};
const feetY = r => GY + r * CH + CH * 0.84;
const cellX = c => (c % 9) * CW + CW / 2;

/* ───────────── Nivel y oleadas (anfitrión / solo) ───────────── */
function resetLocal() { G.hand = []; G.drawT = 12; G.spSel = null; G.toast = null; G.endT = 0; G.pgShow = 0; G.paused = false; G.rdy = {}; G.chi = START_CHI; G.cds = {}; G.sel = null; G.taken.clear(); G.acts = []; G.fx = []; G.pr = []; G.banner = null; }
function startLevel(lv) {
  G.lv = lv; G.ep++; G.st = 'play'; G.t = 0; G.units.fill(null); G.en = []; G.coins = [];
  G.mow = [0, 1, 2, 3, 4].map(() => ({ s: 0, x: -44 })); G.skyT = 5; G.fogU = 0; G.rageU = 0; G.sp = null; G.bw = 0; G.wave = 0; G.spawned = 0; G.kills = [0, 0];
  resetLocal();
  if (G.pvp) { G.sched = []; G.waveT = []; G.total = 1; G.waves = 0; if (side() === 'inv') G.chi = 100; } else genWaves();
  G.banner = { txt: startText(lv), t0: T };
}
function startText(lv) { return G.pvp ? (side() === 'def' ? 'Duelo — ¡Defendé la muralla 4 minutos!' : 'Duelo — ¡Al asalto de la muralla!') : 'Nivel ' + lv + ' — ¡Defendé la muralla!'; }
function spawnEnemy(k, l) { const ne = mkEnemy(k, l, GW + 64 + Math.random() * 40, G.nextId++); G.en.push(ne); fxSplash(ne.x, l); if (k === 'g') { G.banner = { txt: '¡Llega el Shōgun Oni!', t0: T }; sfx('horn'); G.shake = 8; } }
function genWaves() {
  const lv = G.lv, coop = G.role === 'host' && G.guestPeer ? 1.55 : 1, N = 8 + 2 * Math.min(lv, 4);
  let t = 25; G.sched = []; G.waveT = [];
  for (let w = 1; w <= N; w++) {
    const big = w === N || w === Math.ceil(N / 2);
    let bud = (0.5 + w * 1.6) * (0.85 + 0.3 * (lv - 1)) * coop * (big ? 1.7 : 1);
    const pool = ['a', 'a', 'a'];
    if (w >= 3 || lv > 1) pool.push('n', 'n'); if (w >= 5 || lv > 2) pool.push('s', 's'); if (w >= 8 || lv > 3) pool.push('u');
    const list = []; if (big) list.push('f'); if (w === N) { list.push('g'); if (lv > 2) list.push('g'); }
    while (bud > 0) { let k = pool[Math.random() * pool.length | 0]; if (EN[k].cost > bud + 1) k = 'a'; list.push(k); bud -= EN[k].cost; }
    const span = Math.min(14, 3 + list.length * 0.9);
    G.waveT.push({ t, big, fin: w === N, ann: false });
    for (const k of list) G.sched.push({ t: t + (k === 'f' ? 0 : k === 'g' ? span : Math.random() * span), k, l: Math.random() * 5 | 0 });
    t += 19 + span * 0.6 + (big ? 7 : 0);
  }
  G.sched.sort((a, b) => a.t - b.t); G.total = G.sched.length; G.waves = N;
}
function mkUnit(c, k, o) { return { c, k, o, hp: U[k].hp, t: U[k].first || 0.4, born: T, sh: 0, hit: -9 }; }
function mkEnemy(k, l, x, id, hp) { return { id, k, l, x, tx: x, hp: hp == null ? EN[k].hp : hp, mhp: EN[k].hp, slow: 0, eat: false, hit: -9, ph: Math.random() * 6, jumped: false, jmp: 0, born: T, fl: 0 }; }
function addCoin(x, y, src) { G.coins.push({ id: G.nextId++, x, y, src, born: T, bt: G.t }); }

function hostUpdate(dt) {
  if (G.st !== 'play') return;
  G.t += dt;
  // saltar esperas si el campo está limpio
  if (!G.en.length && G.sched.length && G.t > 24 && G.sched[0].t - G.t > 4) {
    const d = G.sched[0].t - G.t - 3; for (const s of G.sched) s.t -= d; for (const w of G.waveT) w.t -= d;
  }
  for (const w of G.waveT) if (!w.ann && G.t > w.t - 3.5) { w.ann = true; G.wave++; if (w.big) { G.bw++; G.banner = { txt: w.fin ? '¡OLEADA FINAL!' : '¡Se acerca una gran oleada!', t0: T }; sfx('horn'); } }
  while (G.sched.length && G.sched[0].t <= G.t) { const s = G.sched.shift(); const ne = mkEnemy(s.k, s.l, GW + 64 + Math.random() * 40, G.nextId++); G.en.push(ne); G.spawned++; fxSplash(ne.x, ne.l); if (s.k === 'g') { G.banner = { txt: '¡Llega el Shōgun Oni!', t0: T }; sfx('horn'); G.shake = 8; } }
  G.pg = G.pvp ? Math.min(100, Math.round(100 * G.t / DUEL)) : Math.round(100 * G.spawned / G.total);
  // monedas del cielo
  G.skyT -= dt * (G.guestPeer && !G.pvp ? 1.6 : 1);
  if (G.skyT <= 0) { G.skyT = rnd(7, 10); addCoin(rnd(60, GW - 60), rnd(GY + 60, GY + GH - 50), 0); }
  G.coins = G.coins.filter(c => G.t - c.bt < 12);
  // enemigos
  for (const e of G.en) {
    const d = EN[e.k], slow = G.t < e.slow, rage = G.t < G.rageU, f = (slow ? 0.5 : 1) * (rage ? 1.7 : 1);
    e.fl = (slow ? 2 : 0) | (rage ? 8 : 0);
    if (G.t < e.stun) { e.fl |= 2; e.eat = false; continue; }
    if (e.jmp > 0) { e.jmp -= dt / 0.55; e.x -= CW * 1.2 / 0.55 * dt; e.fl |= 4; e.eat = false; continue; }
    const front = e.x - 20, col = Math.floor(front / CW);
    let u = col >= 0 && col < COLS ? G.units[e.l * 9 + col] : null;
    if (u && !(front < col * CW + CW / 2 + 24 && e.x > col * CW + CW / 2 - 24)) u = null;
    if (u && e.k === 'n' && !e.jumped && u.k !== 'p') { e.jumped = true; e.jmp = 1; u = null; continue; }
    if (u) {
      e.eat = true; e.fl |= 1; u.hp -= d.dmg * dt * f;
      if (Math.random() < dt * 3) u.hit = T;
      if (u.hp <= 0) { G.units[u.c] = null; fxPoof(cellX(u.c), feetY(e.l) - 30); sfx('crunch'); }
    } else { e.eat = false; e.x -= d.sp * f * dt; }
    if (e.x < -24) {
      const m = G.mow[e.l];
      if (m.s === 0) { m.s = 1; sfx('lion'); }
      else if (e.x < -74 && m.s === 2) { G.st = 'lose'; sfx('lose'); }
    }
  }
  G.fog = G.t < G.fogU;
  // leones
  for (let l = 0; l < 5; l++) {
    const m = G.mow[l]; if (m.s !== 1) continue;
    m.x += 540 * dt;
    for (const e of G.en) if (e.l === l && Math.abs(e.x - m.x) < 52) e.hp = -1;
    if (m.x > GW + 140) m.s = 2;
  }
  reap();
  if (G.pvp ? G.t >= DUEL : (!G.sched.length && !G.en.length)) { G.st = 'win'; sfx('win'); }
}
function reap() {
  for (let i = G.en.length - 1; i >= 0; i--) { const e = G.en[i]; if (e.hp <= 0) { if (e.lo != null) G.kills[e.lo]++; fxCorpse(e); G.en.splice(i, 1); } }
}
function damage(e, dmg, slow, o) {
  e.hp -= dmg; e.hit = T; if (slow) e.slow = G.t + 3.5; if (o != null) e.lo = o;
}
function explode(u) {
  const r = u.c / 9 | 0, ux = cellX(u.c);
  for (const e of G.en) if (Math.abs(e.l - r) <= 1 && Math.abs(e.x - ux) < CW * 1.6) damage(e, 1800, false, u.o);
  G.units[u.c] = null; fxBoom(ux, feetY(r) - 30, 1.6);
}

/* Lógica compartida (anfitrión con daño real; invitado solo cosmética) */
function stepShared(dt, auth) {
  const play = G.st === 'play';
  for (const u of G.units) {
    if (!u) continue;
    u.sh = Math.max(0, u.sh - dt * (u.k === 'm' ? 3.2 : 4));
    if (!play) continue;
    const d = U[u.k], r = u.c / 9 | 0, ux = cellX(u.c);
    u.t -= dt;
    switch (u.k) {
      case 't': if (u.t <= 0) { u.t = d.rate; u.sh = 1; if (auth) addCoin(ux + rnd(-16, 16), feetY(r) - 34, 1); } break;
      case 'a': case 'd': case 'r': {
        if (u.t > 0 || G.fog) break;
        let tgt = false; for (const e of G.en) if (e.l === r && e.x > ux - 10 && e.x < GW + 30) { tgt = true; break; }
        if (tgt) { u.t = d.rate; u.sh = 1; G.pr.push({ k: u.k, x: ux + 34, x0: ux + 34, l: r, dmg: d.dmg, o: u.o }); fxMuzzle(u.k, ux, feetY(r)); sfx(u.k === 'r' ? 'rocket' : u.k === 'd' ? 'ice' : 'shoot'); } else u.t = 0;
        break;
      }
      case 'm': {
        if (u.t > 0 || G.fog) break; let any = false;
        for (const e of G.en) if (e.l === r && e.x > ux - 24 && e.x < ux + 128 && e.jmp <= 0) { any = true; if (auth) { damage(e, d.dmg, false, u.o); e.x += 5; } fxHit(e.x - 10, feetY(r) - 40, '#fff2c0'); }
        if (any) { u.t = d.rate; u.sh = 1; sfx('whack'); } else u.t = 0;
        break;
      }
      case 'b': if (u.t <= 0 && auth) { explode(u); } break;
    }
  }
  // proyectiles
  for (let i = G.pr.length - 1; i >= 0; i--) {
    const p = G.pr[i]; p.x += (p.k === 'r' ? 360 : 460) * dt;
    let hit = null;
    for (const e of G.en) if (e.l === p.l && e.jmp <= 0 && e.x - 18 <= p.x && e.x + 24 > p.x && (!hit || e.x < hit.x)) hit = e;
    if (hit) {
      const y = feetY(p.l) - 40;
      if (p.k === 'r') {
        if (auth) for (const e of G.en) if (Math.abs(e.l - p.l) <= 1 && Math.abs(e.x - hit.x) < 96) damage(e, e === hit ? p.dmg : p.dmg * 0.6, false, p.o);
        fxBoom(hit.x, y, 0.75);
      } else {
        if (auth) damage(hit, p.dmg, p.k === 'd', p.o); else hit.hit = T;
        fxHit(p.x, y, p.k === 'd' ? '#bfeaff' : '#fff2c0'); sfx('hit');
      }
      G.pr.splice(i, 1);
    } else if (p.x > GW + 120) G.pr.splice(i, 1);
  }
  if (auth) reap();
  for (const e of G.en) {
    const d = EN[e.k]; if (!e.eat) { const o = Math.sin(e.ph); e.ph += dt * d.sp * (e.fl & 2 ? 0.5 : 1) * 0.2; if ((e.k === 'u' || e.k === 'g') && o * Math.sin(e.ph) < 0) { fxDust(e.x, feetY(e.l) - 2, 4); G.shake = Math.max(G.shake, e.k === 'g' ? 3 : 1.5); } }
    else if (Math.random() < dt * 5) fxHit(e.x - 34, feetY(e.l) - rnd(20, 50), '#ffe9c0');
    if (!auth) { e.x += (e.tx - e.x) * Math.min(1, dt * 9); if (e.jmp > 0) e.jmp -= dt / 0.55; }
  }
  for (const k in G.cds) if (G.cds[k] > 0) G.cds[k] -= dt;
}

/* ───────────── Efectos ───────────── */
function part(o) { G.fx.push(Object.assign({ ty: 'p', vx: 0, vy: 0, g: 0, t: 0, max: 0.5, s: 4, c: '#ffffff' }, o)); }
function fxHit(x, y, c) { for (let i = 0; i < 5; i++) part({ x, y, vx: rnd(-90, 60), vy: rnd(-110, 60), g: 300, max: rnd(0.2, 0.4), s: rnd(2, 4.5), c }); part({ ty: 'ring', x, y, max: 0.18, s: 16, c }); }
function fxPoof(x, y) { for (let i = 0; i < 9; i++) part({ x: x + rnd(-14, 14), y: y + rnd(-14, 18), vx: rnd(-40, 40), vy: rnd(-60, -10), max: rnd(0.4, 0.7), s: rnd(7, 13), c: i % 3 ? '#efe6d2' : '#5b5148', ty: 'smoke' }); }
function fxPlace(x, y) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; part({ x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 6, vx: Math.cos(a) * 60, vy: -30 + Math.sin(a) * 14, max: 0.4, s: 7, c: '#d8c79a', ty: 'smoke' }); } }
function fxBoom(x, y, s) {
  G.shake = Math.max(G.shake, 9 * s); sfx('boom'); if (s > 1) G.flash = 0.3;
  part({ ty: 'flash', x, y, max: 0.22, s: 120 * s }); part({ ty: 'ring', x, y, max: 0.4, s: 150 * s, c: '#fff1c0' });
  for (let i = 0; i < 22 * s; i++) { const a = rnd(0, TAU), v = rnd(80, 380) * s; part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, max: rnd(0.35, 0.8), s: rnd(3, 6), c: ['#ffd34d', '#ff7a3a', '#ff4f6a', '#7fe0ff', '#ffffff'][i % 5], ty: 'spark' }); }
  for (let i = 0; i < 7 * s; i++) part({ x: x + rnd(-30, 30) * s, y: y + rnd(-25, 25) * s, vx: rnd(-30, 30), vy: rnd(-50, -15), max: rnd(0.6, 1.1), s: rnd(12, 22) * s, c: '#5b5148', ty: 'smoke' });
}
function fxCorpse(e) { G.fx.push({ ty: 'corpse', k: e.k, l: e.l, x: e.x, ph: e.ph, t: 0, max: 0.8 }); fxPoof(e.x, feetY(e.l) - 30); for (let i = 0; i < 7; i++) { const a = rnd(-2.6, -0.5); part({ x: e.x, y: feetY(e.l) - 40, vx: Math.cos(a) * rnd(60, 200), vy: Math.sin(a) * rnd(60, 200), g: 420, max: rnd(0.4, 0.8), s: rnd(2.5, 6), c: '#1a1512' }); } sfx('die'); }
function fxMuzzle(k, x, y) {
  if (k === 'a') part({ ty: 'ring', x: x + 40, y: y - 36, max: 0.12, s: 12, c: '#fff6d0' });
  else if (k === 'd') for (let i = 0; i < 5; i++) part({ x: x + 40, y: y - 60, vx: rnd(40, 130), vy: rnd(-40, 40), max: rnd(0.2, 0.45), s: rnd(3, 6), c: i % 2 ? '#d6f4ff' : '#ffffff' });
  else for (let i = 0; i < 6; i++) part({ x: x - 26, y: y - 26, vx: rnd(-120, -30), vy: rnd(-40, 10), max: rnd(0.35, 0.6), s: rnd(7, 12), c: '#d9d2c4', ty: 'smoke' });
}
function fxSplash(x, l) { const y = feetY(l); part({ ty: 'ring', x, y: y - 6, max: 0.5, s: 34, c: '#e8fbff' }); for (let i = 0; i < 7; i++) part({ x: x + rnd(-12, 12), y: y - 6, vx: rnd(-60, 60), vy: rnd(-190, -80), g: 520, max: rnd(0.35, 0.6), s: rnd(3, 5), c: '#d8f6f4' }); }
function fxDust(x, y, n) { for (let i = 0; i < n; i++) part({ x: x + rnd(-10, 10), y, vx: rnd(-40, 40), vy: rnd(-30, -5), max: rnd(0.3, 0.55), s: rnd(5, 9), c: '#d8c79a', ty: 'smoke' }); }
function fxText(x, y, txt, c) { G.fx.push({ ty: 'txt', x, y, vy: -46, vx: 0, g: 0, t: 0, max: 0.9, txt, c: c || '#fff3b0' }); }

/* ───────────── Acciones del jugador ───────────── */
function canSend(k) { return G.st === 'play' && G.chi >= EC[k].cost && !(G.cds['e' + k] > 0) && (k !== 'g' || G.t >= 120); }
function doSend(k, l) {
  if (!canSend(k)) { sfx('deny'); return false; }
  G.chi -= EC[k].cost; G.cds['e' + k] = EC[k].cd; G.placed = true;
  if (G.role === 'host') spawnEnemy(k, l); else { G.acts.push({ i: ++G.actId, k: 's', u: k, l }); pushActs(); fxSplash(GW + 80, l); }
  sfx('place'); return true;
}
function canUse(k) { return G.st === 'play' && G.chi >= U[k].cost && !(G.cds[k] > 0); }
function doPlace(cell, k) {
  if (!canUse(k) || G.units[cell]) { sfx('deny'); return false; }
  G.chi -= U[k].cost; G.cds[k] = U[k].cd;
  const r = cell / 9 | 0;
  if (G.role === 'guest') {
    const u = mkUnit(cell, k, 1); u.pend = T + 2; G.units[cell] = u;
    G.acts.push({ i: ++G.actId, k: 'p', c: cell, u: k }); pushActs();
  } else G.units[cell] = mkUnit(cell, k, G.me);
  if (k === 'b') G.units[cell].t = U.b.rate;
  fxPlace(cellX(cell), feetY(r) - 4); sfx('place'); G.placed = true;
  return true;
}
function doShovel(cell) {
  const u = G.units[cell]; if (!u || G.st !== 'play') return;
  if (G.role === 'guest') { G.acts.push({ i: ++G.actId, k: 'x', c: cell }); pushActs(); }
  G.units[cell] = null; fxPoof(cellX(cell), feetY(cell / 9 | 0) - 30); sfx('dig');
}
function collect(c) {
  G.coins.splice(G.coins.indexOf(c), 1); G.chi += 25; G.chiB = T;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; part({ x: c.x, y: coinY(c), vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, max: 0.3, s: 3.5, c: '#fff3b0' }); }
  if (G.role === 'guest') { G.taken.add(c.id); G.acts.push({ i: ++G.actId, k: 'c', c: c.id }); pushActs(); }
  G.fx.push({ ty: 'fly', x: c.x, y: coinY(c), t: 0, max: 0.45 }); fxText(c.x, coinY(c) - 16, '+25'); sfx('coin');
}
function coinY(c) { const a = T - c.born; return c.src ? c.y - Math.sin(Math.min(1, a / 0.5) * Math.PI) * 30 : c.y - Math.max(0, 1 - a / 1.6) * 260 + Math.sin(T * 3 + c.id) * 3; }
function pushActs() { if (G.acts.length > 14) G.acts.splice(0, G.acts.length - 14); Net.set({ g: G.code, r: 'g', a: G.acts.slice() }); }

/* ───────────── Red ───────────── */
function snapshot() {
  const u = [], en = [], co = [];
  for (let c = 0; c < 45; c++) { const x = G.units[c]; if (x) u.push((c < 10 ? '0' : '') + c + x.k + x.o + Math.max(1, Math.round(x.hp)).toString(36)); }
  for (const e of G.en) { if (en.length >= 70) break; en.push(e.id.toString(36) + ':' + e.k + e.l + e.fl.toString(16) + ':' + Math.round(e.x) + ':' + Math.max(1, Math.round(e.hp))); }
  for (const c of G.coins) co.push(c.id.toString(36) + ':' + Math.round(c.x) + ':' + Math.round(c.y) + ':' + c.src);
  return { q: ++G.q, e: G.ep, st: G.st, lv: G.lv, w: G.wave, n: G.waves, pg: G.pg, bw: G.bw, u: u.join(','), en: en.join(';'), c: co.join(';'), m: G.mow.map(m => m.s === 0 ? -1 : m.s === 2 ? -2 : Math.round(m.x)), ak: G.lastAct, gf: G.gf, kl: G.kills, t: Math.round(G.t * 10) / 10, pv: G.pvp ? G.hostSide : 0, fg: G.fog ? 1 : 0, sp: G.sp };
}
function applySnap(s) {
  G.q = s.q; G.pvp = !!s.pv; if (s.pv) G.hostSide = s.pv; if (typeof s.t === 'number') G.t = s.t;
  if (s.e !== G.ep) { G.ep = s.e; G.units.fill(null); G.en = []; G.coins = []; resetLocal(); if (side() === 'inv') G.chi = 100; G.bw = s.bw; G.banner = { txt: startText(s.lv), t0: T }; }
  if (s.st !== G.st) { if (s.st === 'win') sfx('win'); if (s.st === 'lose') sfx('lose'); }
  if (G.fresh) { G.fresh = false; G.gfSeen = s.gf; G.spSeen = s.sp ? s.sp[0] : 0; }
  G.fog = !!s.fg;
  if (s.sp && s.sp[0] !== G.spSeen) { G.spSeen = s.sp[0]; if (SP[s.sp[1]] && s.sp[3] !== G.me) fxSpell(s.sp[1], +s.sp[2] | 0, +s.sp[3]); else if (SP[s.sp[1]]) { const t = G.toast; fxSpell(s.sp[1], +s.sp[2] | 0, +s.sp[3]); G.toast = t || G.toast; } }
  if (s.gf > G.gfSeen) { G.chi += 25 * (s.gf - G.gfSeen); G.gfSeen = s.gf; G.chiB = T; fxText(GW / 2, GY + 50, '+25 chi de tu pareja', '#bff5d8'); sfx('coin'); }
  if (s.kl) G.kills = s.kl;
  G.st = s.st; G.lv = s.lv; G.wave = s.w; G.waves = s.n; G.pg = s.pg;
  if (s.bw > G.bw) { G.bw = s.bw; G.banner = { txt: s.pg > 60 ? '¡OLEADA FINAL!' : '¡Se acerca una gran oleada!', t0: T }; sfx('horn'); }
  // unidades
  const seen = new Array(45).fill(false);
  if (s.u) for (const t of s.u.split(',')) {
    const c = +t.slice(0, 2), k = t[2], o = +t[3], hp = parseInt(t.slice(4), 36), cur = G.units[c]; seen[c] = true;
    if (cur && cur.k === k && cur.o === o) { if (hp < cur.hp - 1) cur.hit = T; cur.hp = hp; cur.pend = 0; }
    else { const u = mkUnit(c, k, o); u.hp = hp; if (k === 'b') u.t = U.b.rate; G.units[c] = u; if (!cur) fxPlace(cellX(c), feetY(c / 9 | 0) - 4); }
  }
  for (let c = 0; c < 45; c++) {
    const u = G.units[c]; if (!u || seen[c]) continue;
    if (u.pend && T < u.pend) continue;
    if (u.k === 'b' && !u.pend) fxBoom(cellX(c), feetY(c / 9 | 0) - 30, 1.6); else if (!u.pend) fxPoof(cellX(c), feetY(c / 9 | 0) - 30);
    G.units[c] = null;
  }
  // acuses: reembolsar colocaciones rechazadas
  G.acts = G.acts.filter(a => {
    if (a.i > s.ak) return true;
    if (a.k === 'p') { const u = G.units[a.c]; if (!(u && u.k === a.u && u.o === 1 && seen[a.c])) { G.chi += U[a.u].cost; G.cds[a.u] = 0; if (u && u.pend) G.units[a.c] = null; } }
    return false;
  });
  // enemigos
  const map = new Map(); for (const e of G.en) map.set(e.id, e);
  const next = [];
  if (s.en) for (const t of s.en.split(';')) {
    const p = t.split(':'), id = parseInt(p[0], 36), k = p[1][0], l = +p[1][1], fl = parseInt(p[1][2], 16), x = +p[2], hp = +p[3];
    let e = map.get(id);
    if (!e) { e = mkEnemy(k, l, x, id, hp); if (x > GW + 30) fxSplash(x, l); if (k === 'g' && x > GW) { G.banner = { txt: '¡Llega el Shōgun Oni!', t0: T }; sfx('horn'); G.shake = 8; } } else map.delete(id);
    if (hp < e.hp) e.hit = T; e.hp = hp; e.tx = x; e.eat = !!(fl & 1);
    if ((fl & 4) && !(e.fl & 4)) e.jmp = 1; e.fl = fl; next.push(e);
  }
  for (const e of map.values()) fxCorpse(e);
  G.en = next;
  // monedas
  const cm = new Map(); for (const c of G.coins) cm.set(c.id, c);
  const nc = [];
  if (s.c) for (const t of s.c.split(';')) {
    const p = t.split(':'), id = parseInt(p[0], 36); if (G.taken.has(id)) continue;
    nc.push(cm.get(id) || { id, x: +p[1], y: +p[2], src: +p[3], born: T });
  }
  G.coins = nc;
  if (!G.mow.length) G.mow = [0, 1, 2, 3, 4].map(() => ({ s: 0, x: -44 }));
  s.m.forEach((v, l) => { const m = G.mow[l], ns = v === -1 ? 0 : v === -2 ? 2 : 1; if (ns === 1 && m.s !== 1) sfx('lion'); m.s = ns; if (ns === 1) m.tx = v; if (ns === 0) m.x = -44; });
}
let netT = 0;
function myHover() { if (G.pvp) return null; const c = cellAt(G.px, G.py); return G.sel ? [c, G.sel] : null; }
function readPartner(p) {
  G.partner = Array.isArray(p.h) ? { c: +p.h[0], k: String(p.h[1]) } : null;
  const pn = p.pn; if (pn && pn.n !== G.pnSeen) { G.pnSeen = pn.n; if (typeof pn.x === 'number' && typeof pn.y === 'number') fxPing(pn.x, pn.y, 1 - G.me); }
}
function fxPing(x, y, o) { G.fx.push({ ty: 'ping', x, y, o, t: 0, max: 1.8 }); sfx('ping'); }
function sendPing(x, y) { G.myPing = { x: Math.round(x - GX), y: Math.round(y), n: ++G.pingN + Math.floor(Math.random() * 1e6) * 100 }; fxPing(G.myPing.x, G.myPing.y, G.me); }
function gift() {
  if (G.chi < 25 || G.st !== 'play') { sfx('deny'); return; }
  G.chi -= 25; fxText(GW / 2, GY + 50, 'Le diste 25 chi a tu pareja', '#fff3b0');
  if (G.role === 'host') G.gf++; else { G.acts.push({ i: ++G.actId, k: 'g' }); pushActs(); }
}
function netTick(dt) {
  if (G.role === 'solo' || !Net.ok) return;
  const ps = Net.peers();
  if (G.role === 'host') {
    const g = ps.find(p => !p.me && p.p.g === G.code && p.p.r === 'g' && (!G.guestPeer || p.id === G.guestPeer || G.paused || T - G.guestSeen > 2.5));
    if (g) {
      if (G.guestPeer !== g.id) { G.guestPeer = g.id; G.lastAct = 0; if (G.scene === 'play') fxText(GW / 2, GY + 40, '¡Tu pareja se unió!', '#bff5d8'); }
      if (G.paused) { G.paused = false; G.toast = { txt: '¡Reconectado! Sigue la partida.', t0: T }; }
      G.guestSeen = T; readPartner(g.p);
      const acts = g.p.a;
      if (Array.isArray(acts)) for (const a of acts) {
        if (!a || a.i <= G.lastAct) continue; G.lastAct = a.i;
        if (G.scene !== 'play' || G.st !== 'play') continue;
        if (a.k === 's' && G.pvp && side() === 'def' && EN[a.u] && a.l >= 0 && a.l < 5) spawnEnemy(a.u, a.l | 0);
        else if (a.k === 'p' && (!G.pvp || side() === 'inv') && U[a.u] && a.c >= 0 && a.c < 45 && !G.units[a.c]) { const u = G.units[a.c] = mkUnit(a.c, a.u, 1); if (a.u === 'b') u.t = U.b.rate; fxPlace(cellX(a.c), feetY(a.c / 9 | 0) - 4); sfx('place'); }
        else if (a.k === 'x' && G.units[a.c]) { G.units[a.c] = null; fxPoof(cellX(a.c), feetY(a.c / 9 | 0) - 30); }
        else if (a.k === 'z' && SP[a.z] && SP[a.z].s === (G.pvp && side() === 'def' ? 'inv' : 'def') && a.c >= 0 && a.c < 45) castSpell(a.z, a.c | 0, 1);
        else if (a.k === 'g') { G.chi += 25; G.chiB = T; fxText(GW / 2, GY + 50, '+25 chi de tu pareja', '#bff5d8'); sfx('coin'); }
        else if (a.k === 'c') { const i = G.coins.findIndex(c => c.id === a.c); if (i >= 0) { const c = G.coins[i]; G.fx.push({ ty: 'fly', x: c.x, y: coinY(c), t: 0, max: 0.45, p2: 1 }); G.coins.splice(i, 1); } }
      }
    } else if (G.guestPeer && T - G.guestSeen > 2.5) { G.partner = null; if (G.scene === 'play') { if (G.st === 'play') G.paused = true; } else if (T - G.guestSeen > 6) G.guestPeer = null; }
    netT -= dt;
    if (netT <= 0) {
      netT = 0.1;
      const msg = { g: G.code, r: 'h', gp: G.guestPeer, st: G.scene === 'lobby' ? 'lobby' : G.st };
      if (G.scene === 'play') { msg.s = snapshot(); msg.h = myHover(); msg.pn = G.myPing; }
      Net.set(msg);
    }
  } else {
    const h = ps.find(p => !p.me && p.p.g === G.code && p.p.r === 'h');
    if (h) {
      G.hostSeen = T; G.everSeen = true; if (G.offline) { G.offline = false; G.toast = { txt: '¡Reconectado! Sigue la partida.', t0: T }; } const my = Net.myId();
      G.linked = h.p.gp === my;
      if (h.p.gp && h.p.gp !== my && T - G.joinT > 3) return leaveToMenu('Esa partida ya está completa.');
      if (G.linked && h.p.s && h.p.s.q !== G.q) { applySnap(h.p.s); if (G.scene !== 'play') setScene('play'); }
      if (G.linked && !h.p.s && G.scene === 'play') setScene('wait');
      readPartner(h.p);
      netT -= dt; if (netT <= 0 && G.scene === 'play') { netT = 0.12; const hv = myHover(), sig = JSON.stringify(hv) + G.pingN; if (sig !== G.hvSig) { G.hvSig = sig; Net.set({ h: hv, pn: G.myPing }); } }
    } else if (Net.err && !G.everSeen) leaveToMenu(Net.err);
    else if (!G.everSeen) { if (T - G.hostSeen > 25) leaveToMenu('No se pudo conectar con esa partida.'); }
    else if (T - G.hostSeen > 2.5) G.offline = true;
  }
}

/* ───────────── Fondo ───────────── */
let SAFE = { l: 0, r: 0, t: 0, b: 0 }, UW = 0, UH = 0;
function readSafe() { const cs = getComputedStyle($('safe')); SAFE = { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 }; }
function resize() {
  SW = innerWidth; SH = innerHeight; DPR = Math.min(2, devicePixelRatio || 1); readSafe();
  UW = SW - SAFE.l - SAFE.r; UH = SH - SAFE.t - SAFE.b;
  ROT = UH > UW;
  const LW = ROT ? UH : UW, LH = ROT ? UW : UH;
  SC = LH / H; W = LW / SC; OX = OY = 0;
  if (W < 960) { SC = LW / 960; W = 960; OY = (LH / SC - H) / 2; }
  if (W > 1300) { OX = (W - 1300) / 2; W = 1300; }
  GX = Math.round(118 + (W - 960) * 0.3);
  cv.width = Math.round(SW * DPR); cv.height = Math.round(SH * DPR);
  cv.style.width = SW + 'px'; cv.style.height = SH + 'px';
  buildBg();
}
function buildBg() {
  bg = document.createElement('canvas');
  const k = SC * DPR; bg.width = Math.ceil(W * k); bg.height = Math.ceil(H * k);
  const c = bg.getContext('2d'); c.scale(k, k); const keep = ctx; ctx = c;
  let s = 7; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wash = (x, y, w, h, col, a) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, w, h, rr() * 0.3 - 0.15, 0, TAU); c.fill(); c.globalAlpha = 1; };
  const ink = (pts, a, w) => { c.globalAlpha = a; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#1a1512'; c.lineWidth = w; c.stroke(); c.globalAlpha = 1; };
  // papel de arroz y cielo en reserva
  let g = c.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, '#d9cba6'); g.addColorStop(1, '#efe6cc');
  c.fillStyle = g; c.fillRect(0, 0, W, GY + 4);
  c.globalAlpha = 0.22; E(W * 0.84, 42, 44, 44, '#cf3b2e', 0); c.globalAlpha = 0.9; E(W * 0.84, 42, 25, 25, '#cf3b2e', 0); c.globalAlpha = 1;
  // montañas en aguada de tinta: tres planos que se disuelven en niebla
  const peak = (x, w, h, a, tone) => {
    c.beginPath(); c.moveTo(x - w, GY);
    c.bezierCurveTo(x - w * 0.75, GY - h * 0.5, x - w * 0.45, GY - h * 1.05, x - w * 0.1, GY - h);
    c.bezierCurveTo(x + w * 0.15, GY - h * 1.12, x + w * 0.5, GY - h * 0.6, x + w, GY); c.closePath();
    const q = c.createLinearGradient(0, GY - h, 0, GY); q.addColorStop(0, `rgba(${tone},${a})`); q.addColorStop(0.75, `rgba(${tone},${a * 0.35})`); q.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = q; c.fill();
  };
  for (let x = -30; x < W + 60; x += 64) peak(x + rr() * 30, 26 + rr() * 20, 52 + rr() * 40, 0.2, '52,66,72');
  for (let x = 0; x < W + 60; x += 92) { const px = x + rr() * 40, h = 40 + rr() * 38, w = 30 + rr() * 22; peak(px, w, h, 0.4, '38,50,54'); for (let i = 0; i < 3; i++) ink([px - w * 0.3 + i * 7, GY - h * 0.8 + i * 9, px - w * 0.2 + i * 7, GY - h * 0.45 + i * 9], 0.22, 1.2); }
  for (let x = 40; x < W + 60; x += 150) {
    const px = x + rr() * 60, h = 26 + rr() * 22; peak(px, 44 + rr() * 20, h, 0.62, '26,34,36');
    for (let i = 0; i < 3; i++) { const tx = px - 14 + i * 13, ty = GY - h * (0.92 - Math.abs(i - 1) * 0.22); ink([tx, ty, tx, ty - 9], 0.7, 1.3); for (let j = 0; j < 3; j++) ink([tx - 6 + j, ty - 3 - j * 3, tx + 6 - j, ty - 3 - j * 3], 0.65, 1.6); }
  }
  for (let x = -40; x < W; x += 110) wash(x + rr() * 70, GY - 6 - rr() * 10, 80, 9, '#f3ecd6', 0.75);
  // pagoda lejana
  const px = W * 0.66;
  for (let i = 0; i < 4; i++) { const w = 24 - i * 4.5, y = GY - 12 - i * 14; R(px - w * 0.6, y - 9, w * 1.2, 10, 1, '#b5402f', 1.4); P([px - w - 7, y - 8, px, y - 16, px + w + 7, y - 8, px + w, y - 11, px - w, y - 11], '#26323a', 1.4); }
  L([px, GY - 70, px, GY - 84], '#1a1512', 2);
  // suelo: aguada verde-ocre con pinceladas
  c.fillStyle = '#b3b984'; c.fillRect(0, GY - 2, W, H - GY + 2);
  for (let i = 0; i < 90; i++) wash(rr() * W, GY + rr() * GH, 50 + rr() * 90, 8 + rr() * 16, i % 3 ? '#9fae74' : '#c9c996', 0.16);
  const gr = GX + GW;
  if (W - gr > 20) {
    c.beginPath(); c.moveTo(gr + 6, GY - 2); for (let y = GY; y <= H; y += 20) c.lineTo(gr + 8 + Math.sin(y * 0.07) * 6, y); c.lineTo(W, H); c.lineTo(W, GY - 2); c.closePath(); c.fillStyle = '#dccb9c'; c.fill();
    for (let i = 0; i < 50; i++) ink([gr + 16 + rr() * (W - gr), GY + rr() * GH, gr + 19 + rr() * (W - gr), GY + rr() * GH], 0.0001, 1);
    if (W - gr > 70) {
      c.beginPath(); c.moveTo(gr + 64, GY - 2); for (let y = GY; y <= H; y += 16) c.lineTo(gr + 64 + Math.sin(y * 0.05 + 1) * 10, y); c.lineTo(W, H); c.lineTo(W, GY - 2); c.closePath();
      g = c.createLinearGradient(gr + 60, 0, W, 0); g.addColorStop(0, '#b7cdc2'); g.addColorStop(1, '#7fa3a6'); c.fillStyle = g; c.fill();
      for (let y = GY + 12; y < H; y += 22) for (let x = gr + 84 + (y % 44 ? 0 : 16); x < W; x += 38) { c.globalAlpha = 0.3; c.beginPath(); c.arc(x, y, 9, Math.PI * 1.15, Math.PI * 1.85); c.strokeStyle = '#1a1512'; c.lineWidth = 1.3; c.stroke(); c.globalAlpha = 1; }
    }
  }
  // parcelas: aguada alterna y retícula a pincel
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if ((r + q) % 2) { c.globalAlpha = 0.1; c.fillStyle = '#3c4a2a'; rpath(GX + q * CW + 2, GY + r * CH + 2, CW - 4, CH - 4, 10); c.fill(); c.globalAlpha = 1; }
  for (let r = 0; r <= ROWS; r++) { const p = []; for (let x = 0; x <= GW; x += 44) p.push(GX + x, GY + r * CH + (rr() - 0.5) * 2.4); ink(p, 0.32, 1.2 + rr() * 1.4); }
  for (let q = 0; q <= COLS; q++) { const p = []; for (let y = 0; y <= GH; y += 42) p.push(GX + q * CW + (rr() - 0.5) * 2.4, GY + y); ink(p, 0.26, 1 + rr() * 1.2); }
  for (let i = 0; i < 130; i++) {
    const x = GX + rr() * GW, y = GY + 10 + rr() * (GH - 14), t = rr();
    if (t < 0.8) { ink([x, y, x - 2, y - 7], 0.45, 1.3); ink([x + 3, y, x + 6, y - 6], 0.4, 1.2); ink([x + 1.5, y, x + 1.5, y - 8], 0.35, 1.1); }
    else { E(x, y, 2.4, 2.4, '#cf3b2e', 0); E(x + 4, y - 2, 1.8, 1.8, '#cf3b2e', 0); }
  }
  // sendero y muralla en aguada gris
  c.fillStyle = '#cdbd95'; c.fillRect(GX - 66, GY - 2, 62, H);
  for (let i = 0; i < 30; i++) wash(GX - 62 + rr() * 54, GY + rr() * GH, 5 + rr() * 5, 2.5 + rr() * 2, '#8f8263', 0.3);
  const wr = GX - 64;
  g = c.createLinearGradient(0, 0, wr, 0); g.addColorStop(0, '#8f8a7f'); g.addColorStop(1, '#aaa393'); c.fillStyle = g; c.fillRect(-12, GY - 40, wr + 12, H);
  for (let y = GY - 26, i = 0; y < H; y += 15, i++) { ink([0, y + (rr() - 0.5), wr, y + (rr() - 0.5)], 0.4, 1.2); for (let x = (i % 2) * 13 - 4; x < wr; x += 26) ink([x, y, x + (rr() - 0.5), y + 15], 0.35, 1.1); }
  for (let i = 0; i < 14; i++) wash(rr() * wr, GY + rr() * GH, 14, 9, '#3a3630', 0.12);
  c.fillStyle = 'rgba(20,16,12,.22)'; c.fillRect(wr - 10, GY - 40, 10, H);
  for (let y = GY - 40; y < H; y += 34) R(wr - 20, y, 24, 22, 2, '#b5ad9c', 2.2);
  R(-12, GY - 48, wr + 16, 12, 2, '#6e675c', 2.2);
  for (let r = 0; r < ROWS; r++) {
    const y = GY + r * CH + 14, x = Math.max(10, wr - 58);
    if (wr > 46) { L([x - 3, y, x + 27, y], '#1a1512', 3); P([x, y, x + 24, y, x + 24, y + 40, x + 12, y + 32, x, y + 40], r % 2 ? '#cf3b2e' : '#2fa07a', 2); E(x + 12, y + 16, 6, 6, '#f1c65a', 1.5); R(x + 9.5, y + 13.5, 5, 5, 0, r % 2 ? '#cf3b2e' : '#2fa07a', 0); }
  }
  const tw = Math.max(70, wr + 6);
  R(6, 46, tw - 22, GY - 86, 2, '#b5402f'); R(12, 54, 10, GY - 100, 1, '#7d1d19', 1.5); R(tw - 38, 54, 10, GY - 100, 1, '#7d1d19', 1.5);
  c.beginPath(); c.moveTo(-14, 50); c.quadraticCurveTo(tw * 0.25, 44, tw * 0.5 - 6, 14); c.quadraticCurveTo(tw * 0.75, 44, tw + 8, 40); c.quadraticCurveTo(tw - 4, 52, tw - 14, 54); c.lineTo(-14, 54); c.closePath();
  c.fillStyle = K('#26323a'); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  for (let x = 4; x < tw - 12; x += 11) ink([x, 52, tw * 0.5 - 6 + (x - tw * 0.5) * 0.25, 24], 0.5, 1.2);
  E(tw * 0.5 - 6, 13, 4, 4, '#f1c65a', 2);
  // sello y caligrafía
  const sx = Math.min(W - 44, gr + 30), sy = H - 50;
  c.globalAlpha = 0.85; R(sx, sy, 32, 32, 4, '#cf3b2e', 0); c.globalAlpha = 1;
  c.font = '22px "Ma Shan Zheng","Songti SC","STKaiti","KaiTi",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f3ecd6'; c.fillText('龙', sx + 16, sy + 17);
  ctx = keep;
}
let paper = null;
function buildPaper() {
  paper = document.createElement('canvas'); paper.width = paper.height = 384; const c = paper.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 384, 384);
  let s = 11; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const x = rr() * 384, y = rr() * 384, r = 30 + rr() * 70; for (const [ox, oy] of [[0, 0], [384, 0], [-384, 0], [0, 384], [0, -384]]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); const dark = i % 3; g.addColorStop(0, dark ? 'rgba(120,96,60,.10)' : 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(120,96,60,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
  for (let i = 0; i < 520; i++) { const x = rr() * 384, y = rr() * 384, a = rr() * TAU, l = 4 + rr() * 14; c.strokeStyle = `rgba(90,70,40,${0.05 + rr() * 0.09})`; c.lineWidth = 0.6 + rr() * 0.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rr() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (rr() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(70,50,30,${rr() * 0.1})`; c.fillRect(rr() * 384, rr() * 384, 1, 1); }
}
function drawPaper() {
  if (!paper) buildPaper();
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(paper, 'repeat'); ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(196,170,120,1)');
  ctx.fillStyle = g; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  ctx.restore();
}
const CLOUDS = [0, 1, 2, 3].map(i => ({ x: i * 330 + 60, y: 22 + (i * 37) % 44, s: 0.8 + (i % 3) * 0.3, v: 4 + i * 1.5 }));
function drawBack() {
  ctx.drawImage(bg, 0, 0, W, H);
  // bancos de niebla que cruzan el paisaje
  for (const c of CLOUDS) {
    const x = (c.x + T * c.v) % (W + 300) - 150;
    ctx.globalAlpha = 0.55; ctx.fillStyle = '#f3ecd6';
    ctx.beginPath(); ctx.ellipse(x, c.y + 34, 90 * c.s, 8 * c.s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 40 * c.s, c.y + 42, 70 * c.s, 6 * c.s, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  const gr = GX + GW;
  if (W - gr > 90) {
    for (let i = 0; i < 6; i++) { const y = GY + 30 + i * 70 + Math.sin(T + i) * 4, x = gr + 86 + (i % 2) * 30 + Math.sin(T * 0.8 + i * 2) * 8; ctx.globalAlpha = 0.7; Q(x, y, x + 14, y - 8, x + 28, y, 2, '#f3ecd6', false); ctx.globalAlpha = 1; }
    ctx.globalAlpha = 0.6; for (let y = GY; y < H; y += 26) { const x = gr + 66 + Math.sin(y * 0.05 + 1) * 10 + Math.sin(T * 1.4 + y) * 4; E(x, y, 5, 9, '#f3ecd6', 0); } ctx.globalAlpha = 1;
    if (W - gr > 150) for (let i = 0; i < 2; i++) drawShip(gr + 150 + i * 46, GY + 110 + i * 210 + Math.sin(T * 1.2 + i * 2) * 3, Math.sin(T * 1.2 + i) * 0.04);
  }
  for (let i = 0; i < 2; i++) { const x = 20 + i * 34, y = GY - 56, a = Math.sin(T * 1.6 + i * 2) * 0.12; ctx.save(); ctx.translate(x, y); ctx.rotate(a); L([0, 0, 0, 10], OUT, 1.5); E(0, 20, 9, 11, '#e2412f', 2); L([-9, 20, 9, 20], '#f1c65a', 1.5); L([0, 31, 0, 38], '#f1c65a', 2); ctx.restore(); }
}
function drawShip(x, y, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  P([-40, 0, 40, 0, 30, 16, -28, 16], '#5a3a24'); L([-36, 5, 36, 5], '#e9b949', 1.5);
  L([0, 0, 0, -64], '#3a2a1c', 4);
  P([-26, -58, 26, -58, 30, -10, -30, -10], '#f6f1e4'); E(0, -41, 5.5, 5.5, '#2c3350', 0); E(-7, -29, 5.5, 5.5, '#2c3350', 0); E(7, -29, 5.5, 5.5, '#2c3350', 0);
  for (let i = 1; i < 4; i++) L([-28, -58 + i * 12, 28, -58 + i * 12], '#cfc7b4', 1.2);
  ctx.restore();
  ctx.globalAlpha = 0.7; E(x, y + 17, 46, 5, '#d8f6f4', 0); ctx.globalAlpha = 1;
}

/* ───────────── Render del campo ───────────── */
function drawUnitAt(u) {
  const r = u.c / 9 | 0, age = T - u.born;
  let s = age < 0.28 ? 0.4 + 0.6 * (1 - Math.pow(1 - age / 0.28, 3)) * (1 + 0.25 * Math.sin(age / 0.28 * Math.PI)) : 1;
  const hs = T - u.hit < 0.14 ? Math.sin(T * 90) * 2.5 : 0;
  const br = Math.sin(T * 2.4 + u.c * 1.3) * 0.018, an = u.k === 'b' || u.k === 'm' ? 0 : u.sh;
  const boil = Math.sin(Math.floor(T * 7 + u.c * 3.1) * 12.9898) * 0.012;
  ctx.save(); ctx.translate(GX + cellX(u.c) + hs, feetY(r)); ctx.rotate(boil); ctx.scale(s * 1.02 * (1 - br - an * 0.07), s * 1.02 * (1 + br + an * 0.06));
  BLINK = (T * 0.8 + u.c * 0.37) % 3.4 < 0.12;
  if (u.pend) ctx.globalAlpha = 0.75;
  setTint(T - u.hit < 0.1 ? 0.6 : 0);
  const ex = u.k === 'p' ? u.hp / U.p.hp : u.k === 'b' ? clamp(1 - u.t / U.b.rate, 0, 1) : 0;
  drawUnit(u.k, T + u.c * 0.7, u.o, u.sh, ex);
  setTint(0); BLINK = false; ctx.restore();
}
function drawEnemyAt(e) {
  const y = feetY(e.l) - (e.jmp > 0 ? Math.sin((1 - e.jmp) * Math.PI) * 52 : 0);
  const hk = T - e.hit < 0.09 ? 1 : 0;
  const atk = e.eat ? (T * 1.7 + e.id * 0.37) % 1 : 0, lunge = Math.sin(atk * Math.PI) * 7, sq = Math.sin(e.ph * 2) * 0.03;
  const a = Math.min(1, (T - e.born) / 0.5), boil = Math.sin(Math.floor(T * 7 + e.id * 1.7) * 12.9898) * 0.014;
  ctx.save(); ctx.translate(GX + e.x + hk * 3 - lunge, y + (1 - a) * 16); ctx.rotate(boil - (e.eat ? 0 : 0.03)); ctx.scale(-(1 + hk * 0.08 - sq), 1 - hk * 0.06 + sq);
  if (a < 1) ctx.globalAlpha = a;
  if (T - e.hit < 0.09) setTint(0.75); else if (e.fl & 2) setTint(0.45, [110, 190, 255]); else if (e.fl & 8) setTint(0.3, [220, 60, 40]);
  BLINK = (T * 0.8 + e.id * 0.53) % 3.1 < 0.12;
  drawEnemy(e.k, e.ph, atk, e.jmp > 0);
  setTint(0); BLINK = false; ctx.restore();
  if (e.mhp >= 500 && e.hp < e.mhp) {
    const w = e.k === 'g' ? 70 : 46, top = y - (e.k === 'g' ? 150 : e.k === 'u' ? 112 : 104);
    R(GX + e.x - w / 2, top, w, 7, 3, '#2b1810', 0); R(GX + e.x - w / 2 + 1.5, top + 1.5, (w - 3) * clamp(e.hp / e.mhp, 0, 1), 4, 2, e.k === 'g' ? '#e2412f' : '#f1c65a', 0);
  }
}
function drawProj(p) {
  const y = feetY(p.l) - 40, x = GX + p.x;
  if (p.k === 'a') { ctx.globalAlpha = 0.35; L([x - 46, y, x - 16, y], '#ffffff', 2.5); ctx.globalAlpha = 1; L([x - 16, y, x + 4, y], '#5a3a1c', 3); P([x + 2, y - 4, x + 12, y, x + 2, y + 4], '#e6ebf0', 1.5); L([x - 18, y - 3, x - 13, y, x - 18, y + 3], '#cf3b2e', 2); }
  else if (p.k === 'd') { if (Math.random() < 0.4) part({ x: p.x - 8, y: y + rnd(-6, 6), vx: -20, vy: rnd(-20, 20), max: 0.3, s: 2.5, c: '#ffffff' }); ctx.globalAlpha = 0.5; E(x - 10, y, 9, 6, '#bfeaff', 0); ctx.globalAlpha = 1; E(x, y, 9, 9, '#8fdcff', 2); E(x - 2, y - 3, 3.5, 3, '#ffffff', 0); }
  else {
    const arc = Math.sin(clamp((p.x - p.x0) / 260, 0, 1) * Math.PI) * 22;
    ctx.save(); ctx.translate(x, y - arc);
    R(-12, -4, 20, 8, 3, '#cf3b2e', 2); P([8, -5, 18, 0, 8, 5], '#f1c65a', 2);
    E(-16, 0, 6 + Math.sin(T * 50) * 2, 4, '#ffd34d', 0); E(-22, 0, 4, 2.5, '#ff7a3a', 0); ctx.restore();
    if (Math.random() < 0.5) part({ x: p.x - 18, y: y - arc, vx: -30, vy: rnd(-10, 10), max: 0.4, s: 5, c: '#d9d2c4', ty: 'smoke' });
  }
}
function drawFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt; if (f.t < 0) continue; const k = f.t / f.max;
    if (k >= 1) { G.fx.splice(i, 1); continue; }
    if (f.vx !== undefined) { f.vy += (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    const x = GX + f.x;
    switch (f.ty) {
      case 'p': case 'spark': ctx.globalAlpha = 1 - k * k; E(x, f.y, f.s * (1 - k * 0.5), f.s * (1 - k * 0.5), f.c, 0); break;
      case 'streak': ctx.globalAlpha = 1 - k; L([x, f.y, x + 14, f.y - 52], f.c, 2.5); P([x - 4, f.y - 2, x, f.y + 9, x + 4, f.y - 1], '#dfe4ea', 1.2); break;
      case 'smoke': ctx.globalAlpha = (1 - k) * 0.75; E(x, f.y, f.s * (0.6 + k * 0.8), f.s * (0.6 + k * 0.8), f.c, 0); break;
      case 'ring': ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, f.y, f.s * (0.3 + k * 0.7), 0, TAU); ctx.strokeStyle = f.c; ctx.lineWidth = 5 * (1 - k) + 1; ctx.stroke(); break;
      case 'flash': ctx.globalAlpha = 1 - k; E(x, f.y, f.s * (0.5 + k * 0.5), f.s * (0.5 + k * 0.5), '#fff8dc', 0); break;
      case 'txt': ctx.globalAlpha = 1 - k * k; text(f.txt, x, f.y, 20, f.c, 'center', true); break;
      case 'fly': { const tx = f.p2 ? W - 120 : 54, ty = f.p2 ? 74 : 46, e = k * k; ctx.save(); ctx.translate(x + (tx - x) * e, f.y + (ty - f.y) * e); ctx.scale(1 - k * 0.4, 1 - k * 0.4); dCoin(T); ctx.restore(); break; }
      case 'corpse': ctx.save(); ctx.translate(x + k * 46, feetY(f.l) - Math.sin(k * Math.PI) * 34); ctx.rotate(k * 1.9); ctx.globalAlpha = 1 - k * k * k; ctx.scale(1 - k * 0.2, 1 - k * 0.2); ctx.scale(-1, 1); setTint(0.3 + k * 0.4); drawEnemy(f.k, f.ph, 0, false); setTint(0); ctx.restore(); break;
      case 'ping': { const col = OWN[f.o].main; for (let j = 0; j < 2; j++) { const q = (f.t * 1.4 + j * 0.5) % 1; ctx.globalAlpha = (1 - q) * (1 - k); ctx.beginPath(); ctx.ellipse(x, f.y, 14 + q * 44, (14 + q * 44) * 0.45, 0, 0, TAU); ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke(); } ctx.globalAlpha = Math.min(1, (1 - k) * 4); const by = f.y - 34 - Math.abs(Math.sin(f.t * 7)) * 10; P([x - 7, by + 14, x, by + 26, x + 7, by + 14], col, 2.5); E(x, by, 17, 17, col, 2.5); text('!', x, by + 1, 26, '#fff7e0', 'center', true); break; }
      case 'petal': ctx.globalAlpha = Math.min(1, (1 - k) * 3) * 0.9; ctx.save(); ctx.translate(f.x + Math.sin(f.t * 2 + f.s) * 20, f.y); ctx.rotate(f.t * 2 + f.s); E(0, 0, 5, 2.8, '#ffc4d6', 0); ctx.restore(); break;
    }
    ctx.globalAlpha = 1;
  }
}
function text(s, x, y, size, col, align, stroke) {
  ctx.font = size + 'px ' + FONT; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = '#2b1810'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

/* ───────────── HUD: rollo de papel, sellos y tinta ───────────── */
const CARD_X = 102, CARD_W = 70, CARD_GAP = 4, BTN = [];
const INK = '#1a1512', PAPER = '#f3ecd6', SEAL = '#b5402f';
function cardRect(i) { return [CARD_X + i * (CARD_W + CARD_GAP), 6, CARD_W, 82]; }
function handRect(i) { const w = clamp(GX - 72, 46, 62); return [5, GY + 84 + i * 78, w, 70]; }
const FS_OK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
function toggleFs() {
  const d = document, el = d.documentElement, on = d.fullscreenElement || d.webkitFullscreenElement;
  try {
    if (on) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); const lock = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }; if (p && p.then) p.then(lock).catch(() => {}); else lock(); }
  } catch (e) {}
}
function scroll(x, y, w, h) { // rollo con varillas de madera
  ctx.fillStyle = 'rgba(20,14,8,.22)'; rpath(x + 4, y + 5, w, h, 5); ctx.fill();
  R(x + 6, y + 3, w - 12, h - 6, 3, '#f1e7cc', 2.2);
  L([x + 12, y + 8, x + w - 12, y + 8], SEAL, 1.4); L([x + 12, y + h - 8, x + w - 12, y + h - 8], SEAL, 1.4);
  R(x, y, 9, h, 4, '#4a2f1c', 2.2); R(x + w - 9, y, 9, h, 4, '#4a2f1c', 2.2);
  E(x + 4.5, y + 1, 5.5, 3.5, '#e8b63a', 1.8); E(x + 4.5, y + h - 1, 5.5, 3.5, '#e8b63a', 1.8); E(x + w - 4.5, y + 1, 5.5, 3.5, '#e8b63a', 1.8); E(x + w - 4.5, y + h - 1, 5.5, 3.5, '#e8b63a', 1.8);
}
function drawHud(dt) {
  BTN.length = 0;
  const inv = side() === 'inv', panelW = CARD_X + 8 * (CARD_W + CARD_GAP) + 6;
  scroll(2, 1, panelW, 92);
  // contador de chi con número que rueda
  G.chiShow += (G.chi - G.chiShow) * Math.min(1, dt * 12); if (Math.abs(G.chi - G.chiShow) < 0.6) G.chiShow = G.chi;
  const cb = 1 + Math.max(0, 0.18 - (T - (G.chiB || -9))) * 2.2;
  ctx.save(); ctx.translate(54, 34); ctx.scale(1.05 * cb, 1.05 * cb); dCoin(T * 0.6, 15); ctx.restore();
  text(String(Math.round(G.chiShow)), 54, 68, 27 * cb, INK, 'center');
  L([36, 81, 72, 81], INK, 1.6);
  (inv ? ICARDS : ORDER).forEach((k, i) => {
    const [x0, y0, w, h] = cardRect(i), d = inv ? EC[k] : U[k], ck = inv ? 'e' + k : k, sel = G.sel === k, locked = inv && k === 'g' && G.t < 120;
    const ok = G.chi >= d.cost && !locked, cd = Math.max(0, G.cds[ck] || 0), tp = T - (G.tap[ck] || -9);
    const sc = 1 + (tp < 0.2 ? Math.sin(tp / 0.2 * Math.PI) * 0.1 : 0) + (sel ? 0.04 : 0);
    ctx.save(); ctx.translate(x0 + w / 2, y0 + h / 2 - (sel ? 3 + Math.sin(T * 6) * 1.5 : 0)); ctx.scale(sc, sc); ctx.rotate(sel ? Math.sin(T * 5) * 0.015 : 0);
    const x = -w / 2, y = -h / 2;
    if (sel) { ctx.fillStyle = 'rgba(181,64,47,' + (0.25 + Math.sin(T * 6) * 0.1) + ')'; rpath(x - 5, y - 5, w + 10, h + 10, 9); ctx.fill(); }
    R(x, y, w, h, 5, '#f8f1dc', sel ? 3 : 2);
    R(x + 4, y + 4, w - 8, h - 27, 3, inv ? '#e6cdb6' : '#d6dfc2', 1.3);
    ctx.save(); rpath(x + 4, y + 4, w - 8, h - 27, 3); ctx.clip();
    if (inv) { ctx.translate(x + w / 2 + 3, y + h - 26); ctx.scale(-ESC[k], ESC[k]); drawEnemy(k, sel ? T * 6 : 1, 0, false); }
    else { ctx.translate(x + w / 2 - (k === 'a' || k === 'd' ? 5 : 0), y + h - 26); ctx.scale(0.58, 0.58); drawUnit(k, sel ? T * 2 : 1.3, G.me, 0, k === 'p' ? 1 : 0.1); }
    ctx.restore();
    R(x + w / 2 - 19, y + h - 21, 38, 17, 3, ok ? '#b5402f' : '#8a8078', 1.5);
    text(locked ? '2:00' : String(d.cost), x + w / 2, y + h - 12, 17, PAPER, 'center');
    if (!ok || cd > 0) { ctx.fillStyle = 'rgba(26,21,18,.42)'; rpath(x, y, w, h, 5); ctx.fill(); }
    if (cd > 0) { ctx.fillStyle = 'rgba(26,21,18,.5)'; ctx.save(); rpath(x, y, w, h, 5); ctx.clip(); ctx.fillRect(x, y, w, h * cd / d.cd); ctx.restore(); G.rdy[ck] = 0; }
    else { if (G.rdy[ck] === 0) G.rdy[ck] = T; const fl = 0.4 - (T - (G.rdy[ck] || -9)); if (fl > 0) { ctx.fillStyle = 'rgba(255,250,230,' + (fl * 2) + ')'; rpath(x, y, w, h, 5); ctx.fill(); ctx.strokeStyle = 'rgba(181,64,47,' + fl * 2.4 + ')'; ctx.lineWidth = 3; rpath(x - 4 + fl * 6, y - 4 + fl * 6, w + 8 - fl * 12, h + 8 - fl * 12, 7); ctx.stroke(); } }
    ctx.restore();
  });
  if (!inv) {
    const [sx, sy] = cardRect(7), ss = G.sel === 'x';
    R(sx, sy - (ss ? 3 : 0), CARD_W, 82, 5, ss ? '#f8f1dc' : '#ddd0ae', ss ? 3 : 2);
    ctx.save(); ctx.translate(sx + CARD_W / 2, sy + 38 - (ss ? 3 : 0)); ctx.rotate(0.6 + (ss ? Math.sin(T * 8) * 0.12 : 0)); R(-3, -26, 6, 34, 2, '#8a5a2b', 2); P([-11, 6, 11, 6, 9, 22, 0, 30, -9, 22], '#cfd6dd', 2); R(-8, -30, 16, 6, 3, '#8a5a2b', 2); ctx.restore();
    text('Quitar', sx + CARD_W / 2, sy + 72, 16, INK, 'center');
  } else { const [sx, sy] = cardRect(5); text('Elegí una tropa', sx + 6, sy + 32, 18, INK, 'left'); text('y tocá un carril', sx + 6, sy + 54, 18, INK, 'left'); }
  // progreso
  const bx = panelW + 18, bw = W - bx - 52, rem = Math.max(0, Math.ceil(DUEL - G.t));
  text(G.pvp ? 'Duelo · resiste ' + (rem / 60 | 0) + ':' + String(rem % 60).padStart(2, '0') : 'Nivel ' + G.lv + ' · Oleada ' + Math.min(G.wave, G.waves) + '/' + G.waves, bx, 19, 19, INK, 'left');
  G.pgShow += (G.pg - G.pgShow) * Math.min(1, dt * 4);
  R(bx, 33, bw, 14, 7, '#f1e7cc', 2); const fw = Math.max(0, (bw - 6) * G.pgShow / 100);
  if (fw > 2) { R(bx + 3, 36, fw, 8, 4, '#b5402f', 0); ctx.save(); rpath(bx + 3, 36, fw, 8, 4); ctx.clip(); ctx.globalAlpha = 0.25; for (let x = bx - 20 + (T * 24) % 16; x < bx + fw + 10; x += 16) P([x, 46, x + 8, 34, x + 13, 34, x + 5, 46], '#ffffff', 0); ctx.restore(); }
  for (const f of [0.5, 1]) { const fx = bx + bw * f - (f === 1 ? 8 : 0); L([fx, 50, fx, 28], INK, 2); P([fx, 28, fx - 11 - Math.sin(T * 5 + f) * 1.5, 32, fx, 36], f === 1 ? '#b5402f' : '#f1e7cc', 1.5); }
  ctx.save(); ctx.translate(bx + 3 + (bw - 6) * G.pgShow / 100, 43); ctx.scale(-0.3, 0.3); dAshigaru(T * 4, 0, false); ctx.restore();
  if (G.role !== 'solo') {
    const on = G.role === 'host' ? !!G.guestPeer && !G.paused : G.linked && !G.offline;
    E(bx + 7, 73, 6, 6, OWN[G.me].main, 2); E(bx + 24, 73, 6 + (on ? 0 : Math.sin(T * 6)), 6, on ? OWN[1 - G.me].main : '#8a8078', 2);
    text(on ? (G.pvp ? (inv ? 'Atacás' : 'Defendés') : 'En pareja') : 'Esperando…', bx + 35, 74, 17, INK, 'left');
    if (on && !G.pvp) button(W - 52 - 76, 60, 76, 28, 'Dar 25', gift, G.chi >= 25 ? '#b5402f' : '#8a8078', 17);
    if (on && !G.pvp && G.partner && U[G.partner.k]) { ctx.save(); ctx.translate(bx + 112, 88); ctx.scale(0.3, 0.3); drawUnit(G.partner.k, T, 1 - G.me, 0, 1); ctx.restore(); }
  }
  // sellos de sistema
  const by = FS_OK ? [5, 35, 65] : [8, 52], bh = FS_OK ? 27 : 36;
  button(W - 42, by[0], 36, bh, '✕', () => leaveToMenu(), '#4a2f1c', 17);
  button(W - 42, by[1], 36, bh, '♪', () => { if (window.Snd) Snd.toggle(); }, window.Snd && Snd.on ? '#2fa07a' : '#8a8078', 18);
  if (FS_OK) button(W - 42, by[2], 36, bh, '⛶', toggleFs, '#3d6fb8', 18);
  if (G.lv === 1 && !G.placed && G.st === 'play') { const hy = 104 + Math.sin(T * 4) * 3; R(CARD_X - 4, hy, 330, 34, 6, '#f8f1dc', 2.2); P([CARD_X + 26, hy + 1, CARD_X + 36, hy - 11, CARD_X + 46, hy + 1], '#f8f1dc', 0); text(inv ? 'Tocá una tropa y después un carril' : 'Tocá una carta y después una casilla', CARD_X + 161, hy + 18, 20, INK, 'center'); }
  drawHand();
  if (G.toast) { const a = T - G.toast.t0; if (a > 2.6) G.toast = null; else { const k = clamp(Math.min(a / 0.2, (2.6 - a) / 0.3), 0, 1), w = 40 + G.toast.txt.length * 9.6; ctx.globalAlpha = k; ctx.save(); ctx.translate(W / 2, 118 - (1 - k) * 14); if (G.toast.id) { R(-w / 2 - 22, -19, w + 44, 38, 6, '#f8f1dc', 2.2); ctx.save(); ctx.translate(-w / 2 + 2, 0); ctx.scale(0.72, 0.72); spellIcon(G.toast.id, T); ctx.restore(); text(G.toast.txt, 12, 1, 20, INK, 'center'); } else { R(-w / 2, -18, w, 36, 6, '#f8f1dc', 2.2); text(G.toast.txt, 0, 1, 20, INK, 'center'); } ctx.restore(); ctx.globalAlpha = 1; } }
}
function drawHand() {
  if (G.st !== 'play') return;
  const inv = side() === 'inv';
  G.hand.forEach((cd, i) => {
    const [x, y, w, h] = handRect(i), age = T - cd.born, sel = G.spSel === i;
    const slide = age < 0.4 ? (1 - Math.pow(age / 0.4, 0.5)) * -80 : 0, pop = age < 0.6 ? 1 + Math.sin(age / 0.6 * Math.PI) * 0.12 : 1;
    ctx.save(); ctx.translate(x + w / 2 + slide + (sel ? 8 : 0), y + h / 2 + Math.sin(T * 2.2 + i * 1.7) * 1.5); ctx.rotate(Math.sin(T * 1.6 + i * 2) * 0.03 + (sel ? 0.06 : 0)); ctx.scale(pop, pop);
    if (sel) { ctx.fillStyle = 'rgba(241,198,90,' + (0.4 + Math.sin(T * 7) * 0.15) + ')'; rpath(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 9); ctx.fill(); }
    R(-w / 2, -h / 2, w, h, 5, '#f8f1dc', 2.4); R(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 3, inv ? '#ecd2c0' : '#d9e4cc', 1.2);
    R(-w / 2 + 3, -h / 2 + 3, w - 6, 9, 2, inv ? '#b5402f' : '#2fa07a', 0);
    ctx.save(); ctx.translate(0, 4); ctx.scale(Math.min(1, w / 52) * 1.05, Math.min(1, w / 52) * 1.05); spellIcon(cd.id, T); ctx.restore();
    ctx.restore();
  });
  // reloj de la próxima carta
  const n = G.hand.length; if (n < 3) { const [x, y, w] = handRect(n), k = clamp(1 - G.drawT / 20, 0, 1), cx = x + w / 2, cy = y + 30; ctx.globalAlpha = 0.85; E(cx, cy, 17, 17, '#f1e7cc', 2); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 13, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.closePath(); ctx.fillStyle = K(SEAL); ctx.fill(); ctx.globalAlpha = 1; }
}
function button(x, y, w, h, label, fn, col, size) {
  const dn = G.btnDown === label ? 2 : 0;
  ctx.fillStyle = 'rgba(20,14,8,.3)'; rpath(x + 2, y + 4, w, h, 6); ctx.fill();
  R(x, y + dn, w, h, 6, col || '#b5402f', 2.4);
  ctx.strokeStyle = 'rgba(243,236,214,.55)'; ctx.lineWidth = 1.2; rpath(x + 3.5, y + dn + 3.5, w - 7, h - 7, 3.5); ctx.stroke();
  text(label, x + w / 2, y + dn + h / 2 + 1, size || 22, PAPER, 'center');
  BTN.push({ x, y, w, h, fn, id: label });
}
function hangScroll(cx, w, h, k) { // rollo colgante que se desenrolla
  const y = 108, hh = h * k;
  ctx.fillStyle = 'rgba(20,14,8,.3)'; ctx.fillRect(cx - w / 2 + 8, y + 8, w, hh);
  R(cx - w / 2, y, w, hh, 2, '#f1e7cc', 2.4); R(cx - w / 2 + 10, y + 12, w - 20, Math.max(0, hh - 24), 2, '#f8f1dc', 1.2);
  R(cx - w / 2 - 12, y - 8, w + 24, 14, 6, '#4a2f1c', 2.4); R(cx - w / 2 - 12, y + hh - 6, w + 24, 14, 6, '#4a2f1c', 2.4);
  L([cx - 60, y - 8, cx, y - 30, cx + 60, y - 8], INK, 2);
}
function drawOverlay() {
  if (G.banner) {
    const a = T - G.banner.t0; if (a > 3) G.banner = null; else {
      const k = clamp(a < 0.35 ? a / 0.35 : a > 2.6 ? (3 - a) / 0.4 : 1, 0, 1), y = GY + GH / 2 - 20, bw = Math.min(W - 60, 240 + G.banner.txt.length * 17), x0 = W / 2 - bw / 2;
      // pincelada de tinta que se extiende
      ctx.globalAlpha = 0.9 * (a > 2.6 ? k : 1); ctx.fillStyle = INK; ctx.beginPath(); const ew = bw * (a < 0.35 ? 1 - Math.pow(1 - k, 3) : 1);
      ctx.moveTo(x0, y - 24); for (let i = 0; i <= 10; i++) ctx.lineTo(x0 + ew * i / 10, y - 30 + Math.sin(i * 2.3) * 3 - (i > 8 ? (i - 8) * -6 : 0));
      ctx.lineTo(x0 + ew + 26, y + 4); for (let i = 10; i >= 0; i--) ctx.lineTo(x0 + ew * i / 10 + (i === 10 ? 8 : 0), y + 30 + Math.sin(i * 1.7 + 1) * 3.5); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) ctx.fillRect(x0 + ew + 30 + i * 9, y - 14 + i * 9, 14 - i * 3, 2.5);
      ctx.globalAlpha = k; R(x0 - 6, y - 21, 40, 40, 5, '#b5402f', 0); ctx.font = '28px "Ma Shan Zheng","STKaiti","KaiTi",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = PAPER; ctx.fillText('龙', x0 + 14, y);
      text(G.banner.txt, W / 2 + 18, y + 1, 36, PAPER, 'center'); ctx.globalAlpha = 1;
    }
  }
  const cx = W / 2, held = G.paused || G.offline;
  if (held) {
    ctx.fillStyle = 'rgba(26,21,18,.55)'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
    hangScroll(cx, 420, 300, 1);
    text('Partida en pausa', cx, 168, 40, SEAL, 'center');
    text(G.offline ? 'Se cortó la conexión con el anfitrión.' : 'Se cortó la conexión con tu pareja.', cx, 214, 21, INK, 'center');
    text('Reintentando… la partida sigue donde quedó.', cx, 240, 21, INK, 'center');
    for (let i = 0; i < 8; i++) { const a = T * 3 + i * TAU / 8; ctx.globalAlpha = 0.15 + 0.85 * (i / 8); E(cx + Math.cos(a) * 20, 290 + Math.sin(a) * 20, 4.5, 4.5, '#1a1512', 0); } ctx.globalAlpha = 1;
    if (G.paused) button(cx - 190, 332, 220, 50, 'Seguir sin esperar', () => { G.paused = false; G.guestPeer = null; }, '#2fa07a', 21);
    button(G.paused ? cx + 50 : cx - 70, 332, 140, 50, 'Salir', () => leaveToMenu(), '#4a2f1c', 21);
    return;
  }
  if (G.st === 'play') { G.endT = 0; return; }
  if (!G.endT) G.endT = T;
  const e = clamp((T - G.endT) / 0.45, 0, 1), k = 1 - Math.pow(1 - e, 3);
  ctx.fillStyle = 'rgba(26,21,18,' + 0.55 * k + ')'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  const dw = G.st === 'win', win = G.pvp ? dw === (side() === 'def') : dw, host = G.role !== 'guest';
  if (win) { ctx.save(); ctx.translate(cx, 190); ctx.rotate(T * 0.25); ctx.globalAlpha = 0.16 * k; for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); P([0, 0, 420, -34, 420, 34], '#f1c65a', 0); } ctx.restore(); ctx.globalAlpha = 1; }
  hangScroll(cx, 470, 322, k);
  if (e < 1) return;
  const pop = 1 + Math.max(0, 0.25 - (T - G.endT - 0.45)) * 1.2;
  text(win ? '¡Victoria!' : G.pvp ? 'Derrota' : 'La muralla cayó', cx, 176, 54 * pop, win ? SEAL : INK, 'center');
  ctx.save(); ctx.translate(cx + 176, 160); ctx.rotate(-0.12); ctx.globalAlpha = 0.9; R(-20, -20, 40, 40, 5, '#b5402f', 0); ctx.font = '28px "Ma Shan Zheng","STKaiti","KaiTi",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = PAPER; ctx.fillText(win ? '胜' : '败', 0, 1); ctx.restore(); ctx.globalAlpha = 1;
  text(G.pvp ? (dw ? 'La muralla resistió los 4 minutos de asedio.' : 'Los invasores cruzaron la muralla.') : dw ? 'Nivel ' + G.lv + ' superado. Los invasores huyen al mar.' : 'Los invasores cruzaron en el nivel ' + G.lv + '.', cx, 236, 22, INK, 'center');
  if (G.role !== 'solo' && !G.pvp) text('Derribos — vos: ' + G.kills[G.me] + ' · tu pareja: ' + G.kills[1 - G.me], cx, 266, 20, INK, 'center');
  if (!host) { text('Esperando a que el anfitrión continúe…', cx, 312, 22, SEAL, 'center'); button(cx - 70, 346, 140, 48, 'Salir', () => leaveToMenu(), '#4a2f1c', 22); }
  else if (G.pvp) {
    button(cx - 212, 300, 146, 58, 'Revancha', () => startLevel(1), '#2fa07a', 23);
    button(cx - 56, 300, 172, 58, 'Cambiar lados', () => { G.hostSide = G.hostSide === 'd' ? 'i' : 'd'; startLevel(1); }, '#b5402f', 22);
    button(cx + 126, 300, 86, 58, 'Salir', () => leaveToMenu(), '#4a2f1c', 22);
  } else {
    button(cx - 196, 300, 230, 58, dw ? 'Siguiente nivel' : 'Reintentar', () => startLevel(dw ? G.lv + 1 : G.lv), '#2fa07a', 25);
    button(cx + 50, 300, 146, 58, 'Salir', () => leaveToMenu(), '#4a2f1c', 23);
  }
}

/* ───────────── Cartas de poder ───────────── */
const SP = {
  rain: { s: 'def', n: 'Lluvia de flechas', tg: 1 }, frost: { s: 'def', n: 'Viento helado', tg: 0 }, tea: { s: 'def', n: 'Té de la fortuna: +100 chi', tg: 0 },
  gong: { s: 'def', n: 'Gong del dragón', tg: 0 }, heal: { s: 'def', n: 'Bálsamo de jade', tg: 0 }, fire: { s: 'def', n: 'Fuegos artificiales', tg: 2 },
  fog: { s: 'inv', n: 'Niebla', tg: 0 }, rage: { s: 'inv', n: 'Grito de guerra', tg: 0 }, reinf: { s: 'inv', n: 'Refuerzos', tg: 0 },
  sake: { s: 'inv', n: 'Sake reparador', tg: 0 }, burn: { s: 'inv', n: 'Flechas de fuego', tg: 1 }, loot: { s: 'inv', n: 'Botín: +150 chi', tg: 0 },
};
function handTick(dt) {
  if (G.st !== 'play') return;
  if (G.hand.length >= 3) { G.drawT = 20; return; }
  G.drawT -= dt; if (G.drawT > 0) return;
  const pool = Object.keys(SP).filter(id => SP[id].s === side() && !G.hand.some(h => h.id === id));
  G.hand.push({ id: pool[Math.random() * pool.length | 0], born: T }); G.drawT = 20; sfx('card');
}
function playSpell(i, cell) {
  const cd = G.hand[i]; if (!cd || G.st !== 'play') return;
  G.hand.splice(i, 1); G.spSel = null; if (G.drawT > 20) G.drawT = 20; sfx('spell');
  if (cd.id === 'tea' || cd.id === 'loot') { G.chi += cd.id === 'tea' ? 100 : 150; G.chiB = T; G.toast = { txt: SP[cd.id].n, id: cd.id, t0: T }; return; }
  if (G.role === 'guest') { G.acts.push({ i: ++G.actId, k: 'z', z: cd.id, c: cell | 0 }); pushActs(); G.toast = { txt: SP[cd.id].n, id: cd.id, t0: T }; }
  else castSpell(cd.id, cell | 0, G.me);
}
function castSpell(id, c, o) {
  const l = clamp(c / 9 | 0, 0, 4), cx = cellX(c);
  switch (id) {
    case 'rain': for (const e of G.en) if (e.l === l) damage(e, 170, false, o); break;
    case 'frost': for (const e of G.en) e.slow = G.t + 6; break;
    case 'gong': for (const e of G.en) { e.x = Math.min(GW + 70, e.x + CW); e.stun = G.t + 2.2; } break;
    case 'heal': for (const u of G.units) if (u && u.k !== 'b') u.hp = U[u.k].hp; break;
    case 'fire': for (const e of G.en) if (Math.abs(e.l - l) <= 1 && Math.abs(e.x - cx) < CW * 1.6) damage(e, 600, false, o); break;
    case 'fog': G.fogU = G.t + 5; break;
    case 'rage': G.rageU = G.t + 6; break;
    case 'reinf': for (let i = 0; i < 5; i++) spawnEnemy('a', i); break;
    case 'sake': for (const e of G.en) e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.5); break;
    case 'burn': for (let q = 0; q < 9; q++) { const u = G.units[l * 9 + q]; if (u && u.k !== 'b') { u.hp -= 220; u.hit = T; if (u.hp <= 0) { G.units[u.c] = null; fxPoof(cellX(u.c), feetY(l) - 30); } } } break;
    default: return;
  }
  reap(); G.sp = [(G.sp ? G.sp[0] : 0) + 1, id, c, o]; fxSpell(id, c, o);
}
function fxSpell(id, c, o) {
  const l = clamp(c / 9 | 0, 0, 4), y = feetY(l), mine = o === G.me;
  G.toast = { txt: (mine ? '' : G.pvp ? 'Tu rival: ' : 'Tu pareja: ') + SP[id].n, id, t0: T };
  switch (id) {
    case 'rain': for (let i = 0; i < 26; i++) { const x = rnd(0, GW); part({ ty: 'streak', x: x + 90, y: y - rnd(200, 420), vx: -230, vy: 900, max: rnd(0.25, 0.45), s: 3, c: '#3a2a1c' }); } for (let i = 0; i < 8; i++) fxHit(rnd(40, GW - 20), y - rnd(10, 40), '#3a2a1c'); G.shake = 5; break;
    case 'frost': for (let i = 0; i < 60; i++) part({ x: rnd(GW * 0.2, GW + 60), y: rnd(GY, GY + GH), vx: rnd(-260, -120), vy: rnd(-20, 20), max: rnd(0.5, 1), s: rnd(2, 5), c: i % 2 ? '#d6f4ff' : '#ffffff' }); G.flash = 0.18; break;
    case 'gong': for (let i = 0; i < 4; i++) G.fx.push({ ty: 'ring', x: -30, y: GY + GH / 2, t: -i * 0.12, max: 0.7, s: 700, c: '#e8b63a' }); G.shake = 12; sfx('lion'); break;
    case 'heal': for (const u of G.units) if (u) for (let i = 0; i < 4; i++) part({ x: cellX(u.c) + rnd(-16, 16), y: feetY(u.c / 9 | 0) - rnd(10, 50), vy: rnd(-70, -30), max: rnd(0.5, 0.9), s: rnd(3, 5), c: '#7fe0a8' }); break;
    case 'fire': fxBoom(cellX(c), y - 30, 1.4); break;
    case 'rage': for (const e of G.en) part({ ty: 'ring', x: e.x, y: feetY(e.l) - 30, max: 0.5, s: 46, c: '#cf3b2e' }); sfx('horn'); break;
    case 'sake': for (const e of G.en) for (let i = 0; i < 3; i++) part({ x: e.x + rnd(-12, 12), y: feetY(e.l) - rnd(10, 50), vy: rnd(-70, -30), max: 0.7, s: 4, c: '#ffc4d6' }); break;
    case 'burn': for (let i = 0; i < 5; i++) { const k = G.shake; fxBoom(rnd(30, GW - 40), y - 30, 0.55); G.shake = Math.max(k, 5); } G.flash = 0; break;
    case 'fog': sfx('horn'); break;
  }
}

/* ───────────── Bucle ───────────── */
let last = 0, petalT = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000, dt = Math.min(0.05, now - last || 0.016); last = now; T = now;
  netTick(dt);
  if (G.scene !== 'play') { if (G.scene === 'menu') drawHero(); return; }
  const held = G.paused || G.offline;
  if (!held) {
  if (G.role !== 'guest') hostUpdate(dt);
  stepShared(dt, G.role !== 'guest'); handTick(dt);
  if (G.pvp && side() === 'inv' && G.st === 'play') { G.chiAcc += (5 + 28 * Math.pow(Math.min(1, G.t / DUEL), 1.3)) * dt; if (G.chiAcc >= 1) { const n = G.chiAcc | 0; G.chi += n; G.chiAcc -= n; } }
  G.mow.forEach((m, l) => { if (m.s !== 1) return; if (m.tx !== undefined && G.role === 'guest') m.x += (m.tx - m.x) * Math.min(1, dt * 10); fxDust(m.x - 50, feetY(l) - 4, 1); if (Math.random() < 0.4) part({ x: m.x - 30, y: feetY(l) - rnd(10, 50), vx: rnd(-160, -60), vy: rnd(-80, 20), g: 200, max: 0.5, s: 4, c: ['#ffd34d', '#ff4f6a', '#7fe0ff'][Math.random() * 3 | 0], ty: 'spark' }); });
  if (G.st === 'win' && Math.random() < dt * 2.2) { const k = G.shake; fxBoom(rnd(80, GW - 80), rnd(GY + 40, GY + GH - 80), rnd(0.7, 1.1)); G.shake = k; G.flash = 0; }
  }
  petalT -= dt; if (petalT <= 0) { petalT = 0.5; G.fx.push({ ty: 'petal', x: rnd(0, W), y: GY - 20, vx: rnd(-14, 4), vy: rnd(24, 44), g: 0, t: 0, max: 11, s: rnd(0, 6) }); }
  render(dt);
}
function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#d9cba6'; ctx.fillRect(0, 0, SW, SH);
  if (ROT) { ctx.translate(SW - SAFE.r, SAFE.t); ctx.rotate(Math.PI / 2); } else ctx.translate(SAFE.l, SAFE.t);
  ctx.scale(SC, SC); ctx.translate(OX, OY);
  // bordes más allá del área de juego (muescas, barras): muralla, mar, cielo y campo
  ctx.fillStyle = '#b3b984'; ctx.fillRect(-600, H - 2, W + 1200, 600); ctx.fillStyle = '#928c80'; ctx.fillRect(-600, GY - 40, 601, H + 600); ctx.fillStyle = '#8fadab'; ctx.fillRect(W - 1, GY - 2, 600, H + 600);
  ctx.save();
  if (G.shake > 0.3) { ctx.translate(rnd(-1, 1) * G.shake, rnd(-1, 1) * G.shake); G.shake *= Math.pow(0.001, dt); } else G.shake = 0;
  drawBack();
  // casilla resaltada
  const hc = cellAt(G.px, G.py);
  const sps = G.spSel != null && G.hand[G.spSel] ? SP[G.hand[G.spSel].id] : null;
  if (sps && hc >= 0 && G.st === 'play') { const r0 = hc / 9 | 0; ctx.fillStyle = 'rgba(241,198,90,.35)'; if (sps.tg === 1) { rpath(GX + 2, GY + r0 * CH + 2, GW - 4, CH - 4, 8); ctx.fill(); } else { const q0 = hc % 9; for (let r = Math.max(0, r0 - 1); r <= Math.min(4, r0 + 1); r++) for (let q = Math.max(0, q0 - 1); q <= Math.min(8, q0 + 1); q++) { rpath(GX + q * CW + 2, GY + r * CH + 2, CW - 4, CH - 4, 8); ctx.fill(); } } }
  else if (side() === 'inv') {
    if (G.sel && hc >= 0 && G.st === 'play') { const y = GY + (hc / 9 | 0) * CH; ctx.fillStyle = 'rgba(226,65,47,.25)'; rpath(GX + 2, y + 2, GW - 4, CH - 4, 8); ctx.fill(); P([GX + GW - 20, y + 22, GX + GW - 50, y + CH / 2, GX + GW - 20, y + CH - 22], '#fff3b0', 2.5); }
  } else if (G.sel && hc >= 0 && G.st === 'play') {
    const x = GX + (hc % 9) * CW, y = GY + (hc / 9 | 0) * CH, bad = G.sel === 'x' ? !G.units[hc] : !!G.units[hc];
    ctx.fillStyle = bad ? 'rgba(220,60,40,.28)' : 'rgba(255,255,255,.32)'; rpath(x + 2, y + 2, CW - 4, CH - 4, 8); ctx.fill();
    if (!bad && G.sel !== 'x') { ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(x + CW / 2, feetY(hc / 9 | 0)); drawUnit(G.sel, 1, G.me, 0, G.sel === 'p' ? 1 : 0); ctx.restore(); }
  }
  if (!G.pvp && G.partner && G.partner.c >= 0 && G.partner.c < 45 && G.st === 'play') {
    const pc = G.partner.c, x = GX + (pc % 9) * CW, y = GY + (pc / 9 | 0) * CH, o = 1 - G.me;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -T * 30; ctx.strokeStyle = OWN[o].main; ctx.lineWidth = 4; rpath(x + 4, y + 4, CW - 8, CH - 8, 8); ctx.stroke(); ctx.setLineDash([]);
    if (U[G.partner.k] && !G.units[pc]) { ctx.save(); ctx.globalAlpha = 0.4; ctx.translate(x + CW / 2, feetY(pc / 9 | 0)); drawUnit(G.partner.k, 1, o, 0, G.partner.k === 'p' ? 1 : 0); ctx.restore(); }
  }
  for (let r = 0; r < ROWS; r++) {
    const m = G.mow[r];
    if (m && m.s < 2) { ctx.save(); ctx.translate(GX + m.x, feetY(r)); ctx.scale(0.82, 0.82); dLion(T + r, m.s === 1); ctx.restore(); }
    for (let c = 0; c < COLS; c++) { const u = G.units[r * 9 + c]; if (u) drawUnitAt(u); }
    const row = G.en.filter(e => e.l === r).sort((a, b) => b.x - a.x);
    for (const e of row) drawEnemyAt(e);
    for (const p of G.pr) if (p.l === r) drawProj(p);
  }
  for (const c of G.coins) {
    const y = coinY(c), age = G.role === 'guest' ? T - c.born : G.t - c.bt;
    if (age > 9.5 && Math.sin(T * 18) > 0) continue;
    ctx.save(); ctx.translate(GX + c.x, y); const p = 1 + Math.sin(T * 5 + c.id) * 0.06; ctx.scale(p, p); dCoin(T + c.id); ctx.restore();
  }
  drawFx(dt);
  ctx.restore();
  if (G.pg > 20) { ctx.fillStyle = 'rgba(255,105,40,' + ((G.pg - 20) / 80 * 0.13).toFixed(3) + ')'; ctx.fillRect(-OX, -OY, W + OX * 2, H + OY * 2); }
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,244,210,' + Math.min(0.7, G.flash * 2.4) + ')'; ctx.fillRect(-OX, -OY, W + OX * 2, H + OY * 2); G.flash -= dt; }
  if (G.fog) { for (let i = 0; i < 9; i++) { const x = GX + ((i * 97 + T * 22) % (GW * 0.62)), y = GY + 30 + (i * 53) % (GH - 40); ctx.globalAlpha = 0.5; ctx.fillStyle = '#e9e4d8'; ctx.beginPath(); ctx.ellipse(x, y, 90, 26, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  drawPaper();
  drawHud(dt);
  if (G.drag && G.sel && G.sel !== 'x' && side() === 'def' && cellAt(G.px, G.py) < 0) { ctx.save(); ctx.globalAlpha = 0.7; ctx.translate(G.px, G.py + 24); ctx.scale(0.8, 0.8); drawUnit(G.sel, 1, G.me, 0, G.sel === 'p' ? 1 : 0); ctx.restore(); }
  drawOverlay();
}

/* ───────────── Entrada ───────────── */
function toL(ev) {
  const r = cv.getBoundingClientRect(), sx = ev.clientX - r.left, sy = ev.clientY - r.top;
  return ROT ? [(sy - SAFE.t) / SC - OX, (SW - SAFE.r - sx) / SC - OY] : [(sx - SAFE.l) / SC - OX, (sy - SAFE.t) / SC - OY];
}
function cellAt(x, y) {
  const c = Math.floor((x - GX) / CW), r = Math.floor((y - GY) / CH);
  return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * 9 + c : -1;
}
function grabCoins(x, y) {
  if (side() === 'inv') return false;
  for (let i = G.coins.length - 1; i >= 0; i--) { const c = G.coins[i]; if (Math.hypot(GX + c.x - x, coinY(c) - y) < 36) { collect(c); return true; } }
  return false;
}
cv.addEventListener('pointerdown', ev => {
  ev.preventDefault(); audioKick();
  const [x, y] = toL(ev); G.px = x; G.py = y; G.down = true; G.drag = null;
  G.btnDown = null;
  for (const b of BTN) if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 3 && y <= b.y + b.h + 3) { G.btnDown = b.id; sfx('click'); return; }
  if (G.st !== 'play' || G.paused || G.offline) return;
  for (let i = 0; i < G.hand.length; i++) { const [hx, hy, hw, hh] = handRect(i); if (x >= hx - 4 && x <= hx + hw + 8 && y >= hy - 3 && y <= hy + hh + 3) { const sp = SP[G.hand[i].id]; sfx('click'); if (!sp.tg) playSpell(i, 0); else { G.spSel = G.spSel === i ? null : i; G.sel = null; if (G.spSel != null) G.toast = { txt: sp.n + (sp.tg === 1 ? ': tocá un carril' : ': tocá una casilla'), id: G.hand[i].id, t0: T }; } return; } }
  if (G.spSel != null) { const c = cellAt(x, y); if (c >= 0) playSpell(G.spSel, c); else G.spSel = null; return; }
  if (grabCoins(x, y)) return;
  for (let i = 0; i < 8; i++) {
    const [cx, cy, cw, ch] = cardRect(i);
    if (x >= cx && x <= cx + cw && y >= cy && y <= cy + ch + 6) {
      if (side() === 'inv') { if (i >= ICARDS.length) continue; const ek = ICARDS[i]; G.tap['e' + ek] = T; if (!canSend(ek)) { sfx('deny'); G.sel = null; return; } G.sel = G.sel === ek ? null : ek; sfx('click'); return; }
      const k = i === 7 ? 'x' : ORDER[i];
      G.tap[k] = T; if (k !== 'x' && !canUse(k)) { sfx('deny'); G.sel = null; return; }
      G.sel = G.sel === k ? null : k; G.drag = { x, y, k }; sfx('click'); return;
    }
  }
  const cell = cellAt(x, y);
  if (cell >= 0 && G.sel && side() === 'inv') { doSend(G.sel, cell / 9 | 0); return; }
  if (cell >= 0 && !G.sel && G.role !== 'solo' && !G.pvp) { const sx0 = x, sy0 = y; clearTimeout(G.pingTO); G.pingTO = setTimeout(() => { if (G.down && Math.hypot(G.px - sx0, G.py - sy0) < 14) sendPing(sx0, sy0); }, 420); }
  if (cell >= 0 && G.sel) { if (G.sel === 'x') { doShovel(cell); G.sel = null; } else if (doPlace(cell, G.sel)) G.sel = null; }
});
cv.addEventListener('pointermove', ev => { const [x, y] = toL(ev); G.px = x; G.py = y; if (G.down && G.st === 'play' && !G.drag) grabCoins(x, y); });
function pointerEnd(ev) {
  const [x, y] = toL(ev); G.down = false; audioKick(); clearTimeout(G.pingTO);
  if (G.btnDown) { const id = G.btnDown; G.btnDown = null; const b = BTN.find(b => b.id === id && x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8); if (b && ev.type === 'pointerup') b.fn(); return; }
  if (G.drag) {
    const cell = cellAt(x, y);
    if (cell >= 0 && Math.hypot(x - G.drag.x, y - G.drag.y) > 24) { G.sel = G.drag.k; if (G.sel === 'x') doShovel(cell); else doPlace(cell, G.sel); G.sel = null; }
    G.drag = null;
  }
  if (ev.pointerType !== 'mouse') { G.px = -99; G.py = -99; }
}
cv.addEventListener('pointerup', pointerEnd); cv.addEventListener('pointercancel', pointerEnd);
addEventListener('resize', resize);

/* ───────────── Audio (se completa en audio.js) ───────────── */
function sfx(n) { if (window.Snd) Snd.play(n); }
function audioKick() { if (window.Snd) Snd.kick(); }

/* ───────────── Menú y salas ───────────── */
const $ = id => document.getElementById(id);
function setScene(s) {
  G.scene = s;
  $('menu').hidden = s !== 'menu'; $('lobby').hidden = !(s === 'lobby' || s === 'wait'); cv.style.visibility = s === 'play' ? 'visible' : 'hidden';
  if (s === 'lobby') { $('lobbyTitle').textContent = 'Partida creada'; $('lobbyCode').textContent = G.code; $('lobbyHelp').textContent = (Net.kind === 'peer' ? 'Pasale a tu pareja el enlace de abajo, o decile el código para que lo escriba en «Unirse».' : 'Tu pareja tiene que abrir este mismo enlace y tocar «Unirse» en tu partida.') + ' En juego: mantené apretada una casilla para marcarla, y usá «Dar 25» para pasarle chi.'; $('btnStart').hidden = false; }
  $('modes').hidden = s !== 'lobby';
  const share = s === 'lobby' && Net.kind === 'peer'; $('shareRow').hidden = !share; if (share) $('shareUrl').textContent = shareUrl();
  if (s === 'wait') { $('lobbyTitle').textContent = 'Te uniste a la partida'; $('lobbyCode').textContent = G.code; $('lobbyHelp').textContent = 'Esperando a que el anfitrión empiece…'; $('btnStart').hidden = true; }
  if (s === 'play') resize();
}
function leaveToMenu(msg) {
  if (G.role !== 'solo') Net.set({ g: null, r: null, gp: null, st: null, s: null, a: null, h: null, pn: null });
  G.role = 'solo'; G.guestPeer = null; G.linked = false; G.code = ''; G.me = 0; G.pvp = false; G.sel = null; G.paused = false; G.offline = false;
  $('menuMsg').textContent = msg || ''; setScene('menu');
}
$('btnSolo').onclick = () => { audioKick(); G.role = 'solo'; G.me = 0; G.pvp = false; startLevel(1); setScene('play'); };
$('btnHost').onclick = () => {
  audioKick(); if (!Net.ok) return;
  G.role = 'host'; G.me = 0; G.guestPeer = null; G.lastAct = 0; G.gf = 0; G.partner = null;
  G.code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');
  Net.set({ g: G.code, r: 'h', gp: null, st: 'lobby', s: null, a: null }); setScene('lobby');
};
$('btnStart').onclick = () => { audioKick(); G.pvp = G.mode !== 'coop'; G.hostSide = G.mode === 'atk' ? 'i' : 'd'; startLevel(1); setScene('play'); };
function setMode(m) { G.mode = m; for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', b.dataset.m === m ? 'true' : 'false'); }
for (const b of document.querySelectorAll('#modes button')) b.onclick = () => setMode(b.dataset.m);
setMode('coop');
$('btnCancel').onclick = () => leaveToMenu();
function shareUrl() { return location.origin + location.pathname + '#' + G.code; }
$('btnCopy').onclick = async () => {
  const url = shareUrl();
  try { if (navigator.share) { await navigator.share({ title: 'Muralla del Dragón', url }); return; } } catch (e) {}
  try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = '¡Copiado!'; setTimeout(() => $('btnCopy').textContent = 'Compartir enlace', 1500); } catch (e) {}
};
$('btnJoin').onclick = () => { const c = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) joinGame(c); else $('menuMsg').textContent = 'El código tiene 4 letras.'; };
let autoJoin = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
if (autoJoin) $('codeIn').value = autoJoin;
function joinGame(code) {
  audioKick(); G.role = 'guest'; G.me = 1; G.code = code; G.hostSeen = T; G.joinT = T; G.q = -1; G.ep = -1; G.linked = false; G.acts = []; G.st = 'play'; G.fresh = true; G.partner = null; G.everSeen = false; G.pvp = false; G.offline = false; G.paused = false;
  G.mow = [0, 1, 2, 3, 4].map(() => ({ s: 0, x: -44 }));
  Net.set({ g: code, r: 'g', a: [], gp: null, st: null, s: null }); setScene('wait');
}
let listSig = '';
setInterval(() => {
  const st = $('netState');
  st.textContent = Net.state === 'ready' ? 'Multijugador listo' : Net.state === 'connecting' ? 'Conectando multijugador…' : 'Multijugador no disponible en esta vista';
  st.dataset.s = Net.state; $('btnHost').disabled = !Net.ok;
  const pm = Net.kind === 'peer'; $('joinCode').hidden = !pm; if (pm) { $('noGames').hidden = true; $('listTitle').textContent = 'Unirse a una partida'; }
  if (pm && autoJoin && G.scene === 'menu') { const c = autoJoin; autoJoin = ''; try { history.replaceState(null, '', location.pathname); } catch (e) {} joinGame(c); return; }
  if (G.role === 'host' && Net.err && G.scene === 'lobby') return leaveToMenu(Net.err);
  if (G.scene === 'menu' && !pm) {
    const hosts = Net.peers().filter(p => !p.me && p.p.r === 'h' && p.p.g && !p.p.gp);
    const sig = hosts.map(h => h.p.g + h.p.st).join('|');
    if (sig !== listSig) {
      listSig = sig; const box = $('games'); box.textContent = '';
      for (const h of hosts) {
        const code = String(h.p.g).slice(0, 8), row = document.createElement('div'); row.className = 'game';
        const sp = document.createElement('span'); sp.textContent = 'Partida ' + code + (h.p.st === 'lobby' ? ' · en sala' : ' · en juego');
        const b = document.createElement('button'); b.className = 'btn jade'; b.textContent = 'Unirse'; b.onclick = () => joinGame(code);
        row.append(sp, b); box.append(row);
      }
      $('noGames').hidden = hosts.length > 0;
    }
  }
  if (G.scene === 'lobby') $('lobbyPeer').textContent = G.guestPeer ? 'Jugador 2: ¡conectado! Ya pueden empezar.' : 'Jugador 2: esperando…';
  if (G.scene === 'wait') $('lobbyPeer').textContent = G.linked ? 'Conectado con el anfitrión.' : 'Conectando…';
}, 400);

const heroC = $('hero'); let heroX = null;
function drawHero() { // friso animado del menú: defensores contra invasores
  const w = heroC.clientWidth, h = heroC.clientHeight; if (!w) return;
  const d = Math.min(2, devicePixelRatio || 1);
  if (heroC.width !== Math.round(w * d)) { heroC.width = Math.round(w * d); heroC.height = Math.round(h * d); heroX = heroC.getContext('2d'); }
  const keep = ctx; ctx = heroX; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
  const s = h / 100, base = h - 6, cyc = T % 6, sh = k => Math.max(0, 1 - ((T * 1.3 + k) % 1.6) * 4);
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#1a1512'; ctx.fillRect(0, base, w, 1.5); ctx.globalAlpha = 1;
  const put = (x, f) => { ctx.save(); ctx.translate(x, base); ctx.scale(s, s); f(); ctx.restore(); };
  put(w * 0.07, () => dTea(T, 0, 0)); put(w * 0.2, () => dArcher(T, 0, sh(0))); put(w * 0.34, () => dJade(T, 1, sh(0.6))); put(w * 0.47, () => dPanda(T, 0, 0, 1));
  const bx = w * 0.2 + ((T * 1.3) % 1.6) / 1.6 * w * 0.5; if (bx < w * 0.6) { ctx.save(); ctx.translate(bx + 30 * s, base - 36 * s); ctx.scale(s, s); L([-16, 0, 4, 0], '#5a3a1c', 3); P([2, -4, 12, 0, 2, 4], '#e6ebf0', 1.5); ctx.restore(); }
  const ex = [['a', 0.66], ['n', 0.76], ['s', 0.86], ['u', 0.97]];
  for (const [k, f] of ex) put(w * f + Math.sin(cyc + f * 9) * 3, () => { ctx.scale(-(k === 'u' ? 0.8 : 1), k === 'u' ? 0.8 : 1); drawEnemy(k, T * 4, 0, false); });
  ctx = keep;
}
$('btnFs').hidden = !FS_OK; $('btnFs').onclick = toggleFs;
if (!FS_OK) $('fsTip').textContent = 'Se juega con el teléfono de costado. En iPhone, para pantalla completa: Compartir → «Agregar a inicio» y abrilo desde ese ícono.';
resize(); setScene('menu'); Net.init();
if (document.fonts && document.fonts.load) { document.fonts.load('20px "Caveat Brush"'); document.fonts.load('20px "Ma Shan Zheng"', '龙胜败').then(() => { if (G.scene === 'play') buildBg(); }).catch(() => {}); }
addEventListener('orientationchange', () => setTimeout(resize, 250)); document.addEventListener('fullscreenchange', () => setTimeout(resize, 150));
requestAnimationFrame(frame);
