/* Muralla del Dragón — MOBA de una línea, 2 contra 2 frente a la IA. */
'use strict';
const cv = document.getElementById('cv'); ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const H = 540, WW = 3600, LY0 = 250, LY1 = 470, LYC = 360;
let W = 960, SC = 1, ROT = false, OX = 0, OY = 0, DPR = 1, SW = 0, SH = 0, T = 0, SAFE = { l: 0, r: 0, t: 0, b: 0 };
const FONT = '"Caveat Brush","Trebuchet MS",sans-serif', INK = '#1a1512', PAPER = '#f3ecd6', SEAL = '#b5402f';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ───────────── Datos ───────────── */
const HEROES = {
  lin: { n: 'Lin', role: 'Tiradora', k: 'a', hp: 540, atk: 54, rng: 265, as: 1.15, ms: 172, ab: [
    { n: 'Flecha perforante', ic: 'burn', ty: 'line', cd: 6, dmg: 115, rng: 430, sp: 640, w: 20, pierce: 1, d: 'Atraviesa a todos en línea' },
    { n: 'Lluvia de flechas', ic: 'rain', ty: 'ground', cd: 11, dmg: 95, rad: 115, delay: 0.6, slow: 2, rng: 340, d: 'Daña y ralentiza un área' },
    { n: 'Furia del halcón', ic: 'rage', ty: 'buff', cd: 40, dur: 5, as: 1.9, ms: 1.25, d: 'Ataca y corre mucho más rápido' }] },
  wu: { n: 'Wu', role: 'Luchador', k: 'm', hp: 760, atk: 62, rng: 78, as: 1.0, ms: 182, ab: [
    { n: 'Embestida', ic: 'dash', ty: 'dash', cd: 7, dmg: 100, dist: 200, d: 'Carga hacia el enemigo' },
    { n: 'Giro de bastón', ic: 'fire', ty: 'aoe', cd: 8, dmg: 110, rad: 120, d: 'Golpea a todos alrededor' },
    { n: 'Palma de trueno', ic: 'gong', ty: 'aoe', cd: 42, dmg: 240, rad: 175, stun: 1.5, d: 'Gran golpe que aturde' }] },
  bao: { n: 'Bao', role: 'Tanque', k: 'p', hp: 1000, atk: 50, rng: 72, as: 0.85, ms: 162, ab: [
    { n: 'Rodada', ic: 'dash', ty: 'dash', cd: 9, dmg: 75, dist: 215, stun: 0.8, d: 'Rueda y aturde al chocar' },
    { n: 'Escudo de bambú', ic: 'shield', ty: 'buff', cd: 13, dur: 4, shield: 270, d: 'Absorbe daño unos segundos' },
    { n: 'Terremoto', ic: 'gong', ty: 'aoe', cd: 45, dmg: 195, rad: 215, slow: 3, d: 'Sacude y ralentiza una zona enorme' }] },
  yu: { n: 'Yu', role: 'Mago', k: 'd', hp: 520, atk: 42, rng: 245, as: 0.9, ms: 166, ab: [
    { n: 'Aliento helado', ic: 'frost', ty: 'line', cd: 5.5, dmg: 125, rng: 410, sp: 570, w: 22, slow: 2, d: 'Proyectil que ralentiza' },
    { n: 'Rocío de jade', ic: 'heal', ty: 'heal', cd: 13, heal: 175, rad: 210, d: 'Cura a los aliados cercanos' },
    { n: 'Tormenta del dragón', ic: 'fire', ty: 'ground', cd: 44, dmg: 310, rad: 155, delay: 0.8, rng: 390, d: 'Estallido devastador en un área' }] },
  ken: { n: 'Kenshin', role: 'Samurái', k: 's', hp: 780, atk: 58, rng: 80, as: 0.95, ms: 172, ab: [
    { n: 'Corte veloz', ty: 'dash', cd: 8, dmg: 90, dist: 190 }, { n: 'Guardia', ty: 'buff', cd: 16, dur: 4, shield: 200 }, { n: 'Media luna', ty: 'aoe', cd: 36, dmg: 200, rad: 135 }] },
  kage: { n: 'Kage', role: 'Ninja', k: 'n', hp: 560, atk: 52, rng: 225, as: 1.1, ms: 192, ab: [
    { n: 'Shuriken', ty: 'line', cd: 6, dmg: 100, rng: 380, sp: 600, w: 18 }, { n: 'Paso de sombra', ty: 'dash', cd: 10, dmg: 80, dist: 230 }, { n: 'Mil cortes', ty: 'aoe', cd: 34, dmg: 210, rad: 125 }] },
  yama: { n: 'Yama', role: 'Sumo', k: 'u', hp: 1080, atk: 50, rng: 82, as: 0.8, ms: 152, ab: [
    { n: 'Pisotón', ty: 'aoe', cd: 8, dmg: 90, rad: 125, slow: 2 }, { n: 'Piel de hierro', ty: 'buff', cd: 15, dur: 5, shield: 320 }, { n: 'Avalancha', ty: 'dash', cd: 32, dmg: 190, dist: 240, stun: 1 }] },
};
const PICKS = ['lin', 'wu', 'bao', 'yu'], FOES = ['ken', 'kage', 'yama'];
const ITEMS = {
  sw1: { n: 'Espada de bronce', ic: 'sword', cost: 300, atk: 15, d: '+15 ataque' },
  bow: { n: 'Arco compuesto', ic: 'bow', cost: 350, as: 0.25, d: '+25% vel. de ataque' },
  arm: { n: 'Escamas de carpa', ic: 'shield', cost: 300, hp: 260, d: '+260 vida' },
  boot: { n: 'Botas de seda', ic: 'boot', cost: 250, ms: 38, d: '+38 movimiento' },
  amu: { n: 'Amuleto de jade', ic: 'amulet', cost: 400, ap: 0.2, cdr: 0.1, d: '+20% poder, -10% espera' },
  sw2: { n: 'Sable del dragón', ic: 'sword', cost: 850, atk: 42, d: '+42 ataque' },
  arm2: { n: 'Coraza imperial', ic: 'shield', cost: 900, hp: 620, reg: 8, d: '+620 vida, regenera' },
  fan: { n: 'Abanico de tormenta', ic: 'frost', cost: 900, ap: 0.5, cdr: 0.1, d: '+50% poder, -10% espera' },
  tea: { n: 'Té curativo', ic: 'heal', cost: 60, use: 1, d: 'Cura 280 al instante' },
};
const SHOP = ['sw1', 'bow', 'arm', 'boot', 'amu', 'tea', 'sw2', 'arm2', 'fan'];
const AIB = { lin: ['sw1', 'bow', 'boot', 'sw2', 'bow', 'arm'], wu: ['sw1', 'arm', 'boot', 'sw2', 'arm2', 'amu'], bao: ['arm', 'boot', 'arm2', 'sw1', 'arm', 'amu'], yu: ['amu', 'boot', 'fan', 'arm', 'amu', 'fan'],
  ken: ['sw1', 'arm', 'boot', 'sw2', 'arm2', 'bow'], kage: ['sw1', 'bow', 'boot', 'sw2', 'arm', 'bow'], yama: ['arm', 'boot', 'arm2', 'sw1', 'arm', 'amu'] };

const G = {
  scene: 'menu', role: 'solo', me: 0, code: '', st: 'play', t: 0, ents: [], map: new Map(), nid: 1, heroes: [], pend: [], zones: [], lp: [], vp: [], fx: [],
  evs: [], evSeq: 0, evSeen: 0, waveT: 4, waveN: 0, cam: 0, pick: [null, null], rdy: [false, false], q: 0, guestPeer: null, guestSeen: 0, hostSeen: 0, linked: false, everSeen: false,
  paused: false, offline: false, lastAct: 0, acts: [], actId: 0, joy: null, mv: [0, 0], hold: false, shop: false, banner: null, toast: null, btnDown: null, endT: 0, shake: 0, flash: 0,
  mine: null, priv: null, score: [0, 0], goldShow: 0, tap: {}, keys: {},
};
const need = lv => 100 + lv * 70;

/* ───────────── Entidades ───────────── */
function add(e) { e.id = G.nid++; e.hit = -9; e.sh = 0; e.ph = Math.random() * 6; e.at = Math.random() * 0.5; e.slowU = 0; e.stunU = 0; e.shield = 0; e.shieldU = 0; e.buffU = 0; e.bAs = 1; e.bMs = 1; e.born = T; G.ents.push(e); G.map.set(e.id, e); return e; }
function calc(h) {
  const d = HEROES[h.hk], L = h.lv - 1, old = h.mhp || 0; let hp = d.hp * (1 + 0.09 * L), atk = d.atk * (1 + 0.07 * L), as = d.as, ms = d.ms, ap = 1 + 0.08 * L, cdr = 0, reg = 2 + L * 0.5;
  for (const it of h.items) { const I = ITEMS[it]; hp += I.hp || 0; atk += I.atk || 0; as *= 1 + (I.as || 0); ms += I.ms || 0; ap += I.ap || 0; cdr += I.cdr || 0; reg += I.reg || 0; }
  hp *= h.boost || 1; atk *= h.boost || 1; h.mhp = Math.round(hp); h.atk = atk; h.as = as; h.ms = ms; h.ap = ap; h.cdr = Math.min(0.4, cdr); h.reg = reg; h.rng = d.rng; if (old) h.hp += Math.max(0, h.mhp - old);
}
function mkHero(hk, team, human, slot) {
  const h = add({ ty: 'h', hk, k: HEROES[hk].k, team, human, slot, x: team ? WW - 240 : 240, y: LYC + (slot ? 45 : -45), lv: 1, xp: 0, gold: 300, items: [], cd: [0, 0, 0], kills: 0, deaths: 0, assists: 0,
    dir: team ? -1 : 1, dead: false, resp: 0, mvx: 0, mvy: 0, hold: false, recall: 0, dash: null, ai: human < 0, aiT: Math.random() * 0.3, retreat: false, dmgT: -9, by: {}, r: 24 });
  h.boost = team && human < 0 ? 1.2 : 1; calc(h); h.hp = h.mhp; return h;
}
function mkMinion(team, kind, i) {
  const s = 1 + G.t / 60 * 0.11 + Math.max(0, G.t / 60 - 6) * 0.3, base = [[300, 20, 58, 1], [210, 27, 195, 0.9], [820, 46, 64, 0.8]][kind];
  return add({ ty: 'm', team, kind, x: team ? WW - 330 - i * 26 : 330 + i * 26, y: LYC + (i % 3 - 1) * 48 + rnd(-8, 8), ly: LYC + (i % 3 - 1) * 48, mhp: base[0] * s, hp: base[0] * s, atk: base[1] * s, rng: base[2], as: base[3], ms: 98, dir: team ? -1 : 1, r: kind === 2 ? 22 : 15 });
}
function mkStruct(ty, team, x, ord) { return add({ ty, team, x, y: ty === 't' ? LY0 - 6 : LYC - 10, ord, mhp: ty === 't' ? 3000 : 4600, hp: ty === 't' ? 3000 : 4600, atk: ty === 't' ? 175 : 110, rng: 310, as: 0.9, r: ty === 't' ? 44 : 70, dir: team ? -1 : 1, tg: null, ramp: 0 }); }
const isStruct = e => e.ty === 't' || e.ty === 'n';
function vulnerable(s) { for (const e of G.ents) if (isStruct(e) && e.team === s.team && e.ord < s.ord && !e.dead) return false; return true; }
function nearest(e, range, f) { let b = null, bd = range; for (const o of G.ents) { if (o.team === e.team || o.dead || (f && !f(o))) continue; if (isStruct(o) && !vulnerable(o)) continue; const d = dist(e, o) - o.r; if (d < bd) { bd = d; b = o; } } return b; }

function startMatch() {
  G.st = 'play'; G.t = 0; G.ents = []; G.map.clear(); G.nid = 1; G.pend = []; G.zones = []; G.lp = []; G.vp = []; G.fx = []; G.evs = []; G.evSeq = 0; G.waveT = 4; G.waveN = 0; G.score = [0, 0]; G.endT = 0; G.shop = false; G.paused = false;
  const p0 = G.pick[0] || 'lin'; let p1 = G.pick[1]; const two = G.role === 'host' && G.guestPeer && p1;
  if (!two) { const rest = PICKS.filter(k => k !== p0); p1 = rest[Math.random() * rest.length | 0]; }
  const foes = FOES.slice().sort(() => Math.random() - 0.5);
  G.heroes = [mkHero(p0, 0, 0, 0), mkHero(p1, 0, two ? 1 : -1, 1), mkHero(foes[0], 1, -1, 0), mkHero(foes[1], 1, -1, 1)];
  mkStruct('t', 0, 1380, 0); mkStruct('t', 0, 800, 1); mkStruct('n', 0, 170, 2); mkStruct('t', 1, WW - 1380, 0); mkStruct('t', 1, WW - 800, 1); mkStruct('n', 1, WW - 170, 2);
  G.mine = G.heroes[0]; G.cam = 0; emit(['ban', '¡Destruí el campamento enemigo!']);
}

/* ───────────── Eventos (se reproducen igual en anfitrión e invitado) ───────────── */
function emit(a) { a.unshift(++G.evSeq); G.evs.push(a); if (G.evs.length > 36) G.evs.shift(); playEv(a); }
function playEv(a) {
  const e = G.map.get(a[2]);
  switch (a[1]) {
    case 'atk': if (e) { e.sh = 1; if (onScreen(e.x)) sfx(e.ty === 't' ? 'rocket' : e.rng > 120 ? 'shoot' : 'whack'); } break;
    case 'shot': { const tg = G.map.get(a[3]); if (e && tg) G.vp.push({ hom: 1, x: e.x + e.dir * 20, y: e.y - (isStruct(e) ? 110 : 36), tg, kind: a[4], sp: a[5] }); break; }
    case 'line': G.vp.push({ x: a[2], y: a[3], vx: a[4], vy: a[5], left: a[6], kind: a[7], pid: a[8] }); sfx(a[7] === 'ice' ? 'ice' : 'shoot'); break;
    case 'pend': { const i = G.vp.findIndex(p => p.pid === a[2]); if (i >= 0) { fxHit(G.vp[i].x, G.vp[i].y - 30, '#f3ecd6'); G.vp.splice(i, 1); } break; }
    case 'zone': G.fx.push({ ty: 'zone', x: a[2], y: a[3], s: a[4], t: 0, max: a[5], team: a[6] }); break;
    case 'boom': fxBoom(a[2], a[3], a[4] / 110); break;
    case 'aoe': G.fx.push({ ty: 'ring', x: a[2], y: a[3], t: 0, max: 0.4, s: a[4], c: a[5] ? '#cf3b2e' : '#e8b63a' }); G.fx.push({ ty: 'slash', x: a[2], y: a[3], t: 0, max: 0.3, s: a[4] }); G.shake = Math.max(G.shake, a[4] / 22); sfx('boom'); break;
    case 'dash': for (let i = 0; i < 8; i++) part({ x: a[2] + (a[4] - a[2]) * i / 8, y: a[3] + (a[5] - a[3]) * i / 8 - 20, max: 0.4, s: 12, c: '#5b5148', ty: 'smoke' }); sfx('rocket'); break;
    case 'buff': if (e) { for (let i = 0; i < 10; i++) part({ x: e.x + rnd(-18, 18), y: e.y - rnd(0, 60), vy: rnd(-90, -40), max: 0.7, s: 4, c: a[3] ? '#7fe0a8' : '#e8b63a' }); sfx('spell'); } break;
    case 'heal': G.fx.push({ ty: 'ring', x: a[2], y: a[3], t: 0, max: 0.6, s: a[4], c: '#3fbf8f' }); sfx('spell'); break;
    case 'die': if (e) { G.fx.push({ ty: 'corpse', e, x: e.x, y: e.y, t: 0, max: isStruct(e) ? 1.4 : 0.8 }); fxPoof(e.x, e.y - 30); if (isStruct(e)) { fxBoom(e.x, e.y - 60, 1.8); } else if (onScreen(e.x)) sfx('die'); } break;
    case 'lvl': if (e) { G.fx.push({ ty: 'ring', x: e.x, y: e.y - 20, t: 0, max: 0.7, s: 90, c: '#e8b63a' }); fxText(e.x, e.y - 96, '¡Nivel ' + a[3] + '!', '#e8b63a'); if (e === G.mine) sfx('win'); } break;
    case 'gold': if (G.mine && a[2] === G.mine.id) { fxText(a[3], a[4] - 50, '+' + a[5], '#e8b63a'); sfx('coin'); } break;
    case 'dmg': if (G.mine && (a[2] === G.mine.id || a[3] === G.mine.id)) fxText(a[4] + rnd(-10, 10), a[5] - 70, String(a[6]), a[3] === G.mine.id ? '#cf3b2e' : '#f3ecd6', 17); break;
    case 'ban': G.banner = { txt: a[2], t0: T }; sfx('horn'); break;
    case 'rec': if (e) { G.fx.push({ ty: 'ring', x: e.x, y: e.y - 20, t: 0, max: 0.5, s: 80, c: '#3d6fb8' }); } break;
  }
}
const onScreen = x => x > G.cam - 80 && x < G.cam + W + 80;

/* ───────────── Combate ───────────── */
function hurt(src, tg, dmg) {
  if (tg.dead || (isStruct(tg) && !vulnerable(tg))) return;
  if (isStruct(tg) && src.ty === 'h' && !G.ents.some(m => m.ty === 'm' && m.team === src.team && !m.dead && dist(m, tg) < tg.rng + 60)) dmg *= 0.4;
  if (tg.shield > 0) { const a = Math.min(tg.shield, dmg); tg.shield -= a; dmg -= a; }
  tg.hp -= dmg; tg.hit = T; tg.dmgT = G.t;
  const sh = src.ty === 'h' ? src : src.owner;
  if (sh && tg.ty === 'h') { tg.by[sh.id] = G.t; sh.aggro = G.t; }
  if (sh && sh.human >= 0 || tg.human >= 0) if (dmg >= 1) emit(['dmg', sh ? sh.id : 0, tg.id, Math.round(tg.x), Math.round(tg.y), Math.round(dmg)]);
  if (tg.hp <= 0) kill(tg, sh || src);
}
function giveXp(team, x, at) { for (const h of G.heroes) if (h.team === team && !h.dead && Math.abs(h.x - at.x) < 700) { const top = Math.max(...G.heroes.filter(o => o.team !== team).map(o => o.lv)); h.xp += x * (h.lv < top - 1 ? 1.6 : 1); while (h.lv < 12 && h.xp >= need(h.lv)) { h.xp -= need(h.lv); h.lv++; calc(h); h.hp = Math.min(h.mhp, h.hp + h.mhp * 0.2); emit(['lvl', h.id, h.lv]); } } }
function giveGold(h, g, at) { h.gold += g; if (h.human >= 0) emit(['gold', h.id, Math.round(at.x), Math.round(at.y), g]); }
function kill(tg, src) {
  tg.dead = true; tg.hp = 0; emit(['die', tg.id]); const foe = 1 - tg.team;
  if (tg.ty === 'm') { giveXp(foe, tg.kind === 2 ? 70 : 32, tg); if (src && src.ty === 'h') giveGold(src, tg.kind === 2 ? 45 : 22, tg); else for (const h of G.heroes) if (h.team === foe && !h.dead && dist(h, tg) < 420) h.gold += 7; }
  else if (tg.ty === 'h') {
    tg.deaths++; tg.resp = 5 + tg.lv * 1.3 + G.t / 60 * 1.5; tg.recall = 0; tg.dash = null; G.score[foe]++; giveXp(foe, 50 + tg.lv * 15, tg);
    if (src && src.ty === 'h') { src.kills++; giveGold(src, 220, tg); }
    for (const h of G.heroes) if (h.team === foe && h !== src && G.t - (tg.by[h.id] || -99) < 8) { h.assists++; giveGold(h, 90, tg); }
    emit(['ban', (src && src.ty === 'h' ? HEROES[src.hk].n + ' derribó a ' : 'Cayó ') + HEROES[tg.hk].n]);
  } else if (tg.ty === 't') { for (const h of G.heroes) if (h.team === foe) h.gold += 160; giveXp(foe, 120, tg); emit(['ban', tg.team ? '¡Torre enemiga destruida!' : 'Perdimos una torre']); }
  else { G.st = tg.team ? 'win' : 'lose'; sfx(tg.team ? 'win' : 'lose'); }
}
function strike(e, tg) {
  e.at = 1 / (e.as * (G.t < e.buffU ? e.bAs : 1)); e.dir = tg.x >= e.x ? 1 : -1; emit(['atk', e.id]);
  let dmg = e.atk; if (isStruct(e)) { if (e.tg === tg) e.ramp = Math.min(3, e.ramp + 1); else e.ramp = 0; e.tg = tg; if (tg.ty === 'h') dmg *= 1 + e.ramp * 0.3; }
  if (e.rng > 120) { const sp = isStruct(e) ? 520 : 640, kind = isStruct(e) ? 'tw' : e.k === 'd' ? 'ice' : e.k === 'n' ? 'shur' : 'bolt'; emit(['shot', e.id, tg.id, kind, sp]); G.pend.push({ t: Math.max(0.05, dist(e, tg) / sp), src: e, tg, dmg }); }
  else G.pend.push({ t: 0.12, src: e, tg, dmg });
}
function cast(h, i, auto) {
  const ab = HEROES[h.hk].ab[i]; if (!ab || h.dead || h.cd[i] > 0 || G.t < h.stunU || h.dash || (i === 2 && h.lv < 4)) return false;
  const reach = ab.rng || ab.dist || ab.rad || 300, tg = nearest(h, reach + 120, e => e.ty === 'h') || nearest(h, reach + 60, e => !isStruct(e));
  let dx = h.dir, dy = 0; if (tg) { const d = dist(h, tg) || 1; dx = (tg.x - h.x) / d; dy = (tg.y - h.y) / d; h.dir = dx >= 0 ? 1 : -1; }
  const dmg = Math.round((ab.dmg || 0) * h.ap); h.recall = 0; h.sh = 1;
  switch (ab.ty) {
    case 'line': { const pid = G.nid++; G.lp.push({ pid, x: h.x, y: h.y, vx: dx * ab.sp, vy: dy * ab.sp, left: ab.rng, w: ab.w, dmg, src: h, pierce: ab.pierce, slow: ab.slow, hitS: new Set() }); emit(['line', Math.round(h.x), Math.round(h.y), Math.round(dx * ab.sp), Math.round(dy * ab.sp), ab.rng, h.k === 'd' ? 'ice' : h.k === 'n' ? 'shur' : 'bolt', pid]); break; }
    case 'ground': { const d = tg ? Math.min(ab.rng, dist(h, tg)) : ab.rng * 0.8, zx = Math.round(h.x + dx * d), zy = Math.round(clamp(h.y + dy * d, LY0, LY1)); G.zones.push({ x: zx, y: zy, rad: ab.rad, t: ab.delay, dmg, src: h, slow: ab.slow }); emit(['zone', zx, zy, ab.rad, ab.delay, h.team]); break; }
    case 'dash': { const d = tg ? clamp(dist(h, tg) - 20, 60, ab.dist) : ab.dist; h.dash = { t: 0.22, vx: dx * d / 0.22, vy: dy * d / 0.22, dmg, stun: ab.stun, hitS: new Set() }; emit(['dash', Math.round(h.x), Math.round(h.y), Math.round(h.x + dx * d), Math.round(h.y + dy * d)]); break; }
    case 'aoe': for (const e of G.ents) if (e.team !== h.team && !e.dead && !isStruct(e) && dist(h, e) < ab.rad + e.r) { hurt(h, e, dmg); if (ab.stun) e.stunU = G.t + ab.stun; if (ab.slow) e.slowU = G.t + ab.slow; } emit(['aoe', Math.round(h.x), Math.round(h.y), ab.rad, h.team]); break;
    case 'buff': h.buffU = G.t + ab.dur; h.bAs = ab.as || 1; h.bMs = ab.ms || 1; if (ab.shield) { h.shield = ab.shield * h.ap; h.shieldU = G.t + ab.dur; } emit(['buff', h.id, ab.shield ? 1 : 0]); break;
    case 'heal': for (const e of G.heroes) if (e.team === h.team && !e.dead && dist(h, e) < ab.rad) e.hp = Math.min(e.mhp, e.hp + ab.heal * h.ap); emit(['heal', Math.round(h.x), Math.round(h.y), ab.rad]); break;
  }
  h.cd[i] = ab.cd * (1 - h.cdr); return true;
}
function buy(h, it) {
  const I = ITEMS[it]; if (!I || h.gold < I.cost || h.dead) return false;
  if (I.use) { if (h.hp >= h.mhp) return false; h.gold -= I.cost; h.hp = Math.min(h.mhp, h.hp + 280); emit(['buff', h.id, 1]); return true; }
  if (h.items.length >= 6) return false; h.gold -= I.cost; h.items.push(it); calc(h); return true;
}

/* ───────────── Simulación (anfitrión / solo) ───────────── */
function step(dt) {
  if (G.st !== 'play') return; G.t += dt;
  G.waveT -= dt; if (G.waveT <= 0) { G.waveT = 21; G.waveN++; for (const tm of [0, 1]) { for (let i = 0; i < 3; i++) mkMinion(tm, 0, i); mkMinion(tm, 1, 4); if (G.waveN % 3 === 0 || G.t > 420) mkMinion(tm, 2, 5); } }
  for (const h of G.heroes) { h.gold += 2.2 * dt; heroStep(h, dt); }
  for (const e of G.ents) {
    if (e.dead) continue; e.at -= dt; if (e.shield > 0 && G.t > e.shieldU) e.shield = 0;
    if (e.ty === 'm') minionStep(e, dt); else if (isStruct(e)) { let tg = e.tg && !e.tg.dead && dist(e, e.tg) < e.rng + e.tg.r ? e.tg : null; if (!tg) { tg = nearest(e, e.rng, o => o.ty === 'm') || nearest(e, e.rng, o => o.ty === 'h'); } const ag = nearest(e, e.rng, o => o.ty === 'h' && G.t - (o.aggro || -9) < 1.5); if (ag && (!tg || tg.ty !== 'h')) tg = ag; if (tg && e.at <= 0) strike(e, tg); else if (!tg) { e.tg = null; e.ramp = 0; } }
  }
  for (let i = G.pend.length - 1; i >= 0; i--) { const p = G.pend[i]; p.t -= dt; if (p.t <= 0) { G.pend.splice(i, 1); if (!p.tg.dead) hurt(p.src, p.tg, p.dmg); } }
  for (let i = G.lp.length - 1; i >= 0; i--) {
    const p = G.lp[i], d = Math.hypot(p.vx, p.vy) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.left -= d; let end = p.left <= 0;
    for (const e of G.ents) if (e.team !== p.src.team && !e.dead && !isStruct(e) && !p.hitS.has(e.id) && dist(p, e) < p.w + e.r) { p.hitS.add(e.id); hurt(p.src, e, p.dmg); if (p.slow) e.slowU = G.t + p.slow; if (!p.pierce) { end = true; break; } }
    if (end) { G.lp.splice(i, 1); emit(['pend', p.pid]); }
  }
  for (let i = G.zones.length - 1; i >= 0; i--) { const z = G.zones[i]; z.t -= dt; if (z.t <= 0) { G.zones.splice(i, 1); for (const e of G.ents) if (e.team !== z.src.team && !e.dead && !isStruct(e) && dist(z, e) < z.rad + e.r) { hurt(z.src, e, z.dmg); if (z.slow) e.slowU = G.t + z.slow; } emit(['boom', z.x, z.y, z.rad]); } }
  for (let i = G.ents.length - 1; i >= 0; i--) { const e = G.ents[i]; if (e.dead && e.ty !== 'h' && !isStruct(e)) { G.ents.splice(i, 1); G.map.delete(e.id); } }
}
function moveTo(e, tx, ty, sp, dt) { const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1; e.x += dx / d * sp * dt; e.y = clamp(e.y + dy / d * sp * dt, LY0, LY1); if (Math.abs(dx) > 2) e.dir = dx > 0 ? 1 : -1; e.ph += dt * sp * 0.075; e.mov = true; }
function minionStep(e, dt) {
  e.mov = false; if (G.t < e.stunU) return; const sp = e.ms * (G.t < e.slowU ? 0.55 : 1), tg = nearest(e, 240);
  if (tg) { if (dist(e, tg) <= e.rng + tg.r) { if (e.at <= 0) strike(e, tg); } else moveTo(e, tg.x, tg.y, sp, dt); }
  else moveTo(e, e.x + e.dir * 100, e.ly, sp, dt);
  for (const o of G.ents) if (o !== e && o.ty === 'm' && !o.dead && o.team === e.team) { const d = dist(e, o); if (d < 26 && d > 0.01) { e.x += (e.x - o.x) / d * 20 * dt; e.y = clamp(e.y + (e.y - o.y) / d * 20 * dt, LY0, LY1); } }
}
function heroStep(h, dt) {
  h.mov = false;
  if (h.dead) { h.resp -= dt; if (h.resp <= 0) { h.dead = false; h.hp = h.mhp; h.x = h.team ? WW - 240 : 240; h.y = LYC + (h.slot ? 45 : -45); h.by = {}; emit(['rec', h.id]); } return; }
  const home = h.team ? h.x > WW - 340 : h.x < 340;
  h.hp = Math.min(h.mhp, h.hp + (h.reg + (home ? h.mhp * 0.16 : 0)) * dt);
  for (let i = 0; i < 3; i++) if (h.cd[i] > 0) h.cd[i] -= dt;
  if (G.t < h.stunU) { h.dash = null; return; }
  if (h.ai) aiThink(h, dt);
  if (h.dash) {
    const d = h.dash; h.x = clamp(h.x + d.vx * dt, 60, WW - 60); h.y = clamp(h.y + d.vy * dt, LY0, LY1); d.t -= dt; h.mov = true; h.ph += dt * 30;
    for (const e of G.ents) if (e.team !== h.team && !e.dead && !isStruct(e) && !d.hitS.has(e.id) && dist(h, e) < 46 + e.r) { d.hitS.add(e.id); hurt(h, e, d.dmg); if (d.stun) e.stunU = G.t + d.stun; }
    if (d.t <= 0) h.dash = null; return;
  }
  const sp = h.ms * (G.t < h.slowU ? 0.58 : 1) * (G.t < h.buffU ? h.bMs : 1), moving = h.mvx || h.mvy;
  if (h.recall > 0) { if (moving || h.hold || G.t - h.dmgT < 0.3) h.recall = 0; else { h.recall -= dt; if (h.recall <= 0) { h.x = h.team ? WW - 240 : 240; h.y = LYC; emit(['rec', h.id]); } return; } }
  if (h.hold || !moving) {
    const tg = nearest(h, h.rng + (h.hold ? 330 : 20), h.hold ? null : o => !isStruct(o) || true);
    if (tg) { if (dist(h, tg) <= h.rng + tg.r) { h.dir = tg.x >= h.x ? 1 : -1; if (h.at <= 0) strike(h, tg); } else if (h.hold) moveTo(h, tg.x, tg.y, sp, dt); }
    else if (h.hold && moving) { h.x = clamp(h.x + h.mvx * sp * dt, 60, WW - 60); h.y = clamp(h.y + h.mvy * sp * dt, LY0, LY1); if (h.mvx) h.dir = h.mvx > 0 ? 1 : -1; h.ph += dt * sp * 0.075; h.mov = true; }
  } else { h.x = clamp(h.x + h.mvx * sp * dt, 60, WW - 60); h.y = clamp(h.y + h.mvy * sp * dt, LY0, LY1); if (Math.abs(h.mvx) > 0.15) h.dir = h.mvx > 0 ? 1 : -1; h.ph += dt * sp * 0.075; h.mov = true; }
}
function aiThink(h, dt) {
  h.aiT -= dt; if (h.aiT > 0) return; h.aiT = 0.22;
  const fw = h.team ? -1 : 1, homeX = h.team ? WW - 230 : 230, b = AIB[h.hk];
  if (h.items.length < 6) { const it = b[h.items.length % b.length]; if (h.gold >= ITEMS[it].cost) buy(h, it); }
  const hf = h.hp / h.mhp; if (h.retreat) { if (hf > 0.85) h.retreat = false; } else if (hf < 0.27) h.retreat = true;
  const go = x => { h.mvx = Math.abs(x - h.x) < 24 ? 0 : Math.sign(x - h.x); h.mvy = Math.abs(h.y - (LYC + (h.slot ? 40 : -40))) > 30 ? Math.sign(LYC + (h.slot ? 40 : -40) - h.y) * 0.5 : 0; };
  h.hold = false; h.mvx = h.mvy = 0;
  if (h.retreat) { go(homeX); return; }
  // no meterse bajo una torre sin súbditos que la distraigan
  for (const t of G.ents) if (isStruct(t) && t.team !== h.team && !t.dead && dist(h, t) < t.rng + 70) { const cover = G.ents.some(m => m.ty === 'm' && m.team === h.team && !m.dead && dist(m, t) < t.rng); if (!cover || (t.tg === h && hf < 0.6)) { go(h.x - fw * 200); return; } }
  const foeH = nearest(h, 440, e => e.ty === 'h'), foe = nearest(h, 400), ab = HEROES[h.hk].ab;
  if (foeH && (hf > 0.42 || foeH.hp / foeH.mhp < hf)) {
    const d = dist(h, foeH);
    for (let i = 2; i >= 0; i--) { const a = ab[i]; if (h.cd[i] > 0 || (i === 2 && h.lv < 4)) continue; const ok = a.ty === 'line' || a.ty === 'ground' ? d < a.rng : a.ty === 'dash' ? d < a.dist + 50 && d > 70 : a.ty === 'aoe' ? d < a.rad : a.ty === 'buff' ? d < 320 : false; if (ok && cast(h, i)) break; }
    h.hold = true; return;
  }
  for (let i = 0; i < 3; i++) { const a = ab[i]; if (a.ty === 'heal' && h.cd[i] <= 0 && G.heroes.some(o => o.team === h.team && !o.dead && o.hp / o.mhp < 0.6 && dist(h, o) < a.rad)) cast(h, i); else if (a.ty === 'aoe' && i < 2 && h.cd[i] <= 0 && G.ents.filter(e => e.team !== h.team && !e.dead && e.ty === 'm' && dist(h, e) < a.rad).length >= 3) cast(h, i); }
  if (foe) { h.hold = true; return; }
  let front = null; for (const m of G.ents) if (m.ty === 'm' && m.team === h.team && !m.dead && (front === null || (m.x - front) * fw > 0)) front = m.x;
  const safe = G.ents.filter(t => t.ty === 't' && t.team === h.team && !t.dead).sort((a, b) => a.ord - b.ord)[0];
  go(front !== null ? front - fw * (h.rng > 120 ? 150 : 50) : safe ? safe.x - fw * 60 : homeX);
}

/* ───────────── Efectos ───────────── */
function part(o) { G.fx.push(Object.assign({ ty: 'p', vx: 0, vy: 0, g: 0, t: 0, max: 0.5, s: 4, c: '#ffffff' }, o)); }
function fxHit(x, y, c) { for (let i = 0; i < 5; i++) part({ x, y, vx: rnd(-90, 90), vy: rnd(-110, 60), g: 300, max: rnd(0.2, 0.4), s: rnd(2, 4.5), c }); part({ ty: 'ring', x, y, max: 0.18, s: 16, c }); }
function fxPoof(x, y) { for (let i = 0; i < 9; i++) part({ x: x + rnd(-14, 14), y: y + rnd(-14, 18), vx: rnd(-40, 40), vy: rnd(-60, -10), max: rnd(0.4, 0.7), s: rnd(7, 13), c: i % 3 ? '#efe6d2' : '#5b5148', ty: 'smoke' }); }
function fxBoom(x, y, s) {
  if (onScreen(x)) { G.shake = Math.max(G.shake, 8 * s); sfx('boom'); }
  part({ ty: 'flash', x, y, max: 0.22, s: 110 * s }); part({ ty: 'ring', x, y, max: 0.4, s: 120 * s, c: '#fff1c0' });
  for (let i = 0; i < 18 * s; i++) { const a = rnd(0, TAU), v = rnd(80, 340) * s; part({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 60, g: 380, max: rnd(0.35, 0.8), s: rnd(3, 6), c: ['#ffd34d', '#ff7a3a', '#1a1512', '#7fe0ff'][i % 4] }); }
  for (let i = 0; i < 6 * s; i++) part({ x: x + rnd(-30, 30) * s, y: y + rnd(-20, 20) * s, vx: rnd(-30, 30), vy: rnd(-50, -15), max: rnd(0.6, 1.1), s: rnd(12, 22) * s, c: '#5b5148', ty: 'smoke' });
}
function fxText(x, y, txt, c, size) { G.fx.push({ ty: 'txt', x, y, vy: -46, vx: 0, g: 0, t: 0, max: 0.9, txt, c: c || '#fff3b0', s: size || 21 }); }
function text(s, x, y, size, col, align, stroke) {
  ctx.font = size + 'px ' + FONT; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = INK; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

/* ───────────── Red ───────────── */
function snapshot() {
  const E = [];
  for (const e of G.ents) {
    const fl = (e.mov ? 1 : 0) | (G.t < e.slowU ? 2 : 0) | (G.t < e.stunU ? 4 : 0) | (e.dead ? 8 : 0) | (G.t < e.buffU ? 16 : 0) | (e.recall > 0 ? 32 : 0) | (e.dir > 0 ? 64 : 0) | (e.shield > 0 ? 128 : 0);
    if (e.ty === 'h') E.push([e.id, 'h', e.hk, e.team, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.mhp, fl, e.lv, Math.ceil(e.resp), e.slot, e.human, e.kills, e.deaths, e.assists]);
    else if (e.ty === 'm') E.push([e.id, 'm', e.kind, e.team, Math.round(e.x), Math.round(e.y), Math.round(e.hp), Math.round(e.mhp), fl]);
    else E.push([e.id, e.ty, e.ord, e.team, e.x, e.y, Math.round(e.hp), e.mhp, fl]);
  }
  const h = G.heroes[1];
  return { q: ++G.q, t: Math.round(G.t * 10) / 10, st: G.st, sc: G.score, E, ev: G.evs.slice(-26), ak: G.lastAct, p: h ? { g: Math.floor(h.gold), xp: Math.round(h.xp), it: h.items, cd: h.cd.map(c => Math.max(0, Math.round(c * 10) / 10)), cm: HEROES[h.hk].ab.map(a => Math.round(a.cd * (1 - h.cdr) * 10) / 10), rc: Math.round(h.recall * 10) / 10 } : null };
}
function applySnap(s) {
  G.q = s.q; G.t = s.t; if (s.st !== G.st && s.st !== 'play') sfx(s.st === 'win' ? 'win' : 'lose'); G.st = s.st; G.score = s.sc;
  const seen = new Set();
  for (const r of s.E) {
    let e = G.map.get(r[0]); seen.add(r[0]);
    if (!e) {
      e = { id: r[0], ty: r[1], team: r[3], x: r[4], y: r[5], hit: -9, sh: 0, ph: Math.random() * 6, born: T, at: 0, slowU: 0, stunU: 0, buffU: 0, shield: 0, dir: r[3] ? -1 : 1 };
      if (r[1] === 'h') { e.hk = r[2]; e.k = HEROES[r[2]].k; e.r = 24; e.rng = HEROES[r[2]].rng; e.slot = r[11]; e.human = r[12]; e.items = []; e.cd = [0, 0, 0]; }
      else if (r[1] === 'm') { e.kind = r[2]; e.r = r[2] === 2 ? 22 : 15; e.rng = r[2] === 1 ? 195 : 58; } else { e.ord = r[2]; e.r = r[1] === 't' ? 44 : 70; e.rng = 310; }
      G.map.set(e.id, e); G.ents.push(e);
    }
    const fl = r[8]; if (r[6] < e.hp - 0.5) e.hit = T; e.tx = r[4]; e.ty2 = r[5]; e.hp = r[6]; e.mhp = r[7]; e.mov = !!(fl & 1); e.fSlow = !!(fl & 2); e.fStun = !!(fl & 4); e.fBuff = !!(fl & 16); e.fRec = !!(fl & 32); e.fShield = !!(fl & 128); e.dir = fl & 64 ? 1 : -1;
    const wasDead = e.dead; e.dead = !!(fl & 8); if (wasDead && !e.dead) { e.x = r[4]; e.y = r[5]; }
    if (r[1] === 'h') { e.lv = r[9]; e.resp = r[10]; e.kills = r[13]; e.deaths = r[14]; e.assists = r[15]; }
  }
  for (let i = G.ents.length - 1; i >= 0; i--) if (!seen.has(G.ents[i].id)) { G.map.delete(G.ents[i].id); G.ents.splice(i, 1); }
  G.heroes = G.ents.filter(e => e.ty === 'h'); G.mine = G.heroes.find(h => h.human === 1) || null; G.priv = s.p;
  if (G.mine && s.p) { G.mine.gold = s.p.g; G.mine.xp = s.p.xp; G.mine.items = s.p.it; G.mine.cd = s.p.cd; G.mine.cm = s.p.cm; G.mine.recall = s.p.rc; }
  for (const a of s.ev) if (a[0] > G.evSeen) { G.evSeen = a[0]; playEv(a); }
  G.acts = G.acts.filter(a => a.i > s.ak);
}
let netT = 0, inT = 0, inSig = '';
function act(o) { if (G.role === 'guest') { o.i = ++G.actId; G.acts.push(o); if (G.acts.length > 12) G.acts.shift(); Net.set({ a: G.acts.slice() }); } else doAct(G.heroes[0], o); }
function doAct(h, o) { if (!h || G.st !== 'play') return; if (o.k === 'c') cast(h, o.n | 0); else if (o.k === 'b') buy(h, String(o.it)); else if (o.k === 'r') { if (!h.dead) h.recall = 4; } }
function netTick(dt) {
  if (G.role === 'solo' || !Net.ok) return;
  const ps = Net.peers();
  if (G.role === 'host') {
    const g = ps.find(p => !p.me && p.p.g === G.code && p.p.r === 'g' && (!G.guestPeer || p.id === G.guestPeer || G.paused || T - G.guestSeen > 2.5));
    if (g) {
      if (G.guestPeer !== g.id) { G.guestPeer = g.id; G.lastAct = 0; }
      if (G.paused) { G.paused = false; G.toast = { txt: '¡Reconectado! Sigue la partida.', t0: T }; }
      G.guestSeen = T; G.pick[1] = PICKS.includes(g.p.pk) ? g.p.pk : null; G.rdy[1] = !!g.p.rd;
      const h = G.heroes[1];
      if (G.scene === 'play' && h && h.human === 1) {
        const mv = g.p.mv; if (Array.isArray(mv)) { const l = Math.hypot(+mv[0] || 0, +mv[1] || 0); h.mvx = l > 1 ? mv[0] / l : +mv[0] || 0; h.mvy = l > 1 ? mv[1] / l : +mv[1] || 0; h.hold = !!mv[2]; }
        if (Array.isArray(g.p.a)) for (const a of g.p.a) { if (!a || a.i <= G.lastAct) continue; G.lastAct = a.i; doAct(h, a); }
      }
    } else if (G.guestPeer && T - G.guestSeen > 2.5) { if (G.scene === 'play' && G.st === 'play' && G.heroes[1] && G.heroes[1].human === 1) { G.paused = true; G.heroes[1].mvx = G.heroes[1].mvy = 0; G.heroes[1].hold = false; } else if (T - G.guestSeen > 6) { G.guestPeer = null; G.pick[1] = null; G.rdy[1] = false; } }
    netT -= dt; if (netT <= 0) { netT = 0.066; const msg = { g: G.code, r: 'h', gp: G.guestPeer, st: G.scene === 'play' ? G.st : 'pick', pk: G.pick[0], rd: G.rdy[0], s: G.scene === 'play' ? snapshot() : null }; Net.set(msg); }
  } else {
    const h = ps.find(p => !p.me && p.p.g === G.code && p.p.r === 'h');
    if (h) {
      G.hostSeen = T; G.everSeen = true; if (G.offline) { G.offline = false; G.toast = { txt: '¡Reconectado! Sigue la partida.', t0: T }; }
      const my = Net.myId(); G.linked = h.p.gp === my; G.pick[0] = h.p.pk || null; G.rdy[0] = !!h.p.rd;
      if (h.p.gp && h.p.gp !== my && T - G.joinT > 3) return leaveToMenu('Esa partida ya está completa.');
      if (G.linked && h.p.s && h.p.s.q !== G.q) { if (G.scene !== 'play') { G.ents = []; G.map.clear(); G.fx = []; G.vp = []; G.evSeen = h.p.s.ev.length ? h.p.s.ev[0][0] - 1 : 0; setScene('play'); } applySnap(h.p.s); }
      if (G.linked && !h.p.s && G.scene === 'play') { setScene('pick'); G.rdy[1] = false; Net.set({ rd: false }); }
    } else if (Net.err && !G.everSeen) return leaveToMenu(Net.err);
    else if (!G.everSeen) { if (T - G.hostSeen > 25) return leaveToMenu('No se pudo conectar con esa partida.'); }
    else if (T - G.hostSeen > 2.5) G.offline = true;
    inT -= dt; if (inT <= 0 && G.scene === 'play') { inT = 0.05; const m = [Math.round(G.mv[0] * 100) / 100, Math.round(G.mv[1] * 100) / 100, G.hold ? 1 : 0], sig = m.join(); if (sig !== inSig) { inSig = sig; Net.set({ mv: m }); } }
  }
}

/* ───────────── Escenario ───────────── */
let bgFar = null, bgGnd = null, paper = null; const TILE = 1200;
function resize() {
  SW = innerWidth; SH = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  const cs = getComputedStyle($('safe')); SAFE = { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  const UW = SW - SAFE.l - SAFE.r, UH = SH - SAFE.t - SAFE.b; ROT = UH > UW; const LW = ROT ? UH : UW, LH = ROT ? UW : UH;
  SC = LH / H; W = LW / SC; OX = OY = 0; if (W < 900) { SC = LW / 900; W = 900; OY = (LH / SC - H) / 2; } if (W > 1300) { OX = (W - 1300) / 2; W = 1300; }
  cv.width = Math.round(SW * DPR); cv.height = Math.round(SH * DPR); cv.style.width = SW + 'px'; cv.style.height = SH + 'px';
  if (!bgFar) buildBg();
}
function buildBg() {
  const mk = h => { const c = document.createElement('canvas'); c.width = TILE * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2); return [c, x]; };
  let s = 7; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647, keep = ctx; let c;
  const ink = (pts, a, w) => { c.globalAlpha = a; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = w; c.stroke(); c.globalAlpha = 1; };
  const wash = (x, y, w, h, col, a) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fill(); c.globalAlpha = 1; };
  // lejanía: cielo en reserva y montañas en aguada (se repite sin costura)
  [bgFar, c] = mk(230); ctx = c; const HZ = 222;
  let g = c.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#d9cba6'); g.addColorStop(1, '#efe6cc'); c.fillStyle = g; c.fillRect(0, 0, TILE, 230);
  const peak = (x, w, h, a, tone) => { for (const ox of [0, TILE, -TILE]) { c.beginPath(); c.moveTo(x + ox - w, HZ); c.bezierCurveTo(x + ox - w * 0.75, HZ - h * 0.5, x + ox - w * 0.45, HZ - h * 1.05, x + ox - w * 0.1, HZ - h); c.bezierCurveTo(x + ox + w * 0.15, HZ - h * 1.12, x + ox + w * 0.5, HZ - h * 0.6, x + ox + w, HZ); c.closePath(); const q = c.createLinearGradient(0, HZ - h, 0, HZ); q.addColorStop(0, `rgba(${tone},${a})`); q.addColorStop(0.75, `rgba(${tone},${a * 0.35})`); q.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = q; c.fill(); } };
  for (let x = 0; x < TILE; x += 66) peak(x + rr() * 30, 30 + rr() * 22, 110 + rr() * 80, 0.2, '52,66,72');
  for (let x = 0; x < TILE; x += 100) peak(x + rr() * 40, 34 + rr() * 26, 80 + rr() * 70, 0.38, '38,50,54');
  for (let x = 40; x < TILE; x += 160) { const px = x + rr() * 60, h = 50 + rr() * 40; peak(px, 50 + rr() * 24, h, 0.6, '26,34,36'); for (let i = 0; i < 3; i++) { const tx = px - 14 + i * 13, ty = HZ - h * (0.92 - Math.abs(i - 1) * 0.22); ink([tx, ty, tx, ty - 10], 0.7, 1.3); for (let j = 0; j < 3; j++) ink([tx - 6 + j, ty - 3 - j * 3, tx + 6 - j, ty - 3 - j * 3], 0.65, 1.6); } }
  for (let x = 0; x < TILE; x += 120) for (const ox of [0, TILE, -TILE]) wash(x + ox + rr() * 70, HZ - 8 - rr() * 16, 90, 10, '#f3ecd6', 0.7);
  // suelo: pradera en aguada y camino de tierra pincelado
  [bgGnd, c] = mk(H - 215); ctx = c; const Y = y => y - 215;
  c.fillStyle = '#b3b984'; c.fillRect(0, 0, TILE, H);
  for (let i = 0; i < 110; i++) for (const ox of [0, TILE, -TILE]) wash(rr() * TILE + ox, rr() * (H - 215), 50 + rr() * 90, 8 + rr() * 16, i % 3 ? '#9fae74' : '#c9c996', 0.16);
  c.fillStyle = '#d2c296'; c.fillRect(0, Y(LY0 - 12), TILE, LY1 - LY0 + 30);
  for (let i = 0; i < 70; i++) for (const ox of [0, TILE, -TILE]) wash(rr() * TILE + ox, Y(LY0) + rr() * (LY1 - LY0), 40 + rr() * 70, 5 + rr() * 9, i % 2 ? '#c2b085' : '#dfd2aa', 0.3);
  for (const y of [LY0 - 12, LY1 + 18]) { const p = []; for (let x = 0; x <= TILE; x += 40) p.push(x, Y(y) + Math.sin(x / TILE * TAU * 3) * 3); ink(p, 0.45, 2.2); }
  for (let i = 0; i < 150; i++) { const x = rr() * TILE, up = rr() < 0.4, y = up ? Y(222 + rr() * (LY0 - 240)) : Y(LY1 + 24 + rr() * (H - LY1 - 30)); ink([x, y, x - 2, y - 7], 0.45, 1.3); ink([x + 3, y, x + 6, y - 6], 0.4, 1.2); if (rr() < 0.2) { E(x + 8, y - 2, 2.4, 2.4, '#cf3b2e', 0); } }
  for (let i = 0; i < 9; i++) { const x = rr() * TILE, y = Y(LY0 + rr() * (LY1 - LY0)); E(x, y, 7 + rr() * 6, 4 + rr() * 3, '#8f8a7f', 1.6); }
  ctx = keep;
  paper = document.createElement('canvas'); paper.width = paper.height = 384; c = paper.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 384, 384);
  for (let i = 0; i < 46; i++) { const x = rr() * 384, y = rr() * 384, r = 30 + rr() * 70; for (const [ox, oy] of [[0, 0], [384, 0], [-384, 0], [0, 384], [0, -384]]) { const q = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, i % 3 ? 'rgba(120,96,60,.10)' : 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(120,96,60,0)'); c.fillStyle = q; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
  for (let i = 0; i < 520; i++) { const x = rr() * 384, y = rr() * 384, a = rr() * TAU, l = 4 + rr() * 14; c.strokeStyle = `rgba(90,70,40,${0.05 + rr() * 0.09})`; c.lineWidth = 0.6 + rr() * 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
}
function drawBack() {
  const fx = -((G.cam * 0.35) % TILE); for (let x = fx; x < W; x += TILE) ctx.drawImage(bgFar, x, -6, TILE, 230);
  ctx.globalAlpha = 0.9; E(W * 0.8 - G.cam * 0.05, 60, 26, 26, '#cf3b2e', 0); ctx.globalAlpha = 1;
  const gx = -(G.cam % TILE); for (let x = gx; x < W; x += TILE) ctx.drawImage(bgGnd, x, 215, TILE, H - 215);
  for (let i = 0; i < 4; i++) { const x = (i * 330 + T * (5 + i * 2) - G.cam * 0.5) % (W + 300); ctx.globalAlpha = 0.5; ctx.fillStyle = '#f3ecd6'; ctx.beginPath(); ctx.ellipse((x + W + 300) % (W + 300) - 150, 196 + i * 9, 110, 9, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // zonas de base (fuente de curación)
  for (const tm of [0, 1]) { const bx = (tm ? WW - 170 : 170) - G.cam; if (bx > -400 && bx < W + 400) { ctx.globalAlpha = 0.16 + Math.sin(T * 2) * 0.04; E(bx, LYC + 30, 190, 110, tm ? '#cf3b2e' : '#3fbf8f', 0); ctx.globalAlpha = 1; } }
}
function drawPaper() {
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ctx.createPattern(paper, 'repeat'); ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgb(196,170,120)'); ctx.fillStyle = g; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600); ctx.restore();
}
function dTower(team, hpf, sh) {
  shadow(0, 4, 56); const body = team ? '#e9e2cf' : '#b5402f', roof = team ? '#3a3f4a' : '#26323a', trim = team ? '#8a8078' : '#e8b63a';
  P([-44, 0, 44, 0, 34, -34, -34, -34], '#9c968a'); L([-38, -12, 38, -12], INK, 1.2); L([-36, -24, 36, -24], INK, 1.2);
  for (let i = 0; i < 3; i++) { const w = 30 - i * 6, y = -34 - i * 38; R(-w, y - 30, w * 2, 30, 2, body); R(-6, y - 22, 12, 16, team ? 1 : 6, '#1a1512', 1.5); if (!team) { L([-w + 5, y - 28, -w + 5, y - 2], trim, 2); L([w - 5, y - 28, w - 5, y - 2], trim, 2); }
    ctx.beginPath(); ctx.moveTo(-w - 20, y - 26); ctx.quadraticCurveTo(-w * 0.5, y - 32, 0, y - (team ? 46 : 50)); ctx.quadraticCurveTo(w * 0.5, y - 32, w + 20, y - 26); ctx.quadraticCurveTo(w + 8, y - 36 + (team ? 4 : 0), w, y - 36); ctx.lineTo(-w, y - 36); ctx.quadraticCurveTo(-w - 8, y - 36 + (team ? 4 : 0), -w - 20, y - 26); ctx.closePath(); ctx.fillStyle = K(roof); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = K(OUT); ctx.stroke(); }
  L([0, -158, 0, -176], INK, 2.5); E(0, -178, 5 + sh * 4, 5 + sh * 4, team ? '#cf3b2e' : '#e8b63a', 2);
  if (team) { L([24, -150, 24, -196], INK, 2.5); R(25, -196, 20, 30, 1, '#f6f1e4', 1.8); E(35, -186, 3, 3, '#2c3350', 0); E(31, -178, 3, 3, '#2c3350', 0); E(39, -178, 3, 3, '#2c3350', 0); }
  else { ctx.save(); ctx.translate(-34, -40); ctx.rotate(Math.sin(T * 1.6) * 0.1); L([0, 0, 0, 8], INK, 1.5); E(0, 16, 7, 9, '#e2412f', 1.8); ctx.restore(); }
  if (hpf < 0.5) { ctx.globalAlpha = 0.6; for (let i = 0; i < 3; i++) E(-10 + i * 12 + Math.sin(T * 2 + i) * 4, -110 - ((T * 30 + i * 30) % 60), 10, 10, '#5b5148', 0); ctx.globalAlpha = 1; L([-14, -60, -4, -44, -12, -30], INK, 2); }
}
function dNexus(team, hpf) {
  shadow(0, 8, 96);
  if (!team) { // puerta de la muralla con la perla del dragón
    R(-80, -70, 160, 76, 3, '#a59c8f'); for (let y = -58; y < 0; y += 14) L([-78, y, 78, y], INK, 1.1); R(-26, -52, 52, 58, 20, '#4a2f1c'); L([0, -50, 0, 4], INK, 1.5);
    for (let x = -80; x < 80; x += 32) R(x, -84, 22, 16, 2, '#b9b0a2', 2.2);
    R(-50, -128, 100, 46, 2, '#b5402f'); ctx.beginPath(); ctx.moveTo(-92, -122); ctx.quadraticCurveTo(-40, -132, 0, -170); ctx.quadraticCurveTo(40, -132, 92, -122); ctx.quadraticCurveTo(70, -136, 56, -138); ctx.lineTo(-56, -138); ctx.quadraticCurveTo(-70, -136, -92, -122); ctx.closePath(); ctx.fillStyle = K('#26323a'); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = K(OUT); ctx.stroke();
    const p = 1 + Math.sin(T * 3) * 0.08; ctx.globalAlpha = 0.35; E(0, -104, 26 * p, 26 * p, '#3fbf8f', 0); ctx.globalAlpha = 1; E(0, -104, 15, 15, '#3fbf8f', 2.5); E(-4, -109, 5, 3.5, '#f3ecd6', 0);
  } else { // campamento: tienda de mando, tambor y estandarte
    P([-86, 0, 86, 0, 60, -74, -60, -74], '#e9e2cf'); P([-96, -66, 0, -128, 96, -66, 0, -84], '#3a3f4a'); L([-60, -40, 60, -40], '#b5402f', 5); R(-22, -52, 44, 56, 3, '#2c3350');
    E(0, -26, 12, 12, '#f6f1e4', 0); E(0, -32, 3.6, 3.6, '#2c3350', 0); E(-5, -22, 3.6, 3.6, '#2c3350', 0); E(5, -22, 3.6, 3.6, '#2c3350', 0);
    L([70, 0, 70, -190], INK, 3.5); const w = Math.sin(T * 3) * 4; P([71, -190, 116 + w, -184, 112 + w, -120, 71, -126], '#cf3b2e', 2.2); E(92 + w * 0.5, -155, 11, 11, '#f6f1e4', 0);
    E(-74, -16, 18, 20, '#8a5a2b'); E(-74, -16, 12, 14, '#f6ead0', 1.8);
  }
  if (hpf < 0.5) { ctx.globalAlpha = 0.6; for (let i = 0; i < 4; i++) E(-30 + i * 20 + Math.sin(T * 2 + i) * 4, -120 - ((T * 30 + i * 30) % 70), 12, 12, '#5b5148', 0); ctx.globalAlpha = 1; }
}
function drawEnt(e, ghost) {
  const x = e.x - G.cam; if (x < -160 || x > W + 160) return;
  if (isStruct(e)) { if (e.dead) { ctx.save(); ctx.translate(x, e.y + (e.ty === 't' ? 60 : 30)); shadow(0, 0, 50); for (let i = 0; i < 6; i++) E(-36 + i * 14, -6 - (i % 2) * 8, 13, 9, '#8f8a7f', 2); ctx.restore(); return; } ctx.save(); ctx.translate(x + (T - e.hit < 0.12 ? Math.sin(T * 90) * 2 : 0), e.y + (e.ty === 't' ? 60 : 30)); setTint(T - e.hit < 0.08 ? 0.4 : 0); if (e.ty === 't') dTower(e.team, e.hp / e.mhp, e.sh); else dNexus(e.team, e.hp / e.mhp); setTint(0); ctx.restore(); return; }
  if (e.dead && !ghost) return;
  const hk = T - e.hit < 0.09 ? 1 : 0, age = T - e.born, pop = age < 0.3 ? 0.5 + age / 0.6 : 1, sc = e.ty === 'h' ? 1.08 : e.kind === 2 ? 0.86 : 0.62;
  const boil = Math.sin(Math.floor(T * 7 + e.id * 1.7) * 12.9898) * 0.012, slow = e.fSlow || G.t < e.slowU, stun = e.fStun || G.t < e.stunU, buff = e.fBuff || G.t < e.buffU, sq = e.mov ? Math.sin(e.ph * 2) * 0.03 : Math.sin(T * 2.4 + e.id) * 0.018;
  const ally = e.team === 0, def = ally; // los aliados usan los modelos de defensores (miran a la derecha por defecto)
  ctx.save(); ctx.translate(x + hk * -e.dir * 3, e.y); ctx.rotate(boil);
  if ((e.fShield || e.shield > 0)) { ctx.globalAlpha = 0.35 + Math.sin(T * 6) * 0.08; E(0, -34 * sc, 40 * sc, 48 * sc, '#3fbf8f', 2); ctx.globalAlpha = 1; }
  if (buff) { ctx.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { const a = T * 5 + i * 2.1; E(Math.cos(a) * 26, -30 + Math.sin(a) * 10, 4, 4, '#e8b63a', 0); } ctx.globalAlpha = 1; }
  ctx.scale(e.dir * sc * pop * (1 + hk * 0.06 - sq), sc * pop * (1 - hk * 0.05 + sq));
  if (hk) setTint(0.75); else if (slow) setTint(0.45, [110, 190, 255]); else if (stun) setTint(0.35, [240, 220, 120]);
  BLINK = (T * 0.8 + e.id * 0.53) % 3.1 < 0.12; const sh = Math.max(0, e.sh);
  if (e.ty === 'h') { if (def) { WALK = e.mov ? e.ph : 0; ctx.translate(sh * 3, 0); drawUnit(e.k, T + e.id, e.slot, sh, 1); WALK = 0; } else { ctx.translate(Math.sin(sh * Math.PI) * 6, 0); drawEnemy(e.k, e.mov ? e.ph : 0, 1 - sh, false); } }
  else if (def) { WALK = e.mov ? e.ph : 0; drawUnit(e.kind === 1 ? 'a' : e.kind === 2 ? 'p' : 'm', T + e.id, 0, sh, 1); WALK = 0; }
  else drawEnemy(e.kind === 1 ? 'f' : e.kind === 2 ? 's' : 'a', e.mov ? e.ph : 0, 1 - sh, false);
  setTint(0); BLINK = false; ctx.restore();
  if (stun) for (let i = 0; i < 3; i++) { const a = T * 6 + i * 2.1; E(x + Math.cos(a) * 14, e.y - 84 * sc + Math.sin(a) * 4, 3, 3, '#e8b63a', 1); }
  if (e.fRec || e.recall > 0) { ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.ellipse(x, e.y, 34, 11, 0, 0, TAU); ctx.strokeStyle = '#3d6fb8'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -T * 40; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
}
function drawBars() {
  for (const e of G.ents) {
    if (e.dead) continue; const x = e.x - G.cam; if (x < -80 || x > W + 80) continue;
    const st = isStruct(e), w = e.ty === 'h' ? 64 : st ? 90 : e.kind === 2 ? 40 : 28, y = e.y - (e.ty === 'h' ? 100 : e.ty === 't' ? 128 : e.ty === 'n' ? 150 : e.kind === 2 ? 76 : 54), h = e.ty === 'h' || st ? 8 : 5;
    if (e.ty === 'm' && e.hp >= e.mhp) continue;
    R(x - w / 2, y, w, h, 2, INK, 0); const col = e.team ? '#cf3b2e' : e === G.mine ? '#3fbf8f' : '#3d8fb8'; R(x - w / 2 + 1.2, y + 1.2, (w - 2.4) * clamp(e.hp / e.mhp, 0, 1), h - 2.4, 1.5, col, 0);
    if (e.ty === 'h') { E(x - w / 2 - 9, y + 4, 10, 10, e.team ? '#b5402f' : '#2fa07a', 2); text(String(e.lv), x - w / 2 - 9, y + 5, 15, PAPER, 'center'); text(HEROES[e.hk].n + (e.human >= 0 && e !== G.mine ? ' ★' : ''), x, y - 10, 15, e === G.mine ? '#f3ecd6' : '#e6dcc0', 'center', true); }
    if (st && !vulnerableView(e)) text('Protegida', x, y - 10, 15, PAPER, 'center', true);
  }
}
function vulnerableView(s) { for (const e of G.ents) if (isStruct(e) && e.team === s.team && e.ord < s.ord && !e.dead) return false; return true; }
function drawFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt; const k = f.t / f.max; if (k >= 1) { G.fx.splice(i, 1); continue; }
    if (f.vx !== undefined) { f.vy += (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; } const x = f.x - G.cam;
    switch (f.ty) {
      case 'p': ctx.globalAlpha = 1 - k * k; E(x, f.y, f.s * (1 - k * 0.5), f.s * (1 - k * 0.5), f.c, 0); break;
      case 'smoke': ctx.globalAlpha = (1 - k) * 0.7; E(x, f.y, f.s * (0.6 + k * 0.8), f.s * (0.6 + k * 0.8), f.c, 0); break;
      case 'ring': ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(x, f.y, f.s * (0.3 + k * 0.7), f.s * (0.3 + k * 0.7) * 0.5, 0, 0, TAU); ctx.strokeStyle = K(f.c); ctx.lineWidth = 6 * (1 - k) + 1; ctx.stroke(); break;
      case 'slash': ctx.globalAlpha = (1 - k) * 0.8; ctx.beginPath(); ctx.ellipse(x, f.y - 20, f.s * 0.8, f.s * 0.4, 0, k * 7, k * 7 + 3.6); ctx.strokeStyle = INK; ctx.lineWidth = 9 * (1 - k) + 2; ctx.lineCap = 'round'; ctx.stroke(); break;
      case 'flash': ctx.globalAlpha = 1 - k; E(x, f.y, f.s * (0.5 + k * 0.5), f.s * (0.5 + k * 0.5) * 0.7, '#fff8dc', 0); break;
      case 'zone': ctx.globalAlpha = 0.25 + k * 0.3; ctx.beginPath(); ctx.ellipse(x, f.y, f.s, f.s * 0.5, 0, 0, TAU); ctx.fillStyle = K(f.team ? '#cf3b2e' : '#e8b63a'); ctx.fill(); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(x, f.y, f.s * k, f.s * 0.5 * k, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); for (let j = 0; j < 4; j++) L([x + Math.sin(j * 2.1 + f.x) * f.s * 0.6 + 30 * (1 - k), f.y - 300 * (1 - k) - j * 22, x + Math.sin(j * 2.1 + f.x) * f.s * 0.6 + 36 * (1 - k), f.y - 300 * (1 - k) - j * 22 - 26], INK, 2.5); break;
      case 'txt': ctx.globalAlpha = 1 - k * k; text(f.txt, x, f.y, f.s, f.c, 'center', true); break;
      case 'corpse': { const e = f.e; ctx.globalAlpha = 1 - k * k * k; if (isStruct(e)) { for (let j = 0; j < 4; j++) E(x + Math.sin(j * 3 + f.t * 3) * 40, e.y - 40 - k * 60 - j * 20, 20 + k * 20, 20 + k * 20, '#5b5148', 0); } else { const sv = e.x, sy = e.y; e.x = f.x - e.dir * k * 46; e.y = f.y - Math.sin(k * Math.PI) * 30; ctx.save(); ctx.translate(e.x - G.cam, e.y); ctx.rotate(-e.dir * k * 1.7); ctx.translate(-(e.x - G.cam), -e.y); setTint(0.3); const d = e.dead; drawEnt(e, true); e.dead = d; ctx.restore(); e.x = sv; e.y = sy; } break; }
    }
    ctx.globalAlpha = 1;
  }
}
function drawProj(dt) {
  for (let i = G.vp.length - 1; i >= 0; i--) {
    const p = G.vp[i]; let ang;
    if (p.hom) { const ty = p.tg.y - 34, dx = p.tg.x - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (p.tg.dead || d < p.sp * dt + 6) { fxHit(p.tg.x, ty, p.kind === 'ice' ? '#bfeaff' : '#f3ecd6'); if (onScreen(p.x)) sfx('hit'); G.vp.splice(i, 1); continue; } p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; ang = Math.atan2(dy, dx); }
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.left -= Math.hypot(p.vx, p.vy) * dt; if (p.left <= -40) { G.vp.splice(i, 1); continue; } ang = Math.atan2(p.vy, p.vx); }
    const x = p.x - G.cam, y = p.hom ? p.y : p.y - 34; ctx.save(); ctx.translate(x, y);
    if (p.kind === 'ice') { ctx.globalAlpha = 0.5; E(-Math.cos(ang) * 12, -Math.sin(ang) * 12, 10, 7, '#bfeaff', 0); ctx.globalAlpha = 1; E(0, 0, p.hom ? 8 : 13, p.hom ? 8 : 13, '#8fdcff', 2); E(-2, -3, 3.5, 3, '#ffffff', 0); }
    else if (p.kind === 'tw') { ctx.globalAlpha = 0.4; E(-Math.cos(ang) * 14, -Math.sin(ang) * 14, 12, 12, '#ffd34d', 0); ctx.globalAlpha = 1; E(0, 0, 9, 9, '#ff7a3a', 2); E(0, 0, 4, 4, '#fff3b0', 0); }
    else if (p.kind === 'shur') { ctx.rotate(T * 20); P([0, -11, 3, -3, 11, 0, 3, 3, 0, 11, -3, 3, -11, 0, -3, -3], '#3a3f4a', 1.8); }
    else { ctx.rotate(ang); const s = p.hom ? 1 : 1.5; ctx.scale(s, s); ctx.globalAlpha = 0.35; L([-46, 0, -16, 0], '#ffffff', 2.5); ctx.globalAlpha = 1; L([-16, 0, 4, 0], '#5a3a1c', 3); P([2, -4, 12, 0, 2, 4], '#e6ebf0', 1.5); L([-18, -3, -13, 0, -18, 3], '#cf3b2e', 2); }
    ctx.restore();
  }
}

/* ───────────── HUD táctil ───────────── */
const BTN = [];
const FS_OK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
function toggleFs() { const d = document, el = d.documentElement, on = d.fullscreenElement || d.webkitFullscreenElement; try { if (on) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); const lock = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }; if (p && p.then) p.then(lock).catch(() => {}); else lock(); } } catch (e) {} }
function button(x, y, w, h, label, fn, col, size) {
  const dn = G.btnDown === label ? 2 : 0; ctx.fillStyle = 'rgba(20,14,8,.3)'; rpath(x + 2, y + 4, w, h, 6); ctx.fill(); R(x, y + dn, w, h, 6, col || '#b5402f', 2.4);
  ctx.strokeStyle = 'rgba(243,236,214,.55)'; ctx.lineWidth = 1.2; rpath(x + 3.5, y + dn + 3.5, w - 7, h - 7, 3.5); ctx.stroke(); text(label, x + w / 2, y + dn + h / 2 + 1, size || 22, PAPER, 'center'); BTN.push({ x, y, w, h, fn, id: label });
}
function hangScroll(cx, w, h, k, y0) { const y = y0 || 100, hh = h * k; ctx.fillStyle = 'rgba(20,14,8,.3)'; ctx.fillRect(cx - w / 2 + 8, y + 8, w, hh); R(cx - w / 2, y, w, hh, 2, '#f1e7cc', 2.4); R(cx - w / 2 + 10, y + 12, w - 20, Math.max(0, hh - 24), 2, '#f8f1dc', 1.2); R(cx - w / 2 - 12, y - 8, w + 24, 14, 6, '#4a2f1c', 2.4); R(cx - w / 2 - 12, y + hh - 6, w + 24, 14, 6, '#4a2f1c', 2.4); }
function skillPos() { return [[W - 92, H - 92, 54], [W - 208, H - 62, 36], [W - 190, H - 156, 36], [W - 98, H - 212, 38], [W - 296, H - 46, 26]]; } // atacar, Q, W, R, volver
function drawHud(dt) {
  BTN.length = 0; const h = G.mine; if (!h) return;
  // retrato, vida, experiencia
  R(8, 8, 250, 62, 6, '#f1e7cc', 2.2); R(13, 13, 52, 52, 4, h.team ? '#e6cdb6' : '#d6dfc2', 1.5);
  ctx.save(); rpath(13, 13, 52, 52, 4); ctx.clip(); ctx.translate(37, 64); ctx.scale(0.6, 0.6); drawUnit(h.k, T, h.slot, 0, 1); ctx.restore();
  E(62, 60, 12, 12, '#b5402f', 2); text(String(h.lv), 62, 61, 18, PAPER, 'center');
  text(HEROES[h.hk].n + ' · ' + HEROES[h.hk].role, 74, 22, 17, INK, 'left');
  R(74, 32, 176, 14, 3, INK, 0); R(75.5, 33.5, 173 * clamp(h.hp / h.mhp, 0, 1), 11, 2, '#3fbf8f', 0); text(Math.max(0, Math.round(h.hp)) + ' / ' + h.mhp, 162, 40, 13, PAPER, 'center');
  R(82, 51, 168, 7, 3, INK, 0); R(83, 52, 166 * (h.lv >= 12 ? 1 : clamp(h.xp / need(h.lv), 0, 1)), 5, 2, '#e8b63a', 0);
  for (let i = 0; i < 6; i++) { const x = 10 + i * 34; R(x, 76, 30, 30, 4, '#f1e7cc', 1.6); if (h.items[i]) { ctx.save(); ctx.translate(x + 15, 91); ctx.scale(0.62, 0.62); spellIcon(ITEMS[h.items[i]].ic, T); ctx.restore(); } }
  // oro y tienda
  G.goldShow += (h.gold - G.goldShow) * Math.min(1, dt * 10); const pulse = SHOP.some(k => !ITEMS[k].use && h.gold >= ITEMS[k].cost && h.items.length < 6) ? 1 + Math.sin(T * 5) * 0.04 : 1;
  ctx.save(); ctx.translate(326, 34); ctx.scale(pulse, pulse); ctx.translate(-326, -34); button(268, 10, 116, 48, '   ' + Math.floor(G.goldShow), () => { G.shop = !G.shop; }, '#4a2f1c', 22); ctx.save(); ctx.translate(292, 34); dCoin(T * 0.6, 11); ctx.restore(); ctx.restore(); text('Tienda', 326, 68, 15, INK, 'center', false);
  // minimapa, marcador y reloj
  const mw = Math.min(330, W - 620), mx = W / 2 - mw / 2 + 60; R(mx - 8, 8, mw + 16, 34, 6, '#f1e7cc', 2.2); L([mx, 25, mx + mw, 25], INK, 2);
  for (const e of G.ents) { if (e.dead) continue; const x = mx + e.x / WW * mw; if (e.ty === 't') R(x - 4, 16, 8, 14, 1, e.team ? '#b5402f' : '#2fa07a', 1.5); else if (e.ty === 'n') R(x - 7, 13, 14, 20, 2, e.team ? '#b5402f' : '#2fa07a', 1.8); else if (e.ty === 'm') E(x, 25 + (e.id % 3 - 1) * 4, 2, 2, e.team ? '#cf3b2e' : '#3d8f72', 0); }
  for (const e of G.heroes) if (!e.dead) E(mx + e.x / WW * mw, 25, e === h ? 6.5 : 5.5, e === h ? 6.5 : 5.5, e.team ? '#cf3b2e' : e === h ? '#e8b63a' : '#3fbf8f', 2);
  const mm = G.t / 60 | 0, ss = String(Math.floor(G.t % 60)).padStart(2, '0'); text(G.score[0] + '  ⚔  ' + G.score[1] + '   ·   ' + mm + ':' + ss, mx + mw / 2, 58, 19, INK, 'center');
  const bx = W - 42, bh = FS_OK ? 27 : 36, by = FS_OK ? [5, 35, 65] : [8, 52];
  button(bx, by[0], 36, bh, '✕', () => leaveToMenu(), '#4a2f1c', 17); button(bx, by[1], 36, bh, '♪', () => { if (window.Snd) Snd.toggle(); }, window.Snd && Snd.on ? '#2fa07a' : '#8a8078', 18); if (FS_OK) button(bx, by[2], 36, bh, '⛶', toggleFs, '#3d6fb8', 18);
  // palanca
  if (G.joy) { ctx.globalAlpha = 0.35; E(G.joy.x, G.joy.y, 62, 62, '#1a1512', 0); ctx.globalAlpha = 0.85; E(G.joy.x + G.mv[0] * 46, G.joy.y + G.mv[1] * 46, 28, 28, '#f1e7cc', 2.5); ctx.globalAlpha = 1; }
  else { ctx.globalAlpha = 0.22; E(120, H - 110, 62, 62, '#1a1512', 0); ctx.globalAlpha = 0.5; E(120, H - 110, 28, 28, '#f1e7cc', 2.5); ctx.globalAlpha = 1; }
  // botones de combate
  const sp = skillPos(), ab = HEROES[h.hk].ab, keys = ['', 'U', 'I', 'O', 'B'];
  sp.forEach(([x, y, r], i) => {
    const tp = T - (G.tap['s' + i] || -9), sc = 1 + (tp < 0.18 ? Math.sin(tp / 0.18 * Math.PI) * 0.12 : 0) - (i === 0 && G.hold ? 0.06 : 0);
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = 0.3; E(2, 4, r, r, '#1a1512', 0); ctx.globalAlpha = 1;
    if (i === 0) { E(0, 0, r, r, '#b5402f', 3); ctx.save(); ctx.scale(1.7, 1.7); ctx.rotate(0.7); spellIcon('sword', T); ctx.restore(); }
    else if (i === 4) { E(0, 0, r, r, '#3d6fb8', 2.5); P([-10, 2, 0, -11, 10, 2, 6, 2, 6, 11, -6, 11, -6, 2], '#f3ecd6', 1.8); if (h.recall > 0) { ctx.beginPath(); ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + (1 - h.recall / 4) * TAU); ctx.strokeStyle = '#e8b63a'; ctx.lineWidth = 5; ctx.stroke(); } }
    else {
      const a = ab[i - 1], lock = i === 3 && h.lv < 4, cd = h.cd[i - 1] || 0, cm = (h.cm ? h.cm[i - 1] : a.cd * (1 - (h.cdr || 0))) || 1, ready = !lock && cd <= 0;
      E(0, 0, r, r, ready ? '#f8f1dc' : '#b9b09c', i === 3 ? 3.5 : 2.5); if (i === 3 && ready) { ctx.beginPath(); ctx.arc(0, 0, r + 4 + Math.sin(T * 5) * 1.5, 0, TAU); ctx.strokeStyle = K('#e8b63a'); ctx.lineWidth = 3; ctx.stroke(); }
      ctx.save(); ctx.scale(r / 28, r / 28); spellIcon(a.ic, T); ctx.restore();
      if (cd > 0) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 1, -Math.PI / 2, -Math.PI / 2 + cd / cm * TAU); ctx.closePath(); ctx.fillStyle = 'rgba(26,21,18,.6)'; ctx.fill(); text(cd >= 10 ? String(Math.ceil(cd)) : cd.toFixed(1), 0, 1, 22, PAPER, 'center', true); G.rdy2[i] = 0; }
      else if (!lock) { if (G.rdy2[i] === 0) G.rdy2[i] = T; const fl = 0.4 - (T - (G.rdy2[i] || -9)); if (fl > 0) { ctx.globalAlpha = fl * 2; E(0, 0, r + 8 - fl * 16, r + 8 - fl * 16, '#fff8dc', 0); ctx.globalAlpha = 1; } }
      if (lock) { ctx.fillStyle = 'rgba(26,21,18,.55)'; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, TAU); ctx.fill(); text('Nv 4', 0, 1, 18, PAPER, 'center'); }
    }
    ctx.restore();
  });
  if (h.dead) { ctx.fillStyle = 'rgba(26,21,18,.4)'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600); text('Reaparecés en ' + Math.max(0, Math.ceil(h.resp)), W / 2, H / 2 - 30, 44, PAPER, 'center', true); text('Aprovechá para comprar en la tienda', W / 2, H / 2 + 14, 22, PAPER, 'center', true); }
  if (G.toast) { const a = T - G.toast.t0; if (a > 2.6) G.toast = null; else { const k = clamp(Math.min(a / 0.2, (2.6 - a) / 0.3), 0, 1), w = 40 + G.toast.txt.length * 9.6; ctx.globalAlpha = k; R(W / 2 - w / 2, 126, w, 36, 6, '#f8f1dc', 2.2); text(G.toast.txt, W / 2, 145, 20, INK, 'center'); ctx.globalAlpha = 1; } }
}
function drawShop() {
  const h = G.mine, cx = W / 2; ctx.fillStyle = 'rgba(26,21,18,.5)'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  hangScroll(cx, 700, 440, 1, 54); text('Tienda del mercader', cx - 330, 88, 34, SEAL, 'left'); ctx.save(); ctx.translate(cx + 170, 88); dCoin(T, 12); ctx.restore(); text(String(Math.floor(h.gold)), cx + 190, 89, 28, INK, 'left');
  button(cx + 286, 68, 44, 40, '✕', () => { G.shop = false; }, '#4a2f1c', 20);
  SHOP.forEach((k, i) => {
    const I = ITEMS[k], x = cx - 330 + (i % 3) * 222, y = 118 + (i / 3 | 0) * 110, ok = h.gold >= I.cost && (I.use ? h.hp < h.mhp : h.items.length < 6), tp = T - (G.tap['b' + k] || -9), dn = tp < 0.15 ? 2 : 0;
    R(x, y + dn, 214, 100, 5, ok ? '#f8f1dc' : '#ddd3ba', 2); R(x + 8, y + dn + 8, 52, 52, 4, '#e3dcc4', 1.3); ctx.save(); ctx.translate(x + 34, y + dn + 34); spellIcon(I.ic, T); ctx.restore();
    text(I.n, x + 68, y + dn + 22, 19, INK, 'left'); text(I.d, x + 68, y + dn + 46, 16, '#5a4a3a', 'left'); R(x + 8, y + dn + 68, 198, 24, 3, ok ? '#b5402f' : '#8a8078', 1.5); text((h.items.filter(q => q === k).length ? '×' + h.items.filter(q => q === k).length + '   ' : '') + I.cost + ' de oro', x + 107, y + dn + 81, 17, PAPER, 'center');
    BTN.push({ x, y, w: 214, h: 100, id: 'b' + k, fn: () => { G.tap['b' + k] = T; if (ok) { act({ k: 'b', it: k }); sfx('coin'); } else sfx('deny'); } });
  });
  text(h.items.length >= 6 ? 'Inventario lleno (6 objetos).' : 'Comprás desde cualquier lugar del mapa. Máximo 6 objetos.', cx, 462, 18, '#5a4a3a', 'center');
}
function drawOverlay() {
  if (G.banner) { const a = T - G.banner.t0; if (a > 2.6) G.banner = null; else { const k = clamp(a < 0.3 ? a / 0.3 : a > 2.2 ? (2.6 - a) / 0.4 : 1, 0, 1), y = 190, bw = Math.min(W - 80, 200 + G.banner.txt.length * 15), x0 = W / 2 - bw / 2, ew = bw * (a < 0.3 ? 1 - Math.pow(1 - k, 3) : 1);
    ctx.globalAlpha = 0.88 * (a > 2.2 ? k : 1); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x0, y - 20); for (let i = 0; i <= 10; i++) ctx.lineTo(x0 + ew * i / 10, y - 24 + Math.sin(i * 2.3) * 3); ctx.lineTo(x0 + ew + 22, y + 3); for (let i = 10; i >= 0; i--) ctx.lineTo(x0 + ew * i / 10, y + 24 + Math.sin(i * 1.7 + 1) * 3); ctx.closePath(); ctx.fill(); ctx.globalAlpha = k; text(G.banner.txt, W / 2, y + 1, 30, PAPER, 'center'); ctx.globalAlpha = 1; } }
  const cx = W / 2;
  if (G.paused || G.offline) {
    ctx.fillStyle = 'rgba(26,21,18,.55)'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600); hangScroll(cx, 430, 300, 1); text('Partida en pausa', cx, 160, 40, SEAL, 'center');
    text(G.offline ? 'Se cortó la conexión con el anfitrión.' : 'Se cortó la conexión con tu pareja.', cx, 206, 21, INK, 'center'); text('Reintentando… la partida sigue donde quedó.', cx, 232, 21, INK, 'center');
    for (let i = 0; i < 8; i++) { const a = T * 3 + i * TAU / 8; ctx.globalAlpha = 0.15 + 0.85 * (i / 8); E(cx + Math.cos(a) * 20, 282 + Math.sin(a) * 20, 4.5, 4.5, INK, 0); } ctx.globalAlpha = 1;
    if (G.paused) button(cx - 200, 324, 240, 50, 'Seguir con un bot', () => { G.paused = false; G.guestPeer = null; const h = G.heroes[1]; if (h) { h.human = -1; h.ai = true; h.aiT = 0; } }, '#2fa07a', 21);
    button(G.paused ? cx + 60 : cx - 70, 324, 140, 50, 'Salir', () => leaveToMenu(), '#4a2f1c', 21); return true;
  }
  if (G.st === 'play') { G.endT = 0; return false; }
  if (!G.endT) G.endT = T; const e = clamp((T - G.endT) / 0.45, 0, 1), k = 1 - Math.pow(1 - e, 3), win = G.st === 'win';
  ctx.fillStyle = 'rgba(26,21,18,' + 0.55 * k + ')'; ctx.fillRect(-OX - 300, -OY - 300, W + OX * 2 + 600, H + OY * 2 + 600);
  if (win) { ctx.save(); ctx.translate(cx, 170); ctx.rotate(T * 0.25); ctx.globalAlpha = 0.16 * k; for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); P([0, 0, 440, -34, 440, 34], '#f1c65a', 0); } ctx.restore(); ctx.globalAlpha = 1; }
  hangScroll(cx, 560, 380, k, 80); if (e < 1) return true;
  text(win ? '¡Victoria!' : 'Derrota', cx, 132, 54, win ? SEAL : INK, 'center'); text(win ? 'El campamento invasor ardió.' : 'La puerta de la muralla cayó.', cx, 176, 21, INK, 'center');
  text('Héroe', cx - 230, 212, 17, '#5a4a3a', 'left'); text('Nv', cx + 10, 212, 17, '#5a4a3a', 'center'); text('Derribos / Muertes / Asist.', cx + 150, 212, 17, '#5a4a3a', 'center');
  G.heroes.forEach((h, i) => { const y = 240 + i * 30; E(cx - 244, y, 7, 7, h.team ? '#b5402f' : '#2fa07a', 1.8); text(HEROES[h.hk].n + ' · ' + HEROES[h.hk].role + (h === G.mine ? ' (vos)' : h.human >= 0 ? ' (tu pareja)' : ''), cx - 230, y, 20, INK, 'left'); text(String(h.lv), cx + 10, y, 20, INK, 'center'); text(h.kills + ' / ' + h.deaths + ' / ' + h.assists, cx + 150, y, 20, INK, 'center'); });
  if (G.role === 'guest') { text('Esperando a que el anfitrión continúe…', cx, 380, 20, SEAL, 'center'); button(cx - 70, 400, 140, 44, 'Salir', () => leaveToMenu(), '#4a2f1c', 21); }
  else { button(cx - 220, 384, 260, 54, 'Elegir héroes y revancha', () => { G.rdy = [false, false]; setScene('pick'); }, '#2fa07a', 22); button(cx + 60, 384, 160, 54, 'Salir', () => leaveToMenu(), '#4a2f1c', 22); }
  return true;
}

/* ───────────── Bucle ───────────── */
let last = 0; G.rdy2 = {};
function frame(ms) {
  requestAnimationFrame(frame); const now = ms / 1000, dt = Math.min(0.05, now - last || 0.016); last = now; T = now;
  netTick(dt);
  if (G.scene === 'menu') { drawHero(); return; } if (G.scene === 'pick') { drawPick(); return; } if (G.scene !== 'play') return;
  const held = G.paused || G.offline;
  if (!held) {
    if (G.role !== 'guest') { const h = G.heroes[0]; if (h) { h.mvx = G.mv[0]; h.mvy = G.mv[1]; h.hold = G.hold; } step(dt); }
    else for (const e of G.ents) { if (e.tx === undefined) continue; if (e === G.mine && !e.dead) { const sp = (e.fSlow ? 0.58 : 1) * 175; if (!G.hold) { e.x += G.mv[0] * sp * dt; e.y = clamp(e.y + G.mv[1] * sp * dt, LY0, LY1); } e.x += (e.tx - e.x) * Math.min(1, dt * 5); e.y += (e.ty2 - e.y) * Math.min(1, dt * 5); } else { e.x += (e.tx - e.x) * Math.min(1, dt * 12); e.y += (e.ty2 - e.y) * Math.min(1, dt * 12); } if (e.mov) e.ph += dt * 12; }
    for (const e of G.ents) if (e.sh > 0) e.sh = Math.max(0, e.sh - dt * 3.6);
  }
  if (G.mine) { const tgt = clamp(G.mine.x - W * 0.42 + G.mine.dir * 40, 0, WW - W); G.cam += (tgt - G.cam) * Math.min(1, dt * 5); }
  render(held ? 0 : dt, dt);
}
function render(dt, rdt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#d9cba6'; ctx.fillRect(0, 0, SW, SH);
  if (ROT) { ctx.translate(SW - SAFE.r, SAFE.t); ctx.rotate(Math.PI / 2); } else ctx.translate(SAFE.l, SAFE.t);
  ctx.scale(SC, SC); ctx.translate(OX, OY); ctx.fillStyle = '#b3b984'; ctx.fillRect(-600, 214, W + 1200, H + 600);
  ctx.save(); if (G.shake > 0.3) { ctx.translate(rnd(-1, 1) * G.shake, rnd(-1, 1) * G.shake); G.shake *= Math.pow(0.001, rdt); } else G.shake = 0;
  ctx.save(); ctx.beginPath(); ctx.rect(-OX - 2, -OY - 300, W + OX * 2 + 4, H + OY * 2 + 600); ctx.clip();
  drawBack();
  // alcance de torres enemigas cercanas
  for (const t of G.ents) if (isStruct(t) && !t.dead && G.mine && t.team !== G.mine.team && Math.abs(t.x - G.mine.x) < t.rng + 160) { const hot = dist(t, G.mine) < t.rng + 24; ctx.globalAlpha = hot ? 0.75 : 0.35; ctx.beginPath(); ctx.ellipse(t.x - G.cam, t.y + (t.ty === 't' ? 60 : 30), t.rng, t.rng * 0.62, 0, 0, TAU); ctx.setLineDash([12, 9]); ctx.lineDashOffset = -T * 20; ctx.strokeStyle = hot ? K('#cf3b2e') : INK; ctx.lineWidth = hot ? 4 : 2.5; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  const list = G.ents.slice().sort((a, b) => (a.y + (isStruct(a) ? (a.ty === 't' ? -200 : 0) : 0)) - (b.y + (isStruct(b) ? (b.ty === 't' ? -200 : 0) : 0)));
  for (const e of list) drawEnt(e);
  drawProj(dt); drawFx(dt); drawBars();
  ctx.restore(); ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,244,210,' + Math.min(0.6, G.flash * 2.4) + ')'; ctx.fillRect(-OX, -OY, W + OX * 2, H + OY * 2); G.flash -= rdt; }
  drawPaper(); drawHud(rdt); if (!drawOverlay() && G.shop && G.mine) drawShop();
}

/* ───────────── Entrada ───────────── */
function toL(ev) { const r = cv.getBoundingClientRect(), sx = ev.clientX - r.left, sy = ev.clientY - r.top; return ROT ? [(sy - SAFE.t) / SC - OX, (SW - SAFE.r - sx) / SC - OY] : [(sx - SAFE.l) / SC - OX, (sy - SAFE.t) / SC - OY]; }
function pressSkill(i) { G.tap['s' + i] = T; if (i === 4) act({ k: 'r' }); else if (i > 0) { const h = G.mine; if (h && ((h.cd[i - 1] || 0) > 0 || (i === 3 && h.lv < 4))) sfx('deny'); else act({ k: 'c', n: i - 1 }); } }
let holdPtr = null;
cv.addEventListener('pointerdown', ev => {
  ev.preventDefault(); audioKick(); const [x, y] = toL(ev); G.btnDown = null;
  for (const b of BTN) if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 3 && y <= b.y + b.h + 3) { G.btnDown = b.id; G.btnPtr = ev.pointerId; sfx('click'); return; }
  if (G.st !== 'play' || G.paused || G.offline || G.shop) return;
  const sp = skillPos(); for (let i = 0; i < sp.length; i++) if (Math.hypot(x - sp[i][0], y - sp[i][1]) < sp[i][2] + 8) { if (i === 0) { G.hold = true; holdPtr = ev.pointerId; G.tap.s0 = T; } else pressSkill(i); return; }
  if (!G.joy && x < W * 0.5 && y > 110) { G.joy = { id: ev.pointerId, x, y }; G.mv = [0, 0]; try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
});
cv.addEventListener('pointermove', ev => { if (G.joy && ev.pointerId === G.joy.id) { const [x, y] = toL(ev); let dx = (x - G.joy.x) / 46, dy = (y - G.joy.y) / 46; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } G.mv = l < 0.18 ? [0, 0] : [dx, dy]; } });
function pointerEnd(ev) {
  audioKick(); const [x, y] = toL(ev);
  if (G.joy && ev.pointerId === G.joy.id) { G.joy = null; G.mv = [0, 0]; }
  if (ev.pointerId === holdPtr) { holdPtr = null; G.hold = false; }
  if (G.btnDown && ev.pointerId === G.btnPtr) { const id = G.btnDown; G.btnDown = null; const b = BTN.find(b => b.id === id && x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8); if (b && ev.type === 'pointerup') b.fn(); }
}
cv.addEventListener('pointerup', pointerEnd); cv.addEventListener('pointercancel', pointerEnd);
function keyMove() { const k = G.keys; let x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), y = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0); const l = Math.hypot(x, y) || 1; if (!G.joy) G.mv = [x / l, y / l]; G.hold = !!(k.j || k[' ']) || holdPtr !== null; }
addEventListener('keydown', ev => { if (G.scene !== 'play' || ev.repeat) return; const k = ev.key.toLowerCase(); G.keys[k] = true; keyMove(); if (k === 'u') pressSkill(1); else if (k === 'i') pressSkill(2); else if (k === 'o') pressSkill(3); else if (k === 'b') pressSkill(4); else if (k === 'p') G.shop = !G.shop; });
addEventListener('keyup', ev => { G.keys[ev.key.toLowerCase()] = false; if (G.scene === 'play') keyMove(); });
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); document.addEventListener('fullscreenchange', () => setTimeout(resize, 150));
function sfx(n) { if (window.Snd) Snd.play(n); }
function audioKick() { if (window.Snd) Snd.kick(); }

/* ───────────── Menú, selección de héroe y salas ───────────── */
function setScene(s) {
  G.scene = s; $('menu').hidden = s !== 'menu'; $('pick').hidden = s !== 'pick'; cv.style.visibility = s === 'play' ? 'visible' : 'hidden';
  if (s === 'pick') { const multi = G.role !== 'solo'; $('pickCode').hidden = !multi; $('codeTxt').textContent = G.code; $('shareRow').hidden = !(multi && G.role === 'host' && Net.kind === 'peer'); if (!$('shareRow').hidden) $('shareUrl').textContent = shareUrl(); refreshPick(); }
  if (s === 'play') { G.joy = null; G.mv = [0, 0]; G.hold = false; G.keys = {}; resize(); }
}
function leaveToMenu(msg) {
  if (G.role !== 'solo') Net.set({ g: null, r: null, gp: null, st: null, s: null, a: null, mv: null, pk: null, rd: null });
  G.role = 'solo'; G.guestPeer = null; G.linked = false; G.code = ''; G.me = 0; G.paused = false; G.offline = false; G.shop = false; G.pick = [null, null]; G.rdy = [false, false];
  $('menuMsg').textContent = msg || ''; setScene('menu');
}
const pickCv = {};
function buildPick() {
  const box = $('heroes'); for (const hk of PICKS) {
    const d = HEROES[hk], b = document.createElement('button'); b.className = 'hcard'; b.dataset.h = hk;
    const c = document.createElement('canvas'); c.width = 180; c.height = 150; pickCv[hk] = c;
    const n = document.createElement('strong'); n.textContent = d.n; const r = document.createElement('em'); r.textContent = d.role; const tag = document.createElement('span'); tag.className = 'tag';
    const ul = document.createElement('ul'); for (const a of d.ab) { const li = document.createElement('li'); li.textContent = a.n + ': ' + a.d.toLowerCase(); ul.append(li); }
    b.append(c, n, r, ul, tag); b.onclick = () => { audioKick(); sfx('click'); const me = G.role === 'guest' ? 1 : 0; if (G.rdy[me]) return; G.pick[me] = hk; if (G.role === 'guest') Net.set({ pk: hk }); refreshPick(); }; box.append(b);
  }
}
function refreshPick() {
  const me = G.role === 'guest' ? 1 : 0, multi = G.role !== 'solo', other = G.pick[1 - me];
  for (const b of document.querySelectorAll('.hcard')) { const hk = b.dataset.h; b.setAttribute('aria-pressed', G.pick[me] === hk ? 'true' : 'false'); b.querySelector('.tag').textContent = G.pick[me] === hk ? 'Tu héroe' : multi && other === hk ? 'Tu pareja' : ''; b.disabled = multi && other === hk && G.pick[me] !== hk; }
  const on = G.role === 'host' ? !!G.guestPeer : G.linked, go = $('btnGo');
  $('pickPeer').textContent = !multi ? 'Tu compañero y los dos rivales los maneja la IA.' : !on ? 'Esperando a que tu pareja se una…' : (G.pick[1 - me] ? 'Tu pareja eligió a ' + HEROES[G.pick[1 - me]].n + (G.rdy[1 - me] ? ' y está lista.' : '.') : 'Tu pareja está eligiendo…');
  if (G.role === 'guest') { go.textContent = G.rdy[1] ? 'Esperando al anfitrión…' : 'Listo'; go.disabled = !G.pick[1] || G.rdy[1]; }
  else { const wait = multi && on && !G.rdy[1]; go.textContent = wait ? 'Esperando a tu pareja…' : multi && !on ? 'Empezar con un bot' : 'Empezar'; go.disabled = !G.pick[0] || wait; }
}
function drawPick() {
  refreshPick(); const keep = ctx;
  for (const hk of PICKS) { const c = pickCv[hk]; ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 180, 150); const sel = G.pick[G.role === 'guest' ? 1 : 0] === hk; ctx.translate(90, 138); ctx.scale(1.5, 1.5); WALK = sel ? T * 9 : 0; drawUnit(HEROES[hk].k, T, G.role === 'guest' ? 1 : 0, sel ? Math.max(0, 1 - (T * 1.2 % 1.6) * 3) : 0, 1); WALK = 0; }
  ctx = keep;
}
$('btnGo').onclick = () => {
  audioKick(); if (G.role === 'guest') { G.rdy[1] = true; Net.set({ rd: true, pk: G.pick[1] }); refreshPick(); return; }
  G.rdy[0] = true; startMatch(); setScene('play');
};
$('btnBack').onclick = () => leaveToMenu();
$('btnSolo').onclick = () => { audioKick(); G.role = 'solo'; G.me = 0; G.pick = [null, null]; G.rdy = [false, false]; setScene('pick'); };
$('btnHost').onclick = () => {
  audioKick(); if (!Net.ok) return; G.role = 'host'; G.me = 0; G.guestPeer = null; G.lastAct = 0; G.pick = [null, null]; G.rdy = [false, false];
  G.code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');
  Net.set({ g: G.code, r: 'h', gp: null, st: 'pick', s: null, a: null, mv: null, pk: null, rd: false }); setScene('pick');
};
function shareUrl() { return location.origin + location.pathname + '#' + G.code; }
$('btnCopy').onclick = async () => { const url = shareUrl(); try { if (navigator.share) { await navigator.share({ title: 'Muralla del Dragón', url }); return; } } catch (e) {} try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = '¡Copiado!'; setTimeout(() => $('btnCopy').textContent = 'Compartir enlace', 1500); } catch (e) {} };
$('btnJoin').onclick = () => { const c = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) joinGame(c); else $('menuMsg').textContent = 'El código tiene 4 letras.'; };
let autoJoin = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : ''; if (autoJoin) $('codeIn').value = autoJoin;
function joinGame(code) {
  audioKick(); G.role = 'guest'; G.me = 1; G.code = code; G.hostSeen = T; G.joinT = T; G.q = -1; G.linked = false; G.acts = []; G.everSeen = false; G.offline = false; G.paused = false; G.pick = [null, null]; G.rdy = [false, false]; G.st = 'play';
  Net.set({ g: code, r: 'g', a: [], gp: null, st: null, s: null, mv: [0, 0, 0], pk: null, rd: false }); setScene('pick');
}
let listSig = '';
setInterval(() => {
  const st = $('netState'); st.textContent = Net.state === 'ready' ? 'Multijugador listo' : Net.state === 'connecting' ? 'Conectando multijugador…' : 'Multijugador no disponible en esta vista'; st.dataset.s = Net.state; $('btnHost').disabled = !Net.ok;
  const pm = Net.kind === 'peer'; $('joinCode').hidden = !pm; if (pm) { $('noGames').hidden = true; $('listTitle').textContent = 'Unirse a una partida'; }
  if (pm && autoJoin && G.scene === 'menu') { const c = autoJoin; autoJoin = ''; try { history.replaceState(null, '', location.pathname); } catch (e) {} joinGame(c); return; }
  if (G.role === 'host' && Net.err && G.scene === 'pick') return leaveToMenu(Net.err);
  if (G.scene === 'menu' && !pm) {
    const hosts = Net.peers().filter(p => !p.me && p.p.r === 'h' && p.p.g && !p.p.gp), sig = hosts.map(h => h.p.g + h.p.st).join('|');
    if (sig !== listSig) { listSig = sig; const box = $('games'); box.textContent = ''; for (const h of hosts) { const code = String(h.p.g).slice(0, 8), row = document.createElement('div'); row.className = 'game'; const sp = document.createElement('span'); sp.textContent = 'Partida ' + code; const b = document.createElement('button'); b.className = 'btn jade'; b.textContent = 'Unirse'; b.onclick = () => joinGame(code); row.append(sp, b); box.append(row); } $('noGames').hidden = hosts.length > 0; }
  }
}, 400);
const heroC = $('hero'); let heroX = null;
function drawHero() {
  const w = heroC.clientWidth, h = heroC.clientHeight; if (!w) return; const d = Math.min(2, devicePixelRatio || 1);
  if (heroC.width !== Math.round(w * d)) { heroC.width = Math.round(w * d); heroC.height = Math.round(h * d); heroX = heroC.getContext('2d'); }
  const keep = ctx; ctx = heroX; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h); const s = h / 100, base = h - 6;
  ctx.globalAlpha = 0.5; ctx.fillStyle = INK; ctx.fillRect(0, base, w, 1.5); ctx.globalAlpha = 1;
  const put = (x, f) => { ctx.save(); ctx.translate(x, base); ctx.scale(s, s); f(); ctx.restore(); }, sh = k => Math.max(0, 1 - ((T * 1.3 + k) % 1.6) * 4);
  WALK = T * 8; put(w * 0.08, () => dJade(T, 1, 0)); put(w * 0.2, () => dPanda(T, 0, 0, 1)); put(w * 0.32, () => dArcher(T, 0, sh(0))); put(w * 0.44, () => dMonk(T, 0, sh(0.5))); WALK = 0;
  for (const [k, f] of [['n', 0.6], ['s', 0.72], ['u', 0.86]]) put(w * f, () => { ctx.scale(-(k === 'u' ? 0.8 : 1), k === 'u' ? 0.8 : 1); drawEnemy(k, T * 5, 0, false); });
  ctx = keep;
}
$('btnFs').hidden = !FS_OK; $('btnFs').onclick = toggleFs;
if (!FS_OK) $('fsTip').textContent = 'Se juega con el teléfono de costado. En iPhone, para pantalla completa: Compartir → «Agregar a inicio» y abrilo desde ese ícono.';
buildPick(); resize(); setScene('menu'); Net.init();
if (document.fonts && document.fonts.load) { document.fonts.load('20px "Caveat Brush"'); }
requestAnimationFrame(frame);
