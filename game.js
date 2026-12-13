/* Muralla del Dragón — simulación, render, entrada y sincronización cooperativa. */
'use strict';
const cv = document.getElementById('cv');
ctx = cv.getContext('2d');
const COLS = 9, ROWS = 5, CW = 88, CH = 84, GW = COLS * CW, GH = ROWS * CH, GY = 104, H = 540;
let W = 960, SC = 1, ROT = false, OX = 0, OY = 0, GX = 118, DPR = 1, SW = 0, SH = 0, T = 0, bg = null;
const FONT = '"Lilita One","Trebuchet MS",sans-serif';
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
const START_CHI = 150;

const G = {
  scene: 'menu', role: 'solo', me: 0, code: '', st: 'play', lv: 1, ep: 0, t: 0,
  units: new Array(45).fill(null), en: [], pr: [], fx: [], coins: [], mow: [],
  chi: START_CHI, cds: {}, sel: null, sched: [], total: 1, spawned: 0, wave: 0, waves: 0, waveT: [], bw: 0,
  banner: null, nextId: 1, skyT: 6, lastAct: 0, guestPeer: null, guestSeen: 0, acts: [], actId: 0,
  taken: new Set(), partner: null, pnSeen: 0, myPing: null, pingN: 0, gf: 0, gfSeen: 0, kills: [0, 0], fresh: false, rdy: {}, flash: 0, placed: false, hostSeen: 0, q: 0, shake: 0, linked: false, px: -99, py: -99, down: false, drag: null, pg: 0,
};
const feetY = r => GY + r * CH + CH * 0.84;
const cellX = c => (c % 9) * CW + CW / 2;

/* ───────────── Nivel y oleadas (anfitrión / solo) ───────────── */
function resetLocal() { G.rdy = {}; G.chi = START_CHI; G.cds = {}; G.sel = null; G.taken.clear(); G.acts = []; G.fx = []; G.pr = []; G.banner = null; }
function startLevel(lv) {
  G.lv = lv; G.ep++; G.st = 'play'; G.t = 0; G.units.fill(null); G.en = []; G.coins = [];
  G.mow = [0, 1, 2, 3, 4].map(() => ({ s: 0, x: -44 })); G.skyT = 5; G.bw = 0; G.wave = 0; G.spawned = 0; G.kills = [0, 0];
  resetLocal(); genWaves();
  G.banner = { txt: 'Nivel ' + lv + ' — ¡Defendé la muralla!', t0: T };
}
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
  G.pg = Math.round(100 * G.spawned / G.total);
  // monedas del cielo
  G.skyT -= dt * (G.guestPeer ? 1.6 : 1);
  if (G.skyT <= 0) { G.skyT = rnd(7, 10); addCoin(rnd(60, GW - 60), rnd(GY + 60, GY + GH - 50), 0); }
  G.coins = G.coins.filter(c => G.t - c.bt < 12);
  // enemigos
  for (const e of G.en) {
    const d = EN[e.k], slow = G.t < e.slow, f = slow ? 0.5 : 1;
    e.fl = (slow ? 2 : 0);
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
  // leones
  for (let l = 0; l < 5; l++) {
    const m = G.mow[l]; if (m.s !== 1) continue;
    m.x += 540 * dt;
    for (const e of G.en) if (e.l === l && Math.abs(e.x - m.x) < 52) e.hp = -1;
    if (m.x > GW + 140) m.s = 2;
  }
  reap();
  if (!G.sched.length && !G.en.length) { G.st = 'win'; sfx('win'); }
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
        if (u.t > 0) break;
        let tgt = false; for (const e of G.en) if (e.l === r && e.x > ux - 10 && e.x < GW + 30) { tgt = true; break; }
        if (tgt) { u.t = d.rate; u.sh = 1; G.pr.push({ k: u.k, x: ux + 34, x0: ux + 34, l: r, dmg: d.dmg, o: u.o }); fxMuzzle(u.k, ux, feetY(r)); sfx(u.k === 'r' ? 'rocket' : u.k === 'd' ? 'ice' : 'shoot'); } else u.t = 0;
        break;
      }
      case 'm': {
        if (u.t > 0) break; let any = false;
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
function fxPoof(x, y) { for (let i = 0; i < 9; i++) part({ x: x + rnd(-14, 14), y: y + rnd(-14, 18), vx: rnd(-40, 40), vy: rnd(-60, -10), max: rnd(0.4, 0.7), s: rnd(7, 13), c: '#efe6d2', ty: 'smoke' }); }
function fxPlace(x, y) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; part({ x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 6, vx: Math.cos(a) * 60, vy: -30 + Math.sin(a) * 14, max: 0.4, s: 7, c: '#d8c79a', ty: 'smoke' }); } }
function fxBoom(x, y, s) {
  G.shake = Math.max(G.shake, 9 * s); sfx('boom'); if (s > 1) G.flash = 0.3;
  part({ ty: 'flash', x, y, max: 0.22, s: 120 * s }); part({ ty: 'ring', x, y, max: 0.4, s: 150 * s, c: '#fff1c0' });
  for (let i = 0; i < 22 * s; i++) { const a = rnd(0, TAU), v = rnd(80, 380) * s; part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, max: rnd(0.35, 0.8), s: rnd(3, 6), c: ['#ffd34d', '#ff7a3a', '#ff4f6a', '#7fe0ff', '#ffffff'][i % 5], ty: 'spark' }); }
  for (let i = 0; i < 7 * s; i++) part({ x: x + rnd(-30, 30) * s, y: y + rnd(-25, 25) * s, vx: rnd(-30, 30), vy: rnd(-50, -15), max: rnd(0.6, 1.1), s: rnd(12, 22) * s, c: '#5b5148', ty: 'smoke' });
}
function fxCorpse(e) { G.fx.push({ ty: 'corpse', k: e.k, l: e.l, x: e.x, ph: e.ph, t: 0, max: 0.75 }); fxPoof(e.x, feetY(e.l) - 30); sfx('die'); }
function fxMuzzle(k, x, y) {
  if (k === 'a') part({ ty: 'ring', x: x + 40, y: y - 36, max: 0.12, s: 12, c: '#fff6d0' });
  else if (k === 'd') for (let i = 0; i < 5; i++) part({ x: x + 40, y: y - 60, vx: rnd(40, 130), vy: rnd(-40, 40), max: rnd(0.2, 0.45), s: rnd(3, 6), c: i % 2 ? '#d6f4ff' : '#ffffff' });
  else for (let i = 0; i < 6; i++) part({ x: x - 26, y: y - 26, vx: rnd(-120, -30), vy: rnd(-40, 10), max: rnd(0.35, 0.6), s: rnd(7, 12), c: '#d9d2c4', ty: 'smoke' });
}
function fxSplash(x, l) { const y = feetY(l); part({ ty: 'ring', x, y: y - 6, max: 0.5, s: 34, c: '#e8fbff' }); for (let i = 0; i < 7; i++) part({ x: x + rnd(-12, 12), y: y - 6, vx: rnd(-60, 60), vy: rnd(-190, -80), g: 520, max: rnd(0.35, 0.6), s: rnd(3, 5), c: '#d8f6f4' }); }
function fxDust(x, y, n) { for (let i = 0; i < n; i++) part({ x: x + rnd(-10, 10), y, vx: rnd(-40, 40), vy: rnd(-30, -5), max: rnd(0.3, 0.55), s: rnd(5, 9), c: '#d8c79a', ty: 'smoke' }); }
function fxText(x, y, txt, c) { G.fx.push({ ty: 'txt', x, y, vy: -46, vx: 0, g: 0, t: 0, max: 0.9, txt, c: c || '#fff3b0' }); }

/* ───────────── Acciones del jugador ───────────── */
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
  for (const e of G.en) { if (en.length >= 70) break; en.push(e.id.toString(36) + ':' + e.k + e.l + e.fl + ':' + Math.round(e.x) + ':' + Math.max(1, Math.round(e.hp))); }
  for (const c of G.coins) co.push(c.id.toString(36) + ':' + Math.round(c.x) + ':' + Math.round(c.y) + ':' + c.src);
  return { q: ++G.q, e: G.ep, st: G.st, lv: G.lv, w: G.wave, n: G.waves, pg: G.pg, bw: G.bw, u: u.join(','), en: en.join(';'), c: co.join(';'), m: G.mow.map(m => m.s === 0 ? -1 : m.s === 2 ? -2 : Math.round(m.x)), ak: G.lastAct, gf: G.gf, kl: G.kills };
}
function applySnap(s) {
  G.q = s.q;
  if (s.e !== G.ep) { G.ep = s.e; G.units.fill(null); G.en = []; G.coins = []; resetLocal(); G.bw = s.bw; G.banner = { txt: 'Nivel ' + s.lv + ' — ¡Defendé la muralla!', t0: T }; }
  if (s.st !== G.st) { if (s.st === 'win') sfx('win'); if (s.st === 'lose') sfx('lose'); }
  if (G.fresh) { G.fresh = false; G.gfSeen = s.gf; }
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
    const p = t.split(':'), id = parseInt(p[0], 36), k = p[1][0], l = +p[1][1], fl = +p[1][2], x = +p[2], hp = +p[3];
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
function myHover() { const c = cellAt(G.px, G.py); return G.sel ? [c, G.sel] : null; }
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
    const g = ps.find(p => !p.me && p.p.g === G.code && p.p.r === 'g' && (!G.guestPeer || p.id === G.guestPeer));
    if (g) {
      if (G.guestPeer !== g.id) { G.guestPeer = g.id; G.lastAct = 0; if (G.scene === 'play') fxText(GW / 2, GY + 40, '¡Tu pareja se unió!', '#bff5d8'); }
      G.guestSeen = T; readPartner(g.p);
      const acts = g.p.a;
      if (Array.isArray(acts)) for (const a of acts) {
        if (!a || a.i <= G.lastAct) continue; G.lastAct = a.i;
        if (G.scene !== 'play' || G.st !== 'play') continue;
        if (a.k === 'p' && U[a.u] && a.c >= 0 && a.c < 45 && !G.units[a.c]) { const u = G.units[a.c] = mkUnit(a.c, a.u, 1); if (a.u === 'b') u.t = U.b.rate; fxPlace(cellX(a.c), feetY(a.c / 9 | 0) - 4); sfx('place'); }
        else if (a.k === 'x' && G.units[a.c]) { G.units[a.c] = null; fxPoof(cellX(a.c), feetY(a.c / 9 | 0) - 30); }
        else if (a.k === 'g') { G.chi += 25; G.chiB = T; fxText(GW / 2, GY + 50, '+25 chi de tu pareja', '#bff5d8'); sfx('coin'); }
        else if (a.k === 'c') { const i = G.coins.findIndex(c => c.id === a.c); if (i >= 0) { const c = G.coins[i]; G.fx.push({ ty: 'fly', x: c.x, y: coinY(c), t: 0, max: 0.45, p2: 1 }); G.coins.splice(i, 1); } }
      }
    } else if (G.guestPeer && T - G.guestSeen > 5) { G.guestPeer = null; G.partner = null; if (G.scene === 'play') fxText(GW / 2, GY + 40, 'Tu pareja se desconectó', '#ffc9b8'); }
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
      G.hostSeen = T; G.everSeen = true; const my = Net.myId();
      G.linked = h.p.gp === my;
      if (h.p.gp && h.p.gp !== my && T - G.joinT > 3) return leaveToMenu('Esa partida ya está completa.');
      if (G.linked && h.p.s && h.p.s.q !== G.q) { applySnap(h.p.s); if (G.scene !== 'play') setScene('play'); }
      if (G.linked && !h.p.s && G.scene === 'play') setScene('wait');
      readPartner(h.p);
      netT -= dt; if (netT <= 0 && G.scene === 'play') { netT = 0.12; const hv = myHover(), sig = JSON.stringify(hv) + G.pingN; if (sig !== G.hvSig) { G.hvSig = sig; Net.set({ h: hv, pn: G.myPing }); } }
    } else if (Net.err) leaveToMenu(Net.err);
    else if (T - G.hostSeen > (G.everSeen ? 6 : 25)) leaveToMenu(G.everSeen ? 'Se perdió la conexión con el anfitrión.' : 'No se pudo conectar con esa partida.');
  }
}

/* ───────────── Fondo ───────────── */
function resize() {
  SW = innerWidth; SH = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  ROT = SH > SW;
  const LW = ROT ? SH : SW, LH = ROT ? SW : SH;
  SC = LH / H; W = LW / SC; OX = OY = 0;
  if (W < 960) { SC = LW / 960; W = 960; OY = (LH / SC - H) / 2; }
  if (W > 1240) { OX = (W - 1240) / 2; W = 1240; }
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
  // cielo
  let g = c.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, '#49a6c4'); g.addColorStop(0.65, '#bfe3d0'); g.addColorStop(1, '#fde6b0');
  c.fillStyle = g; c.fillRect(0, 0, W, GY + 4);
  c.globalAlpha = 0.35; E(W * 0.84, 44, 50, 50, '#fff4cf', 0); c.globalAlpha = 1; E(W * 0.84, 44, 30, 30, '#f2674f', 0);
  // montañas kársticas
  const peak = (x, w, h, col) => { c.beginPath(); c.moveTo(x - w, GY); c.bezierCurveTo(x - w * 0.6, GY - h * 1.2, x + w * 0.4, GY - h * 1.3, x + w, GY); c.fillStyle = col; c.fill(); };
  for (let x = -20; x < W + 60; x += 58) peak(x + rr() * 30, 34 + rr() * 22, 38 + rr() * 44, '#a5cfc7');
  for (let x = 10; x < W + 60; x += 84) peak(x + rr() * 40, 40 + rr() * 26, 26 + rr() * 34, '#73ab9b');
  c.globalAlpha = 0.5; c.fillStyle = '#ffffff'; for (let x = 0; x < W; x += 130) { c.beginPath(); c.ellipse(x + rr() * 80, GY - 12 - rr() * 14, 60, 7, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
  // pagoda lejana
  const px = W * 0.66;
  for (let i = 0; i < 4; i++) { const w = 26 - i * 4.5, y = GY - 14 - i * 15; R(px - w * 0.6, y - 10, w * 1.2, 11, 1, '#c8553f', 1.5); P([px - w - 6, y - 9, px, y - 17, px + w + 6, y - 9, px + w, y - 12, px - w, y - 12], '#2f5d62', 1.5); }
  L([px, GY - 76, px, GY - 90], '#e9b949', 2.5);
  // suelo
  c.fillStyle = '#6aad4c'; c.fillRect(0, GY - 2, W, H - GY + 2);
  const gr = GX + GW;
  // playa y mar
  if (W - gr > 20) {
    c.beginPath(); c.moveTo(gr + 6, GY - 2); for (let y = GY; y <= H; y += 20) c.lineTo(gr + 8 + Math.sin(y * 0.07) * 6, y); c.lineTo(W, H); c.lineTo(W, GY - 2); c.closePath(); c.fillStyle = '#ecd9a0'; c.fill();
    for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#d9c184' : '#f7ebc0'; c.fillRect(gr + 16 + rr() * (W - gr), GY + rr() * GH + 10, 3, 2); }
    if (W - gr > 70) {
      c.beginPath(); c.moveTo(gr + 64, GY - 2); for (let y = GY; y <= H; y += 16) c.lineTo(gr + 64 + Math.sin(y * 0.05 + 1) * 10, y); c.lineTo(W, H); c.lineTo(W, GY - 2); c.closePath();
      g = c.createLinearGradient(gr + 60, 0, W, 0); g.addColorStop(0, '#6fd0d6'); g.addColorStop(1, '#2f8fb0'); c.fillStyle = g; c.fill();
    }
  }
  // parcelas
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    c.fillStyle = (r + q) % 2 ? '#86c95f' : '#78bc54'; rpath(GX + q * CW + 1, GY + r * CH + 1, CW - 2, CH - 2, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.07)'; rpath(GX + q * CW + 4, GY + r * CH + 4, CW - 8, CH * 0.4, 6); c.fill();
  }
  for (let i = 0; i < 150; i++) {
    const x = GX + rr() * GW, y = GY + 8 + rr() * (GH - 12), t = rr();
    if (t < 0.75) { L([x, y, x - 2, y - 6], '#4f9a3c', 1.6); L([x + 3, y, x + 5, y - 5], '#4f9a3c', 1.6); }
    else if (t < 0.9) { E(x, y, 2.6, 2.6, '#fff6f0', 0); E(x, y, 1, 1, '#f4c430', 0); }
    else E(x, y, 2.6, 2.6, '#f7a8c4', 0);
  }
  // sendero frente a la muralla
  c.fillStyle = '#c9b78d'; c.fillRect(GX - 66, GY - 2, 62, H);
  for (let i = 0; i < 40; i++) E(GX - 62 + rr() * 54, GY + rr() * GH, 4 + rr() * 4, 2.5 + rr() * 2, '#b3a078', 0);
  // muralla
  const wr = GX - 64;
  R(-12, GY - 40, wr + 12, H, 0, '#a59c8f');
  for (let y = GY - 26, i = 0; y < H; y += 15, i++) { L([0, y, wr, y], '#8b8377', 1.3); for (let x = (i % 2) * 13 - 4; x < wr; x += 26) L([x, y, x, y + 15], '#8b8377', 1.3); }
  c.fillStyle = 'rgba(40,30,20,.18)'; c.fillRect(wr - 10, GY - 40, 10, H);
  for (let y = GY - 40; y < H; y += 34) R(wr - 20, y, 24, 22, 2, '#b9b0a2');
  R(-12, GY - 48, wr + 16, 12, 2, '#7e766b');
  // estandartes por carril
  for (let r = 0; r < ROWS; r++) {
    const y = GY + r * CH + 14, x = Math.max(10, wr - 58);
    if (wr > 46) { L([x - 3, y, x + 27, y], '#3a2a1c', 3); P([x, y, x + 24, y, x + 24, y + 40, x + 12, y + 32, x, y + 40], r % 2 ? '#cf3b2e' : '#2fa07a', 2); E(x + 12, y + 16, 6, 6, '#f1c65a', 1.5); R(x + 9.5, y + 13.5, 5, 5, 0, r % 2 ? '#cf3b2e' : '#2fa07a', 0); }
  }
  // torre de la puerta (techo curvo)
  const tw = Math.max(70, wr + 6);
  R(6, 46, tw - 22, GY - 86, 2, '#b8322a'); R(12, 54, 10, GY - 100, 1, '#7d1d19', 1.5); R(tw - 38, 54, 10, GY - 100, 1, '#7d1d19', 1.5);
  c.beginPath(); c.moveTo(-14, 50); c.quadraticCurveTo(tw * 0.25, 44, tw * 0.5 - 6, 14); c.quadraticCurveTo(tw * 0.75, 44, tw + 8, 40); c.quadraticCurveTo(tw - 4, 52, tw - 14, 54); c.lineTo(-14, 54); c.closePath();
  c.fillStyle = '#2f5d62'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  for (let x = 4; x < tw - 12; x += 11) L([x, 52, tw * 0.5 - 6 + (x - tw * 0.5) * 0.25, 24], '#234a4e', 1.3);
  E(tw * 0.5 - 6, 13, 4, 4, '#f1c65a', 2);
  ctx = keep;
}
const CLOUDS = [0, 1, 2, 3].map(i => ({ x: i * 330 + 60, y: 14 + (i * 37) % 40, s: 0.7 + (i % 3) * 0.25, v: 5 + i * 2 }));
function drawBack() {
  ctx.drawImage(bg, 0, 0, W, H);
  // nubes
  for (const c of CLOUDS) {
    const x = (c.x + T * c.v) % (W + 240) - 120;
    ctx.globalAlpha = 0.85; E(x, c.y + 10, 40 * c.s, 13 * c.s, '#ffffff', 0); E(x - 22 * c.s, c.y + 4, 20 * c.s, 13 * c.s, '#ffffff', 0); E(x + 14 * c.s, c.y, 26 * c.s, 17 * c.s, '#ffffff', 0); ctx.globalAlpha = 1;
  }
  // olas y barcos
  const gr = GX + GW;
  if (W - gr > 90) {
    for (let i = 0; i < 6; i++) { const y = GY + 30 + i * 70 + Math.sin(T + i) * 4, x = gr + 86 + (i % 2) * 30 + Math.sin(T * 0.8 + i * 2) * 8; Q(x, y, x + 14, y - 7, x + 28, y, 2.5, '#d8f6f4', false); }
    ctx.globalAlpha = 0.6; for (let y = GY; y < H; y += 26) { const x = gr + 66 + Math.sin(y * 0.05 + 1) * 10 + Math.sin(T * 1.4 + y) * 4; E(x, y, 5, 9, '#ffffff', 0); } ctx.globalAlpha = 1;
    if (W - gr > 150) for (let i = 0; i < 2; i++) drawShip(gr + 150 + i * 46, GY + 110 + i * 210 + Math.sin(T * 1.2 + i * 2) * 3, Math.sin(T * 1.2 + i) * 0.04);
  }
  // faroles en la muralla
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
  ctx.save(); ctx.translate(GX + cellX(u.c) + hs, feetY(r)); ctx.scale(s * 1.02, s * 1.02);
  if (u.pend) ctx.globalAlpha = 0.75;
  setTint(T - u.hit < 0.1 ? 0.6 : 0);
  const ex = u.k === 'p' ? u.hp / U.p.hp : u.k === 'b' ? clamp(1 - u.t / U.b.rate, 0, 1) : 0;
  drawUnit(u.k, T + u.c * 0.7, u.o, u.sh, ex);
  setTint(0); ctx.restore();
}
function drawEnemyAt(e) {
  const y = feetY(e.l) - (e.jmp > 0 ? Math.sin((1 - e.jmp) * Math.PI) * 52 : 0);
  const hk = T - e.hit < 0.09 ? 1 : 0;
  ctx.save(); ctx.translate(GX + e.x + hk * 3, y); ctx.scale(-1 - hk * 0.08, 1 - hk * 0.06);
  const a = Math.min(1, (T - e.born) / 0.5); if (a < 1) ctx.globalAlpha = a;
  if (T - e.hit < 0.09) setTint(0.75); else if (e.fl & 2) setTint(0.45, [110, 190, 255]);
  drawEnemy(e.k, e.ph, e.eat ? (T * 1.7 + e.id * 0.37) % 1 : 0, e.jmp > 0);
  setTint(0); ctx.restore();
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
    const f = G.fx[i]; f.t += dt; const k = f.t / f.max;
    if (k >= 1) { G.fx.splice(i, 1); continue; }
    if (f.vx !== undefined) { f.vy += (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    const x = GX + f.x;
    switch (f.ty) {
      case 'p': case 'spark': ctx.globalAlpha = 1 - k * k; E(x, f.y, f.s * (1 - k * 0.5), f.s * (1 - k * 0.5), f.c, 0); break;
      case 'smoke': ctx.globalAlpha = (1 - k) * 0.75; E(x, f.y, f.s * (0.6 + k * 0.8), f.s * (0.6 + k * 0.8), f.c, 0); break;
      case 'ring': ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, f.y, f.s * (0.3 + k * 0.7), 0, TAU); ctx.strokeStyle = f.c; ctx.lineWidth = 5 * (1 - k) + 1; ctx.stroke(); break;
      case 'flash': ctx.globalAlpha = 1 - k; E(x, f.y, f.s * (0.5 + k * 0.5), f.s * (0.5 + k * 0.5), '#fff8dc', 0); break;
      case 'txt': ctx.globalAlpha = 1 - k * k; text(f.txt, x, f.y, 20, f.c, 'center', true); break;
      case 'fly': { const tx = f.p2 ? W - 120 : 54, ty = f.p2 ? 74 : 46, e = k * k; ctx.save(); ctx.translate(x + (tx - x) * e, f.y + (ty - f.y) * e); ctx.scale(1 - k * 0.4, 1 - k * 0.4); dCoin(T); ctx.restore(); break; }
      case 'corpse': ctx.save(); ctx.translate(x + k * 14, feetY(f.l)); ctx.rotate(k * 1.3); ctx.globalAlpha = 1 - k * k; ctx.scale(-1, 1); setTint(0.3 + k * 0.4); drawEnemy(f.k, f.ph, 0, false); setTint(0); ctx.restore(); break;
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

/* ───────────── HUD ───────────── */
const CARD_X = 102, CARD_W = 70, CARD_GAP = 4, BTN = [];
function cardRect(i) { return [CARD_X + i * (CARD_W + CARD_GAP), 6, CARD_W, 82]; }
function drawHud() {
  BTN.length = 0;
  const panelW = CARD_X + 8 * (CARD_W + CARD_GAP) + 4;
  R(4, 2, panelW, 90, 12, '#6b4226'); R(8, 6, panelW - 8, 82, 9, '#8a5a34', 0);
  // contador de chi
  R(12, 10, 84, 74, 9, '#3c2415', 2);
  const cb = 1 + Math.max(0, 0.18 - (T - (G.chiB || -9))) * 2.2;
  ctx.save(); ctx.translate(54, 36); ctx.scale(1.05 * cb, 1.05 * cb); dCoin(T * 0.6, 16); ctx.restore();
  text(String(G.chi), 54, 70, 24 * cb, '#fff3b0', 'center', true);
  // cartas
  ORDER.forEach((k, i) => {
    const [x, y0, w, h] = cardRect(i), d = U[k], sel = G.sel === k, ok = G.chi >= d.cost, cd = Math.max(0, G.cds[k] || 0), y = y0 - (sel ? 3 : 0);
    R(x, y, w, h, 8, sel ? '#fff7d6' : '#f3e2b8', sel ? 4 : 2.5);
    if (sel) { ctx.strokeStyle = '#f4c430'; ctx.lineWidth = 3; rpath(x - 1, y - 1, w + 2, h + 2, 9); ctx.stroke(); }
    R(x + 4, y + 4, w - 8, h - 26, 5, '#bfe0c9', 0);
    ctx.save(); rpath(x + 4, y + 4, w - 8, h - 26, 5); ctx.clip();
    ctx.translate(x + w / 2 - (k === 'a' || k === 'd' ? 5 : 0), y + h - 25); ctx.scale(0.58, 0.58);
    drawUnit(k, 1.3, G.me, 0, k === 'p' ? 1 : 0.1); ctx.restore();
    R(x + 4, y + h - 21, w - 8, 17, 5, ok ? '#b8322a' : '#6a5a55', 0);
    text(String(d.cost), x + w / 2, y + h - 12, 15, '#fff3d0', 'center');
    if (!ok || cd > 0) { ctx.fillStyle = 'rgba(30,18,10,.45)'; rpath(x, y, w, h, 8); ctx.fill(); }
    if (cd > 0) { ctx.fillStyle = 'rgba(30,18,10,.5)'; ctx.save(); rpath(x, y, w, h, 8); ctx.clip(); ctx.fillRect(x, y, w, h * cd / d.cd); ctx.restore(); G.rdy[k] = 0; }
    else { if (G.rdy[k] === 0) G.rdy[k] = T; const fl = 0.35 - (T - (G.rdy[k] || -9)); if (fl > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (fl * 2) + ')'; rpath(x, y, w, h, 8); ctx.fill(); } }
  });
  // pala
  const [sx, sy] = cardRect(7), ss = G.sel === 'x';
  R(sx, sy, CARD_W, 82, 8, ss ? '#fff7d6' : '#cdb58a', ss ? 4 : 2.5);
  ctx.save(); ctx.translate(sx + CARD_W / 2, sy + 40); ctx.rotate(0.6); R(-3, -26, 6, 34, 2, '#8a5a2b', 2); P([-11, 6, 11, 6, 9, 22, 0, 30, -9, 22], '#cfd6dd', 2); R(-8, -30, 16, 6, 3, '#8a5a2b', 2); ctx.restore();
  text('Quitar', sx + CARD_W / 2, sy + 72, 13, '#3c2415', 'center');
  // progreso de oleadas
  const bx = panelW + 16, bw = W - bx - 58;
  text('Nivel ' + G.lv + ' · Oleada ' + Math.min(G.wave, G.waves) + '/' + G.waves, bx, 20, 15, '#fff7e0', 'left', true);
  R(bx, 34, bw, 16, 8, '#3c2415', 2.5); R(bx + 3, 37, Math.max(0, (bw - 6) * G.pg / 100), 10, 5, '#e2412f', 0);
  for (const f of [0.5, 1]) { const fx = bx + bw * f - (f === 1 ? 8 : 0); L([fx, 52, fx, 30], '#3c2415', 2.5); P([fx, 30, fx - 12, 34, fx, 38], '#f6f1e4', 1.5); }
  ctx.save(); ctx.translate(bx + 3 + (bw - 6) * G.pg / 100, 43); ctx.scale(-0.3, 0.3); dAshigaru(T * 4, 0, false); ctx.restore();
  // jugadores
  if (G.role !== 'solo') {
    const on = G.role === 'host' ? !!G.guestPeer : G.linked;
    E(bx + 7, 73, 6, 6, OWN[G.me].main, 2); E(bx + 24, 73, 6, 6, on ? OWN[1 - G.me].main : '#777777', 2);
    text(on ? 'En pareja' : 'Esperando…', bx + 35, 74, 13, on ? '#fff7e0' : '#e8d9c0', 'left', true);
    if (on) button(W - 58 - 78, 60, 78, 28, 'Dar 25', gift, G.chi >= 25 ? '#c9912a' : '#77706a', 15);
    if (on && G.partner && U[G.partner.k]) { ctx.save(); ctx.translate(bx + 106, 88); ctx.scale(0.3, 0.3); drawUnit(G.partner.k, T, 1 - G.me, 0, 1); ctx.restore(); }
  }
  // salir
  button(W - 46, 8, 38, 38, '✕', () => leaveToMenu(), '#6b4226');
  button(W - 46, 52, 38, 36, '♪', () => { if (window.Snd) Snd.toggle(); }, window.Snd && Snd.on ? '#2fa07a' : '#77706a');
  if (G.lv === 1 && !G.placed && G.st === 'play') { const hy = 104 + Math.sin(T * 4) * 3; R(CARD_X - 4, hy, 330, 34, 10, '#fff7d6', 2.5); P([CARD_X + 26, hy + 1, CARD_X + 36, hy - 11, CARD_X + 46, hy + 1], '#fff7d6', 0); text('Tocá una carta y después una casilla', CARD_X + 161, hy + 18, 17, '#3c2415', 'center'); }
}
function button(x, y, w, h, label, fn, col, size) {
  R(x, y + 3, w, h, 10, '#2b1810', 0); R(x, y, w, h, 10, col || '#cf3b2e', 2.5);
  ctx.fillStyle = 'rgba(255,255,255,.16)'; rpath(x + 3, y + 3, w - 6, h * 0.4, 7); ctx.fill();
  text(label, x + w / 2, y + h / 2 + 1, size || 20, '#fff7e0', 'center', true);
  BTN.push({ x, y, w, h, fn });
}
function drawOverlay() {
  if (G.banner) {
    const a = T - G.banner.t0; if (a > 3) G.banner = null; else {
      const k = a < 0.3 ? a / 0.3 : a > 2.6 ? (3 - a) / 0.4 : 1, y = GY + GH / 2 - 20;
      ctx.globalAlpha = clamp(k, 0, 1) * 0.85; ctx.fillStyle = '#7d1d19'; ctx.fillRect(0, y - 34, W, 68); ctx.fillStyle = '#f1c65a'; ctx.fillRect(0, y - 38, W, 4); ctx.fillRect(0, y + 34, W, 4);
      ctx.globalAlpha = clamp(k, 0, 1); text(G.banner.txt, W / 2 + (1 - k) * 80, y + 2, 34, '#fff3b0', 'center', true); ctx.globalAlpha = 1;
    }
  }
  if (G.st === 'play') return;
  ctx.fillStyle = 'rgba(20,10,6,.62)'; ctx.fillRect(-OX, -OY, W + OX * 2, H + OY * 2);
  const win = G.st === 'win', cx = W / 2;
  R(cx - 230, 130, 460, 290, 18, '#f3e2b8', 4); R(cx - 218, 142, 436, 266, 12, win ? '#fbeecb' : '#e9d6c4', 0);
  text(win ? '¡Victoria!' : 'La muralla cayó', cx, 190, 46, win ? '#cf3b2e' : '#5a2a22', 'center', true);
  text(win ? 'Nivel ' + G.lv + ' superado. Los invasores huyen al mar.' : 'Los invasores cruzaron en el nivel ' + G.lv + '.', cx, 244, 19, '#3c2415', 'center');
  if (G.role !== 'solo') text('Derribos — vos: ' + G.kills[G.me] + ' · tu pareja: ' + G.kills[1 - G.me], cx, 270, 17, '#3c2415', 'center');
  if (G.role === 'guest') text('Esperando a que el anfitrión continúe…', cx, 318, 20, '#7d1d19', 'center');
  else button(cx - 190, 290, 220, 60, win ? 'Siguiente nivel' : 'Reintentar', () => startLevel(win ? G.lv + 1 : G.lv), '#2fa07a', 24);
  button(cx + (G.role === 'guest' ? -70 : 50), G.role === 'guest' ? 350 : 290, 140, G.role === 'guest' ? 46 : 60, 'Salir', () => leaveToMenu(), '#8a5a34', 22);
}

/* ───────────── Bucle ───────────── */
let last = 0, petalT = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000, dt = Math.min(0.05, now - last || 0.016); last = now; T = now;
  netTick(dt);
  if (G.scene !== 'play') return;
  if (G.role !== 'guest') hostUpdate(dt);
  stepShared(dt, G.role !== 'guest');
  G.mow.forEach((m, l) => { if (m.s !== 1) return; if (m.tx !== undefined && G.role === 'guest') m.x += (m.tx - m.x) * Math.min(1, dt * 10); fxDust(m.x - 50, feetY(l) - 4, 1); if (Math.random() < 0.4) part({ x: m.x - 30, y: feetY(l) - rnd(10, 50), vx: rnd(-160, -60), vy: rnd(-80, 20), g: 200, max: 0.5, s: 4, c: ['#ffd34d', '#ff4f6a', '#7fe0ff'][Math.random() * 3 | 0], ty: 'spark' }); });
  if (G.st === 'win' && Math.random() < dt * 2.2) { const k = G.shake; fxBoom(rnd(80, GW - 80), rnd(GY + 40, GY + GH - 80), rnd(0.7, 1.1)); G.shake = k; G.flash = 0; }
  petalT -= dt; if (petalT <= 0) { petalT = 0.5; G.fx.push({ ty: 'petal', x: rnd(0, W), y: GY - 20, vx: rnd(-14, 4), vy: rnd(24, 44), g: 0, t: 0, max: 11, s: rnd(0, 6) }); }
  render(dt);
}
function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#49a6c4'; ctx.fillRect(0, 0, SW, SH);
  if (ROT) { ctx.translate(SW, 0); ctx.rotate(Math.PI / 2); }
  ctx.scale(SC, SC);
  if (OY > 0) { ctx.fillStyle = '#6aad4c'; ctx.fillRect(0, OY + H - 2, W + OX * 2, OY + 4); }
  ctx.translate(OX, OY);
  if (OX > 0) { ctx.fillStyle = '#2f8fb0'; ctx.fillRect(W - 1, 0, OX + 2, H); ctx.fillStyle = '#a59c8f'; ctx.fillRect(-OX - 1, 0, OX + 2, H); }
  ctx.save();
  if (G.shake > 0.3) { ctx.translate(rnd(-1, 1) * G.shake, rnd(-1, 1) * G.shake); G.shake *= Math.pow(0.001, dt); } else G.shake = 0;
  drawBack();
  // casilla resaltada
  const hc = cellAt(G.px, G.py);
  if (G.sel && hc >= 0 && G.st === 'play') {
    const x = GX + (hc % 9) * CW, y = GY + (hc / 9 | 0) * CH, bad = G.sel === 'x' ? !G.units[hc] : !!G.units[hc];
    ctx.fillStyle = bad ? 'rgba(220,60,40,.28)' : 'rgba(255,255,255,.32)'; rpath(x + 2, y + 2, CW - 4, CH - 4, 8); ctx.fill();
    if (!bad && G.sel !== 'x') { ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(x + CW / 2, feetY(hc / 9 | 0)); drawUnit(G.sel, 1, G.me, 0, G.sel === 'p' ? 1 : 0); ctx.restore(); }
  }
  if (G.partner && G.partner.c >= 0 && G.partner.c < 45 && G.st === 'play') {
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
  drawHud();
  if (G.drag && G.sel && G.sel !== 'x' && cellAt(G.px, G.py) < 0) { ctx.save(); ctx.globalAlpha = 0.7; ctx.translate(G.px, G.py + 24); ctx.scale(0.8, 0.8); drawUnit(G.sel, 1, G.me, 0, G.sel === 'p' ? 1 : 0); ctx.restore(); }
  drawOverlay();
}

/* ───────────── Entrada ───────────── */
function toL(ev) {
  const r = cv.getBoundingClientRect(), sx = ev.clientX - r.left, sy = ev.clientY - r.top;
  return ROT ? [sy / SC - OX, (SW - sx) / SC - OY] : [sx / SC - OX, sy / SC - OY];
}
function cellAt(x, y) {
  const c = Math.floor((x - GX) / CW), r = Math.floor((y - GY) / CH);
  return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * 9 + c : -1;
}
function grabCoins(x, y) {
  for (let i = G.coins.length - 1; i >= 0; i--) { const c = G.coins[i]; if (Math.hypot(GX + c.x - x, coinY(c) - y) < 36) { collect(c); return true; } }
  return false;
}
cv.addEventListener('pointerdown', ev => {
  ev.preventDefault(); audioKick();
  const [x, y] = toL(ev); G.px = x; G.py = y; G.down = true; G.drag = null;
  for (const b of BTN) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { sfx('click'); b.fn(); return; }
  if (G.st !== 'play') return;
  if (grabCoins(x, y)) return;
  for (let i = 0; i < 8; i++) {
    const [cx, cy, cw, ch] = cardRect(i);
    if (x >= cx && x <= cx + cw && y >= cy && y <= cy + ch + 6) {
      const k = i === 7 ? 'x' : ORDER[i];
      if (k !== 'x' && !canUse(k)) { sfx('deny'); G.sel = null; return; }
      G.sel = G.sel === k ? null : k; G.drag = { x, y, k }; sfx('click'); return;
    }
  }
  const cell = cellAt(x, y);
  if (cell >= 0 && !G.sel && G.role !== 'solo') { const sx0 = x, sy0 = y; clearTimeout(G.pingTO); G.pingTO = setTimeout(() => { if (G.down && Math.hypot(G.px - sx0, G.py - sy0) < 14) sendPing(sx0, sy0); }, 420); }
  if (cell >= 0 && G.sel) { if (G.sel === 'x') { doShovel(cell); G.sel = null; } else if (doPlace(cell, G.sel)) G.sel = null; }
});
cv.addEventListener('pointermove', ev => { const [x, y] = toL(ev); G.px = x; G.py = y; if (G.down && G.st === 'play' && !G.drag) grabCoins(x, y); });
function pointerEnd(ev) {
  const [x, y] = toL(ev); G.down = false; audioKick(); clearTimeout(G.pingTO);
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
  const share = s === 'lobby' && Net.kind === 'peer'; $('shareRow').hidden = !share; if (share) $('shareUrl').textContent = shareUrl();
  if (s === 'wait') { $('lobbyTitle').textContent = 'Te uniste a la partida'; $('lobbyCode').textContent = G.code; $('lobbyHelp').textContent = 'Esperando a que el anfitrión empiece…'; $('btnStart').hidden = true; }
  if (s === 'play') resize();
}
function leaveToMenu(msg) {
  if (G.role !== 'solo') Net.set({ g: null, r: null, gp: null, st: null, s: null, a: null, h: null, pn: null });
  G.role = 'solo'; G.guestPeer = null; G.linked = false; G.code = ''; G.me = 0;
  $('menuMsg').textContent = msg || ''; setScene('menu');
}
$('btnSolo').onclick = () => { audioKick(); G.role = 'solo'; G.me = 0; startLevel(1); setScene('play'); };
$('btnHost').onclick = () => {
  audioKick(); if (!Net.ok) return;
  G.role = 'host'; G.me = 0; G.guestPeer = null; G.lastAct = 0; G.gf = 0; G.partner = null;
  G.code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');
  Net.set({ g: G.code, r: 'h', gp: null, st: 'lobby', s: null, a: null }); setScene('lobby');
};
$('btnStart').onclick = () => { audioKick(); startLevel(1); setScene('play'); };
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
  audioKick(); G.role = 'guest'; G.me = 1; G.code = code; G.hostSeen = T; G.joinT = T; G.q = -1; G.ep = -1; G.linked = false; G.acts = []; G.st = 'play'; G.fresh = true; G.partner = null; G.everSeen = false;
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

resize(); setScene('menu'); Net.init();
if (document.fonts && document.fonts.load) document.fonts.load('20px "Lilita One"');
requestAnimationFrame(frame);
