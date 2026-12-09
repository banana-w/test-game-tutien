'use strict';
// ================= TRẠNG THÁI =================
const cv = $('#c'), ctx = cv.getContext('2d');
let DPR = 1, ZOOM = 3, VW = 0, VH = 0;
let S = null, P = null, Z = null, STAT = null, PET = null, TRIB = null;
let EN = [], PROJ = [], FX = [], PART = [], TXT = [], STR = [], ZN = [], LOOT = [], TIMERS = [], WP = [];
let cam = { x: 0, y: 0 }, shake = 0, FLASH = 0, GT = 0, mode = 'title', EID = 0, paused = false;
const KEYS = {}, JOY = { x: 0, y: 0, on: false, atk: false };

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.floor(innerWidth * DPR); cv.height = Math.floor(innerHeight * DPR);
  ZOOM = Math.max(2, Math.round(Math.min(cv.width / 470, cv.height / 290)));
  VW = cv.width / ZOOM; VH = cv.height / ZOOM;
  ctx.imageSmoothingEnabled = false;
  WP = [];
}
addEventListener('resize', resize);

// ================= ÂM THANH (tổng hợp, không cần file) =================
let AC = null, MASTER = null, musicT = 0;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); MASTER = AC.createGain(); MASTER.gain.value = 0.6; MASTER.connect(AC.destination); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type, vol, slide, delay) {
  const a = audio(); if (!a || !S || !S.set.sfx) return;
  const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(MASTER); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay) {
  const a = audio(); if (!a || !S || !S.set.sfx) return;
  const t = a.currentTime + (delay || 0), len = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 2000;
  const g = a.createGain(); g.gain.value = vol || 0.05; s.connect(f); f.connect(g); g.connect(MASTER); s.start(t);
}
const SFXT = {};
function sfx(n) {
  if (SFXT[n] && GT - SFXT[n] < 0.05) return; SFXT[n] = GT;
  switch (n) {
    case 'slash': noise(0.08, 0.05, 3000); break;
    case 'shoot': tone(700, 0.08, 'triangle', 0.03, -300); break;
    case 'hit': tone(180, 0.06, 'square', 0.025, -60); break;
    case 'hurt': tone(140, 0.15, 'sawtooth', 0.04, -80); break;
    case 'kill': tone(520, 0.08, 'square', 0.03, 300); break;
    case 'skill': tone(440, 0.15, 'triangle', 0.05, 400); noise(0.15, 0.03, 1500); break;
    case 'coin': tone(1200, 0.06, 'square', 0.02); tone(1600, 0.08, 'square', 0.02, 0, 0.05); break;
    case 'drink': tone(600, 0.12, 'sine', 0.05, 300); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, 0, i * 0.09)); break;
    case 'thunder': noise(0.9, 0.18, 600); tone(60, 0.6, 'sawtooth', 0.06, -20); break;
    case 'boom': noise(0.5, 0.14, 800); tone(80, 0.4, 'sine', 0.08, -40); break;
    case 'ui': tone(880, 0.05, 'triangle', 0.03); break;
    case 'fail': [400, 300, 200].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.04, 0, i * 0.15)); break;
  }
}
// nhạc nền ngũ cung, gảy kiểu đàn tranh
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 5, 7, 9], [0, 3, 5, 7, 10], [0, 1, 5, 7, 8], [0, 2, 4, 7, 9]];
let mNote = 7;
function pluck(f, vol, delay) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + (delay || 0), o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), fl = a.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.005;
  fl.type = 'lowpass'; fl.frequency.setValueAtTime(3000, t); fl.frequency.exponentialRampToValueAtTime(400, t + 1.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(MASTER); o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
}
function musicTick(dt) {
  if (!S || !S.set.music || !AC || TRIB) return;
  musicT -= dt; if (musicT > 0) return;
  musicT = pick([0.45, 0.45, 0.9, 0.9, 1.35]);
  if (Math.random() < 0.25) return;
  const sc = SCALES[S.zone] || SCALES[0], root = 196 * (S.zone === 4 ? 0.84 : S.zone === 3 ? 1.12 : 1);
  mNote = clamp(mNote + pick([-2, -1, -1, 1, 1, 2, 0]), 0, 12);
  const deg = sc[mNote % 5], oct = Math.floor(mNote / 5);
  pluck(root * Math.pow(2, (deg + oct * 12) / 12), 0.035);
  if (Math.random() < 0.15) pluck(root / 2 * Math.pow(2, sc[0] / 12), 0.03, 0.02);
}

// ================= NGƯỜI CHƠI =================
function wt() { return S.eq.weapon ? S.eq.weapon.wt : 'quyen'; }
function newPlayerRuntime() {
  P = { x: 0, y: 0, vx: 0, vy: 0, cr: 5, dir: 'down', face: 1, ft: 0, moving: false, atkCd: 0, cds: [0, 0, 0], potCd: [0, 0], flash: 0, inv: 0, dash: null, buffKC: 0, med: false, swing: null, dead: false, aim: Math.PI / 2, portalCd: 1, combatT: 9, recall: 0, stuckT: 0, lx: 0, ly: 0, unstick: 0, ux: 0, uy: 0, medAcc: 0 };
}
function newSave(name, wep) {
  return {
    v: 1, name, L: 0, exp: 0, hp: 9999, mp: 9999, stone: 30, bonus: 0, zone: 0, x: 0, y: 0,
    items: { hp: 8, mp: 5 }, gear: [], eq: { weapon: genItem('weapon', 0, 0, wep), armor: genItem('armor', 0, 0), ring: null, amulet: null },
    quest: { i: 0, p: 0 }, pet: null, kills: {}, bossKilled: {}, time: 0, auto: false, set: { music: 1, sfx: 1 }, shop: null, grades: [], created: Date.now(), savedAt: Date.now(),
  };
}
function calcStats() {
  const L = S.L, g = gL(L);
  let hp = 110 * g, atk = 10 * g, def = 2.5 * g, mp = 50 * Math.pow(1.15, L), crit = 0.05, cdm = 1.6, vamp = 0;
  for (const s of SLOTS) {
    const it = S.eq[s]; if (!it) continue; const k = 1 + 0.1 * it.plus;
    if (it.atk) atk += it.atk * k; if (it.hp) hp += it.hp * k; if (it.def) def += it.def * k; if (it.mp) mp += it.mp * k;
    if (it.crit) crit += it.crit; if (it.cdm) cdm += it.cdm; if (it.vamp) vamp += it.vamp;
  }
  if (S.pet && S.pet.k === 'rabbit') hp *= 1.05;
  const b = 1 + S.bonus; hp *= b; atk *= b; def *= b;
  if (P && P.buffKC > 0) atk *= 1.5;
  STAT = { hp: Math.round(hp), mp: Math.round(mp), atk: Math.round(atk), def: Math.round(def), crit: Math.min(0.75, crit), cdm, vamp, spd: 74 };
  S.hp = Math.min(S.hp, STAT.hp); S.mp = Math.min(S.mp, STAT.mp);
}
function heal(n) { if (P.dead) return; const before = S.hp; S.hp = Math.min(STAT.hp, S.hp + n); const d = Math.round(S.hp - before); if (d > 0) floatText(P.x, P.y - 24, '+' + fmt(d), '#5dff7a', 0.9); }
function stopMed() { P.med = false; }
function setAim(ang) {
  P.aim = ang; const c = Math.cos(ang), s = Math.sin(ang);
  if (Math.abs(c) > Math.abs(s) * 0.8) { P.dir = 'side'; P.face = c > 0 ? 1 : -1; } else P.dir = s < 0 ? 'up' : 'down';
}
function nearestEnemy(x, y, maxd, filt) {
  let best = null, bd = maxd;
  for (const e of EN) { if (e.dead || (filt && !filt(e))) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
  return best;
}
const ecy = e => e.y - e.r * 0.7;

function basicAttack() {
  if (P.atkCd > 0 || P.dead || P.dash || paused) return;
  stopMed();
  const k = wt(), w = WEP[k];
  const tgt = nearestEnemy(P.x, P.y, w.melee ? w.range + 46 : w.range + 30);
  const cx = P.x, cy = P.y - 8;
  const ang = tgt ? Math.atan2(ecy(tgt) - cy, tgt.x - cx) : P.aim;
  setAim(ang); P.atkCd = w.cd; P.swing = { t: 0, dur: 0.2, ang };
  if (w.melee) {
    if (tgt && k !== 'quyen' && Math.hypot(tgt.x - P.x, tgt.y - P.y) > w.range + tgt.r) {
      // lướt ngắn lại gần mục tiêu
      const a2 = Math.atan2(tgt.y - P.y, tgt.x - P.x); moveEnt(P, Math.cos(a2) * 6, Math.sin(a2) * 6);
    }
    let any = false;
    for (const e of EN) if (!e.dead) {
      const d = Math.hypot(e.x - cx, ecy(e) - cy);
      if (d < w.range + e.r && angDiff(Math.atan2(ecy(e) - cy, e.x - cx), ang) < 1.25) { hurtEnemy(e, w.mult, { el: k, chance: 0.25, kb: k === 'quyen' ? 3 : 2 }); any = true; }
    }
    fxSlash(cx, cy, ang, w.range, w.col, k);
    sfx(any ? 'hit' : 'slash');
  } else {
    const sp = k === 'cung' ? 300 : 210;
    PROJ.push({ x: cx + Math.cos(ang) * 8, y: cy + Math.sin(ang) * 8, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: w.range / sp + 0.15, r: 4, mult: w.mult, el: k, chance: 0.25, from: 'p', kind: k === 'cung' ? 'arrow' : 'orb', col: w.col, pierce: 0, hit: new Set() });
    sfx('shoot');
  }
}
function canSkill(i) { const sk = SKILLS[wt()][i]; return P.cds[i] <= 0 && S.mp >= sk.mp && !(i === 2 && S.L < 4) && !P.dead && !P.dash; }
function useSkill(i) {
  if (P.dead || paused) return;
  const k = wt(), sk = SKILLS[k][i];
  if (i === 2 && S.L < 4) { logMsg('Chiêu này mở khi đạt Trúc Cơ.', '#f88'); return; }
  if (P.cds[i] > 0 || P.dash) return;
  if (S.mp < sk.mp) { logMsg('Không đủ linh lực!', '#8af'); return; }
  S.mp -= sk.mp; P.cds[i] = sk.cd; stopMed();
  const tgt = nearestEnemy(P.x, P.y, 260);
  const ang = tgt ? Math.atan2(tgt.y - P.y, tgt.x - P.x) : P.aim; setAim(ang);
  const tx = tgt ? tgt.x : P.x + Math.cos(ang) * 60, ty = tgt ? tgt.y : P.y + Math.sin(ang) * 60;
  SK[k][i](ang, tx, ty, tgt);
  P.swing = { t: 0, dur: 0.25, ang };
  floatText(P.x, P.y - 34, sk.n, '#9ff8ff', 1.05, 1);
  sfx('skill');
}
const cY = () => P.y - 8;
function aoeHit(x, y, r, mult, o) { let n = 0; for (const e of EN) if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.r) { hurtEnemy(e, mult, Object.assign({}, o)); n++; } return n; }
const SK = {
  kiem: [
    ang => { for (let i = -1; i <= 1; i++) { const a = ang + i * 0.45; PROJ.push({ x: P.x, y: cY(), vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, life: 2.2, r: 5, mult: 1.3, el: 'kiem', chance: 0.3, from: 'p', kind: 'fsword', col: '#fff4a0', pierce: 1, hit: new Set(), home: 1, spd: 220, fx: 'kimkhi' }); } },
    (ang, tx, ty, tgt) => {
      let cur = { x: P.x, y: cY() }; const hit = new Set(); let t = tgt;
      anim('kimlong', P.x, P.y - 30, { dur: 0.6, sc: 0.9, flip: Math.cos(ang) < 0, add: 1 });
      if (!t) { skBolt(cur.x, cur.y, P.x + Math.cos(ang) * 90, cY() + Math.sin(ang) * 90, 0.3); return; }
      for (let n = 0; n < 6 && t; n++) {
        hit.add(t); const a = { ...cur }, b = { x: t.x, y: ecy(t) }, tt = t;
        TIMERS.push({ t: n * 0.06, fn() { skBolt(a.x, a.y, b.x, b.y, 0.35); if (!tt.dead) hurtEnemy(tt, 2.0, { el: 'kiem', stun: 0.8, fx: 'kimkhi' }); } });
        cur = b; t = nearestEnemy(t.x, t.y, 130, e => !hit.has(e));
      }
    },
    (ang, tx, ty) => {
      ZN.push({
        x: tx, y: ty, r: 72, t: 0, dur: 2.2, tick: 0.09, acc: 0, kind: 'swordrain', fn(z) {
          const a = rand(0, 6.28), rr = Math.sqrt(Math.random()) * z.r, sx = z.x + Math.cos(a) * rr, sy = z.y + Math.sin(a) * rr * 0.75;
          fxSwordFall(sx, sy); TIMERS.push({ t: 0.14, fn() { aoeHit(sx, sy, 22, 1.1, { el: 'kiem', chance: 0.15 }); anim('kimkhi', sx, sy - 4, { dur: 0.3, sc: 1.2, add: 1 }); burst(sx, sy, '#fff4a0', 5, 60); } });
        }
      });
    },
  ],
  dao: [
    ang => { P.dash = { t: 0.22, vx: Math.cos(ang) * 420, vy: Math.sin(ang) * 420, hit: new Set(), mult: 2, el: 'dao', col: '#ff7a2a', trail: 'hoathe', fx: 'hoathe' }; P.inv = 0.3; },
    ang => {
      const ts = EN.filter(e => !e.dead && dist(e, P) < 180).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, 6);
      const pts = ts.map(e => ({ x: e.x, y: e.y }));
      while (pts.length < 6) { const a = ang + rand(-1, 1), r = rand(30, 110); pts.push({ x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a) * r }); }
      pts.forEach((p, i) => STR.push({ x: p.x, y: p.y, r: 22, t: -i * 0.07, delay: 0.35, from: 'p', kind: 'fire', col: '255,140,40', fn(s) { aoeHit(s.x, s.y, s.r, 2.0, { el: 'dao' }); skPillar(s.x, s.y); } }));
    },
    () => (anim('hoatran', 0, 0, { dur: 0.9, sc: 2.1, ground: 1, follow: P, hold: 0.45, fade: 0.4, pass: 2, glow: 0.6 }), STR.push({
      x: P.x, y: P.y, r: 110, t: 0, delay: 0.45, from: 'p', kind: 'boom', col: '255,120,30', follow: 1, nw: 1, fn(s) {
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = rand(40, 100); anim('hoathe', s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.7, { dur: 0.55, sc: 1.3, bottom: 1, delay: rand(0, 0.12) }); }
        for (const e of EN) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < s.r + e.r) { const st = e.st.burn ? e.st.burn.stacks : 0; e.st.burn = null; hurtEnemy(e, 2.6 * (1 + 0.35 * st), {}); }
        fxRing(s.x, s.y, 10, s.r, '#ff8a30', 0.45, 6); burst(s.x, s.y - 6, '#ff9a40', 50, 170); shake = 8; sfx('boom');
      }
    })),
  ],
  truong: [
    ang => { for (let i = -2; i <= 2; i++) { const a = ang + i * 0.22; PROJ.push({ x: P.x, y: cY(), vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 0.8, r: 4, mult: 1.1, el: 'truong', from: 'p', kind: 'shard', col: '#bff0ff', pierce: 0, hit: new Set(), fx: 'bangvo', skf: Math.floor(Math.random() * 12) }); } },
    (ang, tx, ty) => ZN.push({
      x: tx, y: ty, r: 62, t: 0, dur: 3, tick: 0.3, acc: 0, kind: 'vortex', fn(z) { aoeHit(z.x, z.y, z.r, 0.5, { el: 'truong' }); },
      upd(z, dt) { for (const e of EN) if (!e.dead && !e.boss) { const d = Math.hypot(e.x - z.x, e.y - z.y); if (d < z.r + 24 && d > 4) moveEnt(e, (z.x - e.x) / d * 55 * dt, (z.y - e.y) / d * 55 * dt); } }
    }),
    () => STR.push({
      x: P.x, y: P.y, r: 150, t: 0, delay: 0.3, from: 'p', kind: 'ice', col: '150,220,255', follow: 1, fn(s) {
        anim('bangvo', s.x, s.y, { dur: 0.7, sc: 1.9, ground: 1, pass: 3, glow: 0.5 });
        for (const e of EN) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < s.r + e.r) { hurtEnemy(e, 2.4, {}); const t = e.boss ? 0.8 : 2.5; e.st.stun = Math.max(e.st.stun || 0, t); e.st.frozen = t; anim('bangdong', 0, 0, { dur: t, sc: Math.max(0.7, e.r / 14), follow: e, oy: 2, bottom: 1, hold: 0.5, fade: 0.15 }); }
        fxRing(s.x, s.y, 10, s.r, '#bff0ff', 0.5, 4); burst(s.x, s.y - 6, '#e8fbff', 60, 170); sfx('boom');
      }
    }),
  ],
  cung: [
    ang => { for (let v = 0; v < 3; v++) TIMERS.push({ t: v * 0.13, fn() { const t = nearestEnemy(P.x, P.y, 260); const a0 = t ? Math.atan2(ecy(t) - cY(), t.x - P.x) : ang; for (let i = -1; i <= 1; i++) { const a = a0 + i * 0.12; PROJ.push({ x: P.x, y: cY(), vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: 0.7, r: 3, mult: 0.9, el: 'cung', chance: 0.3, from: 'p', kind: 'arrow', col: '#a0ff70', pierce: 0, hit: new Set(), fx: 'mamtrung' }); } sfx('shoot'); } }); },
    (ang, tx, ty) => ZN.push({ x: tx, y: ty, r: 56, t: 0, dur: 4, tick: 0.4, acc: 0, kind: 'poison', fn(z) { aoeHit(z.x, z.y, z.r, 0.45, { el: 'cung' }); if (z.t < z.dur - 1) for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * z.r * 0.9; anim('mamheo', z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.6, { dur: 1.3, sc: 2.2, bottom: 1, ground: 1, delay: rand(0, 0.3), pass: 2 }); } } }),
    () => {
      heal(STAT.hp * 0.2);
      for (let i = 0; i < 8; i++) anim('mamgiot', 0, 0, { dur: 0.9, sc: 0.8, follow: P, ox: rand(-14, 14), oy: -rand(4, 26), rot: -Math.PI / 2, add: 1, delay: i * 0.07 });
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = rand(50, 150); anim('mammoc', P.x + Math.cos(a) * r, P.y + Math.sin(a) * r * 0.7, { dur: 1.2, sc: 1.2, bottom: 1, ground: 1, hold: 0.5, delay: r / 400 }); }
      for (const e of EN) if (!e.dead && dist(e, P) < 160 + e.r) { hurtEnemy(e, 1.8, { el: 'cung' }); const t = e.boss ? 0.8 : 3; e.st.stun = Math.max(e.st.stun || 0, t); e.st.root = t; anim('mammoc', 0, 0, { dur: t, sc: Math.max(1.3, e.r / 8), follow: e, oy: 3, bottom: 1, hold: 0.6, fade: 0.15 }); }
      fxRing(P.x, P.y, 10, 160, '#7be05a', 0.5, 4); burst(P.x, P.y - 6, '#9aff70', 40, 150);
    },
  ],
  quyen: [
    ang => { P.dash = { t: 0.18, vx: Math.cos(ang) * 400, vy: Math.sin(ang) * 400, hit: new Set(), mult: 1.7, el: 'quyen', kb: 24, col: '#e0a860', trail: 'vet', fx: 'khoi' }; P.inv = 0.25; anim('khoi', P.x, P.y - 4, { dur: 0.45, sc: 1.4, flip: Math.cos(ang) > 0 }); },
    () => { anim('dat', P.x, P.y, { dur: 0.6, sc: 3.2, sy: 0.75, ground: 1, pass: 3, glow: 0.5 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; anim('khoi', P.x + Math.cos(a) * 78, P.y + Math.sin(a) * 55, { dur: 0.5, sc: 1.3, flip: Math.cos(a) > 0, delay: 0.08 }); } fxRing(P.x, P.y, 6, 110, '#e0b070', 0.4, 5); shake = 6; for (const e of EN) if (!e.dead && dist(e, P) < 110 + e.r) hurtEnemy(e, 2.1, { el: 'quyen', stun: 0.5, kb: 14, fx: 'khoi' }); burst(P.x, P.y, '#a08060', 30, 120); sfx('boom'); },
    () => { P.buffKC = 6; calcStats(); fxRing(P.x, P.y - 8, 4, 40, '#ffd040', 0.5, 3); anim('kimho', 0, 0, { dur: 0.5, sc: 1.3, follow: P, oy: 2, bottom: 1, add: 1, to: 4, fade: 0.1 }); },
  ],
};

function usePot(i) {
  const id = i ? 'mp' : 'hp';
  if (P.potCd[i] > 0 || P.dead) return;
  if (!(S.items[id] > 0)) { logMsg('Hết ' + ITEM[id].n + '!', '#f88'); return; }
  S.items[id]--; P.potCd[i] = 1.2;
  if (i === 0) heal(STAT.hp * 0.35); else { S.mp = Math.min(STAT.mp, S.mp + STAT.mp * 0.45); floatText(P.x, P.y - 24, '+linh lực', '#7ab0ff', 0.8); }
  burst(P.x, P.y - 10, i ? '#7ab0ff' : '#ff7a7a', 12, 50); sfx('drink');
}

// ================= SÁT THƯƠNG =================
function hurtEnemy(e, mult, o) {
  o = o || {};
  if (e.dead) return 0;
  const crit = !o.dot && Math.random() < STAT.crit;
  let d = dmgCalc(STAT.atk * mult, e.dfn) * (crit ? STAT.cdm : 1) * (e.st.brk > 0 ? 1.25 : 1) * rand(0.92, 1.08);
  d = Math.max(1, Math.round(d)); e.hp -= d; e.flash = 0.1;
  if (e.state !== 'chase' && !e.tamma) { e.state = 'chase'; for (const m of EN) if (!m.dead && m !== e && m.state === 'idle' && Math.hypot(m.x - e.x, m.y - e.y) < 70) m.state = 'chase'; }
  if (crit) { const fk = critKey(o); floatText(e.x, ecy(e) - e.r - 4, fmt(d), '#ffe14a', 1.5, false, fk); fxCritHit(e.x, ecy(e) - 4, fk); }
  else floatText(e.x, ecy(e) - e.r - 4, fmt(d), o.dot ? o.dotCol : '#ffffff', o.dot ? 0.8 : 1.05);
  if (!o.dot) {
    applyEl(e, o);
    if (STAT.vamp) heal(d * STAT.vamp);
    if (o.kb && !e.boss) { const a = Math.atan2(e.y - P.y, e.x - P.x); moveEnt(e, Math.cos(a) * o.kb, Math.sin(a) * o.kb); }
    burst(e.x, ecy(e), '#ffffff', 3, 50);
    if (o.fx && HITFX[o.fx]) HITFX[o.fx](e);
  }
  P.combatT = 0;
  if (e.hp <= 0) killEnemy(e);
  return d;
}
function applyEl(e, o) {
  const st = e.st, el = o.el;
  if (el && !(o.chance && Math.random() > o.chance)) {
    if (el === 'kiem') { st.stun = Math.max(st.stun || 0, e.boss ? 0.12 : 0.45); st.shock = 0.5; }
    else if (el === 'dao') { if (!st.burn) st.burn = { t: 0, stacks: 0, tick: 0 }; st.burn.t = 3; st.burn.stacks = Math.min(5, st.burn.stacks + 1); }
    else if (el === 'truong') st.slow = 2;
    else if (el === 'cung') st.poison = { t: 4, tick: 0 };
    else if (el === 'quyen') st.brk = 3;
  }
  if (o.stun) st.stun = Math.max(st.stun || 0, e.boss ? o.stun * 0.3 : o.stun);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0.45;
  burst(e.x, ecy(e), e.def.c, e.boss ? 60 : 16, e.boss ? 160 : 90);
  if (e.sp) e.sp.alive--;
  if (e.tamma) { tribSuccess(); return; }
  sfx('kill');
  if (!e.temp && e.sp) { const sp = e.sp, zid = Z.id; TIMERS.push({ t: e.boss ? 90 : 16, keep: 1, fn() { if (Z.id === zid) spawnEnemy(sp); } }); }
  // tu vi
  let x = needExp(e.L) * (e.boss ? 0.9 : 0.036 * e.def.hp);
  const gap = S.L - e.L; if (gap >= 3) x *= 0.2; else if (gap >= 2) x *= 0.55;
  if (e.temp) x *= 0.3;
  addExp(x);
  // rơi đồ
  const g = Math.pow(1.3, e.L);
  dropLoot(e.x, e.y, { kind: 'stone', n: Math.max(1, Math.round(rand(2, 5) * g * (e.boss ? 15 : 1) * (e.temp ? 0.3 : 1))) });
  if (e.temp) return;
  if (Math.random() < (e.boss ? 1 : 0.3)) dropLoot(e.x, e.y, { kind: 'item', id: 'core', n: e.boss ? ri(3, 5) : 1 });
  if (Math.random() < 0.035) dropLoot(e.x, e.y, { kind: 'item', id: Math.random() < 0.6 ? 'hp' : 'mp', n: 1 });
  if (e.boss) {
    dropLoot(e.x, e.y, { kind: 'item', id: e.def.mat, n: Math.random() < 0.25 ? 2 : 1 });
    for (let i = 0; i < 2; i++) dropLoot(e.x, e.y, { kind: 'gear', it: genItem(pick(SLOTS), e.L, rollRar(true), Math.random() < 0.6 ? wt() : null) });
    if (!S.bossKilled[e.type] || Math.random() < 0.12) dropLoot(e.x, e.y, { kind: 'item', id: 'egg', n: 1 });
    S.bossKilled[e.type] = (S.bossKilled[e.type] || 0) + 1;
    banner('Đã hạ ' + e.def.n, 'Boss sẽ tái xuất sau 90 giây');
    shake = 10;
  } else if (Math.random() < 0.05) dropLoot(e.x, e.y, { kind: 'gear', it: genItem(pick(SLOTS), e.L, rollRar(false), Math.random() < 0.5 ? wt() : null) });
  S.kills[e.type] = (S.kills[e.type] || 0) + 1;
  questEvent('kill', e.type);
}
function dropLoot(x, y, l) {
  const a = rand(0, 6.28), s = rand(15, 45);
  LOOT.push(Object.assign({ x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, z: 0, vz: rand(50, 80), t: 0 }, l));
}
function pickLoot(l) {
  if (l.kind === 'stone') { S.stone += l.n; floatText(P.x, P.y - 30, '+' + fmt(l.n) + ' linh thạch', '#7ff0ff', 0.75); sfx('coin'); }
  else if (l.kind === 'item') { addItem(l.id, l.n); logMsg(`Nhận ${ITEM[l.id].n} ×${l.n}`, '#cfe'); sfx('coin'); }
  else if (l.kind === 'gear') {
    if (S.gear.length >= 40) { const v = itemSell(l.it); S.stone += v; logMsg(`Túi đầy, tự bán ${l.it.name} được ${fmt(v)} linh thạch`, '#fc8'); }
    else { S.gear.push(l.it); logMsg(`Nhận <b style="color:${RAR[l.it.rar].c}">${l.it.name}</b> (${RAR[l.it.rar].n})`); }
    sfx('coin');
  }
}
function addItem(id, n) { S.items[id] = (S.items[id] || 0) + n; questCheck(); }
function hurtPlayer(raw, o) {
  o = o || {};
  if (P.dead || (P.inv > 0 && !o.trib) || paused) return;
  let d = o.pure ? raw : dmgCalc(raw, STAT.def);
  if (P.buffKC > 0) d *= 0.4;
  d = Math.max(1, Math.round(d * rand(0.92, 1.08)));
  S.hp -= d; P.flash = 0.15; P.combatT = 0; stopMed(); P.recall = 0;
  shake = Math.max(shake, o.pure ? 6 : 2.5);
  floatText(P.x, P.y - 26, '-' + fmt(d), '#ff4a4a', 1.15);
  sfx('hurt');
  if (TRIB && o.trib) TRIB.hits++;
  if (S.hp <= 0) { S.hp = 0; if (TRIB) tribFail('Thân thể không chịu nổi thiên lôi...'); else playerDie(); }
}
function playerDie() {
  P.dead = true; S.auto = false; burst(P.x, P.y - 10, '#c02020', 40, 120);
  setTimeout(() => showDeath(), 900);
}
function revive() {
  const need = needExp(S.L); S.exp = Math.max(0, Math.floor(S.exp - need * 0.1));
  P.dead = false; S.hp = STAT.hp; S.mp = STAT.mp; P.inv = 2;
  enterZone(0);
}

// ================= TU VI & ĐỘT PHÁ =================
function addExp(x, quiet) {
  x = Math.round(x); if (x <= 0) return;
  const before = S.exp; S.exp += x;
  if (!quiet) floatText(P.x + rand(-6, 6), P.y - 40, '+' + fmt(x) + ' tu vi', '#ffd860', 0.8);
  checkLevel();
  if (canBreak() && before < needExp(S.L)) { toast('Tu vi đã viên mãn! Hãy chuẩn bị ' + ITEM[breakPill()].n + ' để đột phá.'); sfx('level'); }
}
function checkLevel() {
  for (let guard = 0; guard < 50; guard++) {
    const need = needExp(S.L); if (S.exp < need) break;
    if (S.L >= 20) { S.exp -= need; S.bonus += 0.02; calcStats(); toast('Tiên lực tinh tiến · +2% toàn thuộc tính'); continue; }
    if (S.L % 4 === 3) { S.exp = need; break; }
    S.exp -= need; S.L++; calcStats(); S.hp = STAT.hp; S.mp = STAT.mp;
    fxLevelUp(false); toast('Tiểu đột phá · ' + realmName(S.L)); questCheck();
  }
}
const canBreak = () => S.L < 20 && S.L % 4 === 3 && S.exp >= needExp(S.L);
const breakPill = () => 'bp' + (realmOf(S.L) + 1);
function startTrib() {
  const r = realmOf(S.L), pid = breakPill();
  if (!(S.items[pid] > 0)) return;
  S.items[pid]--; closeModal();
  TRIB = { r, t: 0, total: TRIB_BOLTS[r], fired: 0, hits: 0, next: 2.2, phase: 'bolt', tamma: r >= 2, tmT: 0 };
  S.auto = false; stopMed(); calcStats(); S.hp = STAT.hp; S.mp = STAT.mp;
  for (const e of EN) if (!e.dead && dist(e, P) < 520) { e.state = 'return'; e.x = e.hx; e.y = e.hy; e.hp = e.maxhp; }
  PROJ = PROJ.filter(p => p.from === 'p'); STR = STR.filter(s => s.from === 'p');
  banner(TRIB_NAME[r], `${TRIB.total} đạo thiên lôi sắp giáng xuống · hãy né các vòng sáng!`);
  sfx('thunder'); shake = 6;
}
function updTrib(dt) {
  const T = TRIB; T.t += dt;
  if (T.phase === 'bolt') {
    T.next -= dt;
    if (T.next <= 0 && T.fired < T.total) {
      T.fired++; const prog = T.fired / T.total;
      const n = prog > 0.55 && Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const tx = P.x + (i ? rand(-50, 50) : P.vx * 0.5 + rand(-8, 8)), ty = P.y + (i ? rand(-40, 40) : P.vy * 0.5 + rand(-8, 8));
        STR.push({ x: tx, y: ty, r: 22 + T.r * 2, t: 0, delay: Math.max(0.62, 1.0 - T.r * 0.08), from: 'trib', kind: 'lightning', col: '170,200,255' });
      }
      T.next = Math.max(0.42, 1.3 - prog * 0.6 - T.r * 0.08);
    }
    if (T.fired >= T.total && !STR.some(s => s.from === 'trib')) {
      if (T.tamma) { T.phase = 'tamma'; spawnTamMa(); banner('Tâm Ma Kiếp', 'Đánh bại tâm ma của chính mình trong 75 giây!'); }
      else tribSuccess();
    }
  } else if (T.phase === 'tamma') {
    T.tmT += dt; if (T.tmT > 75) tribFail('Tâm ma nuốt chửng đạo tâm...');
  }
}
function spawnTamMa() {
  let x = P.x, y = P.y;
  for (let k = 0; k < 20; k++) { const a = rand(0, 6.28), tx = P.x + Math.cos(a) * 80, ty = P.y + Math.sin(a) * 60; if (!blocked(tx, ty, 6)) { x = tx; y = ty; break; } }
  const k = 0.085 * STAT.hp, atk = (k + Math.sqrt(k * k + 4 * k * STAT.def)) / 2;
  const e = { type: 'tamma', tamma: 1, def: { n: 'Tâm Ma · ' + S.name, sh: 'human', c: '#6a2a8a', moves: ['charge', 'ring', 'slam', 'rain'] }, boss: true, L: S.L, x, y, hx: x, hy: y, hp: 0, maxhp: Math.round(STAT.atk * 45), atk: Math.round(atk), dfn: 0, spd: 62, sc: 1, cr: 5, r: 9, state: 'chase', t: 0, cd: 1, mcd: 2.5, wind: 0, face: 1, flash: 0, st: {}, ft: 0, dead: false, id: ++EID, dir: 'down' };
  e.hp = e.maxhp; EN.push(e); TRIB.tm = e;
  burst(x, y - 10, '#a040ff', 40, 100); fxRing(x, y, 4, 40, '#a040ff', 0.5, 3);
}
const GN = ['', 'Nhất', 'Nhị', 'Tam', 'Tứ', 'Ngũ', 'Lục', 'Thất', 'Bát', 'Cửu'];
function tribSuccess() {
  const T = TRIB; if (!T) return; TRIB = null;
  const ratio = T.hits / T.total, grade = clamp(1 + Math.floor(ratio * 16), 1, 9);
  S.bonus += 0.03 + 0.07 * (1 - ratio);
  S.L++; S.exp = 0; calcStats(); S.hp = STAT.hp; S.mp = STAT.mp;
  const what = S.L === 8 ? 'Kim Đan' : S.L === 12 ? 'Nguyên Anh' : S.L === 16 ? 'Nguyên Thần' : S.L === 20 ? 'Tiên Thể' : 'Đạo Cơ';
  S.grades.push({ L: S.L, g: grade });
  fxLevelUp(true); fxBreakRealm(realmOf(S.L)); FLASH = 0.6; sfx('level');
  banner('Đột phá thành công!', `${realmName(S.L)} · ${what} ${GN[grade]} phẩm`);
  logMsg(`Đạo cơ tăng: toàn thuộc tính +${Math.round((0.03 + 0.07 * (1 - ratio)) * 100)}%`, '#ffd860');
  questCheck(); save();
  if (S.L === 20) setTimeout(showAscend, 3000);
}
function tribFail(msg) {
  TRIB = null; EN = EN.filter(e => !e.tamma); STR = STR.filter(s => s.from !== 'trib');
  S.exp = Math.floor(needExp(S.L) * 0.6); calcStats(); S.hp = Math.max(1, Math.round(STAT.hp * 0.3));
  banner('Độ kiếp thất bại', (msg || '') + ' Tu vi tổn hao, đan dược đã mất.'); sfx('fail'); save();
}

// ================= YÊU THÚ =================
function spawnEnemy(sp, opt) {
  opt = opt || {};
  const def = sp.boss ? BOSS[sp.type] : MOB[sp.type]; if (!def) return null;
  const L = opt.L != null ? opt.L : sp.L, g = gL(L);
  let x = opt.x || sp.x, y = opt.y || sp.y;
  for (let k = 0; k < 12; k++) { const tx = (opt.x || sp.x) + rand(-26, 26), ty = (opt.y || sp.y) + rand(-26, 26); if (!blocked(tx, ty, 6)) { x = tx; y = ty; break; } }
  const e = {
    type: sp.type, def, boss: !!sp.boss, L, x, y, hx: x, hy: y, sp: opt.temp ? null : sp, maxhp: Math.round(42 * g * def.hp), atk: Math.round(14 * g * def.atk), dfn: Math.round(1.5 * g),
    spd: def.sp, sc: def.sc || 1, cr: sp.boss ? 7 : 5, r: sp.boss ? 18 : 7, state: opt.temp ? 'chase' : 'idle', t: rand(0, 2), cd: rand(0.5, 1.5), mcd: 2.5, wind: 0, face: 1, flash: 0, st: {}, ft: rand(0, 1), dead: false, temp: opt.temp, id: ++EID, last: '',
  };
  e.hp = e.maxhp; if (!opt.temp) sp.alive = (sp.alive || 0) + 1; EN.push(e); return e;
}
function updEnemy(e, dt) {
  if (e.dead) { e.deadT -= dt; return; }
  const st = e.st;
  e.flash = Math.max(0, e.flash - dt);
  // hiệu ứng
  if (st.burn) { st.burn.t -= dt; st.burn.tick -= dt; if (st.burn.tick <= 0) { st.burn.tick = 0.5; hurtEnemy(e, 0.07 * st.burn.stacks, { dot: 1, dotCol: '#ff9a40' }); if (Math.random() < 0.5) burst(e.x, ecy(e), '#ff7a20', 2, 30); } if (st.burn && st.burn.t <= 0) st.burn = null; if (e.dead) return; }
  if (st.poison) { st.poison.t -= dt; st.poison.tick -= dt; if (st.poison.tick <= 0) { st.poison.tick = 0.5; hurtEnemy(e, 0.1, { dot: 1, dotCol: '#9aff5a' }); } if (st.poison && st.poison.t <= 0) st.poison = null; if (e.dead) return; }
  for (const k of ['slow', 'brk', 'shock', 'frozen', 'root']) if (st[k] > 0) st[k] -= dt;
  if (st.stun > 0) { st.stun -= dt; e.wind = 0; e.charging = 0; return; }
  e.ft += dt;
  const d = Math.hypot(P.x - e.x, P.y - e.y);
  const spd = e.spd * (st.slow > 0 ? 0.5 : 1);
  e.cd -= dt; e.mcd -= dt;
  const step = (tx, ty, s) => { const dx = tx - e.x, dy = ty - e.y, l = Math.hypot(dx, dy); if (l < 1) return; moveEnt(e, dx / l * s * dt, dy / l * s * dt); if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1; e.moving = true; };
  e.moving = false;
  if (e.charging > 0) {
    e.charging -= dt; const mv = moveEnt(e, Math.cos(e.cdir) * 280 * dt, Math.sin(e.cdir) * 280 * dt);
    if (!mv) e.charging = 0;
    if (!e.chHit && d < e.r + 10) { e.chHit = 1; hurtPlayer(e.atk * 1.6); }
    if (Math.random() < 0.6) PART.push({ x: e.x, y: e.y - 2, vx: rand(-20, 20), vy: rand(-20, 0), life: 0.4, max: 0.4, col: '#c8b8a0', s: 2 });
    return;
  }
  if (e.wind > 0) {
    e.wind -= dt;
    if (e.wind <= 0) {
      if (e.windT === 'melee') { if (d < e.r + P.cr + 14 && !P.dead) hurtPlayer(e.atk); fxSlash(e.x, ecy(e), Math.atan2(P.y - e.y, P.x - e.x), e.r + 10, '#ff8080', 'e'); }
      else if (e.windT === 'charge') { e.charging = e.boss ? 0.6 : 0.45; e.chHit = 0; }
    }
    return;
  }
  if (TRIB && !e.tamma) { if (e.state !== 'idle') e.state = 'return'; }
  if (e.state === 'idle') {
    e.t -= dt;
    if (e.t <= 0) { e.t = rand(1.5, 4); e.wx = e.hx + rand(-40, 40); e.wy = e.hy + rand(-40, 40); }
    if (e.wx != null && Math.hypot(e.wx - e.x, e.wy - e.y) > 3) step(e.wx, e.wy, spd * 0.35);
    if (!P.dead && !TRIB && !Z.D.safe && d < (e.boss ? 150 : 95)) e.state = 'chase';
  } else if (e.state === 'return') {
    step(e.hx, e.hy, spd * 1.4); e.hp = Math.min(e.maxhp, e.hp + e.maxhp * 0.3 * dt); e.st = {};
    if (Math.hypot(e.hx - e.x, e.hy - e.y) < 6) e.state = 'idle';
  } else { // chase
    if (!e.tamma && (Math.hypot(e.hx - e.x, e.hy - e.y) > 380 || P.dead)) { e.state = 'return'; return; }
    if (e.tamma && P.dead) return;
    const ai = e.boss ? 'boss' : e.def.ai;
    if (e.boss && e.mcd <= 0 && d < 240) { bossMove(e); return; }
    if (ai === 'ranged') {
      if (d > 140) step(P.x, P.y, spd); else if (d < 70) step(e.x * 2 - P.x, e.y * 2 - P.y, spd * 0.7);
      if (d < 170 && e.cd <= 0) {
        e.cd = 2; const a = Math.atan2(P.y - 8 - ecy(e), P.x - e.x);
        PROJ.push({ x: e.x, y: ecy(e), vx: Math.cos(a) * 125, vy: Math.sin(a) * 125, life: 1.8, r: 4, dmg: e.atk * 0.9, from: 'e', kind: 'eorb', col: e.def.pc || '#ff6060' });
        e.face = P.x > e.x ? 1 : -1;
      }
    } else {
      if (ai === 'charge' && e.cd <= 0 && d < 150 && d > 34) { e.wind = 0.6; e.windT = 'charge'; e.cdir = Math.atan2(P.y - e.y, P.x - e.x); e.cd = 3.2; e.face = P.x > e.x ? 1 : -1; return; }
      if (d > e.r + P.cr + 6) step(P.x, P.y, spd);
      else if (e.cd <= 0) { e.wind = e.boss ? 0.45 : 0.35; e.windT = 'melee'; e.cd = e.boss ? 1.1 : 1.3; e.face = P.x > e.x ? 1 : -1; }
    }
  }
}
function bossMove(e) {
  const hpR = e.hp / e.maxhp;
  let opts = e.def.moves.filter(m => m !== e.last); if (!opts.length) opts = e.def.moves;
  const m = pick(opts); e.last = m;
  e.mcd = (hpR < 0.35 ? 2.0 : 3.0) + rand(0, 0.8);
  const atk = e.atk;
  if (m === 'slam') {
    STR.push({ x: P.x, y: P.y, r: 46, t: 0, delay: 0.9, from: 'e', kind: 'slam', col: '255,60,60', dmg: atk * 2.1 });
    if (hpR < 0.5) STR.push({ x: P.x + rand(-60, 60), y: P.y + rand(-40, 40), r: 40, t: -0.3, delay: 0.9, from: 'e', kind: 'slam', col: '255,60,60', dmg: atk * 2.1 });
  } else if (m === 'ring') {
    const waves = hpR < 0.5 ? 2 : 1;
    for (let w = 0; w < waves; w++) TIMERS.push({ t: w * 0.45, fn() { if (e.dead) return; const n = 14, off = w * 0.22; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + off; PROJ.push({ x: e.x, y: ecy(e), vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, life: 2.6, r: 5, dmg: atk * 0.9, from: 'e', kind: 'eorb', col: e.def.c }); } fxRing(e.x, e.y, 4, 30, e.def.c, 0.3, 3); } });
  } else if (m === 'charge') {
    e.wind = 0.75; e.windT = 'charge'; e.cdir = Math.atan2(P.y - e.y, P.x - e.x); e.face = P.x > e.x ? 1 : -1;
  } else if (m === 'summon') {
    const n = EN.filter(x => !x.dead && x.temp).length;
    if (n < 6 && e.def.minion) { for (let i = 0; i < 3; i++) { const mm = spawnEnemy({ type: e.def.minion, L: Math.max(0, e.L - 1), x: e.x, y: e.y }, { temp: 1, x: e.x + rand(-30, 30), y: e.y + rand(-30, 30) }); if (mm) burst(mm.x, mm.y - 6, '#a050ff', 12, 60); } }
    else bossMove(e);
  } else if (m === 'rain') {
    for (let i = 0; i < 7; i++) STR.push({ x: P.x + rand(-80, 80), y: P.y + rand(-55, 55), r: 26, t: -i * 0.12, delay: 1.0, from: 'e', kind: 'rain', col: '255,90,40', dmg: atk * 1.4 });
    STR.push({ x: P.x, y: P.y, r: 26, t: 0, delay: 1.0, from: 'e', kind: 'rain', col: '255,90,40', dmg: atk * 1.4 });
  }
}

// ================= LINH THÚ =================
function makePet() { PET = S.pet ? { x: P.x - 12, y: P.y, ft: 0, cd: 1, face: 1, hcd: 3 } : null; }
function hatchPet() {
  const x = Math.random(); const q = x < 0.05 ? 4 : x < 0.2 ? 3 : x < 0.5 ? 2 : x < 0.8 ? 1 : 0;
  const kind = pick(PETS);
  S.pet = { k: kind.k, q }; calcStats(); makePet();
  banner('Linh thú xuất thế!', `${kind.n} · ${RAR[q].n}`);
  burst(P.x, P.y - 10, '#fff0a0', 40, 100); sfx('level');
}
function updPet(dt) {
  if (!PET || !S.pet) return;
  PET.ft += dt;
  const tx = P.x - P.face * 16, ty = P.y + 2, d = Math.hypot(tx - PET.x, ty - PET.y);
  if (d > 220) { PET.x = tx; PET.y = ty; }
  else if (d > 6) { const s = Math.min(d * 4, 140); PET.x += (tx - PET.x) / d * s * dt; PET.y += (ty - PET.y) / d * s * dt; PET.face = tx > PET.x ? 1 : -1; PET.moving = true; } else PET.moving = false;
  PET.cd -= dt;
  const k = S.pet.k, q = S.pet.q;
  if (k === 'rabbit') { PET.hcd -= dt; if (PET.hcd <= 0) { PET.hcd = 4; if (S.hp < STAT.hp && !P.dead) { heal(STAT.hp * (0.025 + 0.008 * q)); burst(PET.x, PET.y - 6, '#9fffb0', 6, 30); } } }
  if (PET.cd <= 0 && !P.dead) {
    const t = nearestEnemy(P.x, P.y, 140, e => e.state === 'chase' || e.tamma);
    if (t) {
      PET.cd = k === 'bird' ? 0.6 : 1.1;
      const a = Math.atan2(ecy(t) - (PET.y - 6), t.x - PET.x); PET.face = Math.cos(a) > 0 ? 1 : -1;
      const mult = (k === 'bird' ? 0.2 : k === 'rabbit' ? 0.12 : 0.32) * (1 + 0.3 * q);
      PROJ.push({ x: PET.x, y: PET.y - (k === 'bird' ? 14 : 6), vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, life: 0.9, r: 3, mult, el: k === 'fox' ? 'dao' : null, chance: 0.4, from: 'p', kind: 'orb', col: PETS.find(p => p.k === k).c, pierce: 0, hit: new Set(), small: 1 });
    }
  }
}

// ================= HIỆU ỨNG =================
function burst(x, y, col, n, sp) { sp = sp || 80; for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(0.3, 1) * sp; PART.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8 - 10, life: rand(0.3, 0.7), max: 0.7, col, s: Math.random() < 0.3 ? 2 : 1, gr: 60 }); } }
function floatText(x, y, txt, col, sc, slow, font) { TXT.push({ x, y, txt, col, sc: sc || 1, t: 0, dur: font ? 1 : slow ? 1.2 : 0.85, vx: rand(-8, 8), font }); }
// ---- chữ số chí mạng vẽ sẵn (assets/fx, js/critfont.js) theo hệ vũ khí ----
const CRITIMG = {}, CRITCOL = { do: '#ff4a4a', kim: '#ffd24a', thuy: '#8ad8ff', loi: '#c890ff', muc: '#f0f0f0', hoa: '#ff8a2a', moc: '#8af0e8' };
for (const k in CRITFONT) { CRITIMG[k] = new Image(); CRITIMG[k].src = `assets/fx/${k}.png`; }
function critKey(o) {
  const el = o.el || wt();
  return o.stun ? 'loi' : ({ kiem: 'kim', dao: 'hoa', truong: 'thuy', cung: 'moc', quyen: 'muc' })[el] || 'do';
}
function fxCritHit(x, y, k) {
  const h = CRITFONT[k] && CRITFONT[k].hit, im = CRITIMG[k]; if (!h || !im.complete) return;
  FX.push({ t: 0, dur: 0.42, draw(c, f) {
    const q = f.t / f.dur, s = (0.42 + q * 0.3) * Math.min(1, 56 / Math.max(h[2], h[3])) * 1.6;
    c.save(); c.globalAlpha = q < 0.6 ? 1 : (1 - q) / 0.4; c.imageSmoothingEnabled = false;
    c.drawImage(im, h[0], h[1], h[2], h[3], Math.round(x - h[2] * s / 2), Math.round(y - h[3] * s / 2), h[2] * s, h[3] * s); c.restore();
  } });
}
// vẽ số bằng ảnh chữ; ký tự khác (K, M, .) vẽ chữ thường cùng màu
function drawCritText(c, txt, x, y, k, size) {
  const F = CRITFONT[k], im = CRITIMG[k]; if (!F || !im.complete) return false;
  const sc = size / 24, parts = [...txt].map(ch => { const g = ch >= '0' && ch <= '9' ? F.d[+ch] : null; return { ch, g, w: g ? g[2] * sc - 2 * sc : size * 0.42 }; });
  let cx = x - parts.reduce((a, p) => a + p.w, 0) / 2;
  c.imageSmoothingEnabled = false;
  for (const p of parts) {
    if (p.g) c.drawImage(im, p.g[0], p.g[1], p.g[2], p.g[3], Math.round(cx - sc), Math.round(y - p.g[3] * sc), Math.round(p.g[2] * sc), Math.round(p.g[3] * sc));
    else { c.font = `800 ${Math.round(size * 0.7)}px "Segoe UI",sans-serif`; c.lineWidth = 3; c.strokeStyle = '#000'; c.textAlign = 'left'; c.strokeText(p.ch, cx, y - 2); c.fillStyle = CRITCOL[k]; c.fillText(p.ch, cx, y - 2); c.textAlign = 'center'; }
    cx += p.w;
  }
  return true;
}
function fxSlash(x, y, ang, r, col, k) {
  FX.push({
    t: 0, dur: 0.17, draw(c, f) {
      const q = f.t / f.dur; c.save(); c.globalAlpha = 1 - q * 0.8;
      if (k === 'quyen') { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(x + Math.cos(ang) * r * 0.8, y + Math.sin(ang) * r * 0.8, 3 + q * 8, 0, 6.28); c.stroke(); c.restore(); return; }
      const sweep = Math.min(1, q * 2.5);
      c.lineCap = 'round';
      c.strokeStyle = col; c.lineWidth = k === 'dao' ? 5 : k === 'e' ? 2 : 3.5;
      c.beginPath(); c.arc(x, y, r * (0.75 + q * 0.25), ang - 1.1, ang - 1.1 + 2.2 * sweep); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(x, y, r * (0.75 + q * 0.25), ang - 1.1 + 0.4 * sweep, ang - 1.1 + 2.2 * sweep); c.stroke();
      c.restore();
    }
  });
}
function fxRing(x, y, r0, r1, col, dur, w) {
  FX.push({ t: 0, dur, draw(c, f) { const q = f.t / f.dur, r = r0 + (r1 - r0) * Math.sqrt(q); c.save(); c.globalAlpha = 1 - q; c.strokeStyle = col; c.lineWidth = w * (1 - q * 0.6); c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 6.283); c.stroke(); c.restore(); } });
}
function fxBolt(x0, y0, x1, y1, col, dur, thick) {
  const pts = [[x0, y0]], n = Math.max(3, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 12));
  for (let i = 1; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + rand(-6, 6), y0 + (y1 - y0) * t + rand(-6, 6)]); }
  pts.push([x1, y1]);
  FX.push({
    t: 0, dur, draw(c, f) {
      const q = f.t / f.dur; c.save(); c.globalAlpha = 1 - q; c.lineJoin = 'round';
      for (const [lw, cc] of [[(thick || 3) * 1.8, col], [(thick || 3) * 0.5, '#ffffff']]) { c.strokeStyle = cc; c.lineWidth = lw; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.stroke(); }
      c.restore();
    }
  });
}
function fxPillar(x, y, type) {
  for (let i = 0; i < 10; i++) PART.push({ x: x + rand(-8, 8), y: y - rand(0, 30), vx: rand(-10, 10), vy: rand(-90, -40), life: rand(0.4, 0.8), max: 0.8, col: pick(['#ffd040', '#ff8a20', '#ff5a10']), s: 2, gr: 0 });
  FX.push({
    t: 0, dur: 0.6, draw(c, f) {
      const q = f.t / f.dur, h = 64 * Math.min(1, q * 4) * (1 - q * 0.3), fl = Math.sin(f.t * 60) * 1.5;
      c.save(); c.globalAlpha = q > 0.6 ? (1 - q) / 0.4 : 1;
      c.fillStyle = 'rgba(255,90,20,0.55)'; c.fillRect(x - 9 + fl, y - h, 18, h);
      c.fillStyle = 'rgba(255,170,40,0.85)'; c.fillRect(x - 6 - fl, y - h + 4, 12, h - 4);
      c.fillStyle = 'rgba(255,240,160,0.95)'; c.fillRect(x - 2.5, y - h + 10, 5, h - 10);
      for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffd040' : '#ff7a20'; c.fillRect(x - 8 + ((i * 37 + Math.floor(f.t * 30)) % 16), y - h - 4 + ((i * 13) % 8), 3, 4); }
      c.fillStyle = 'rgba(255,120,20,0.35)'; c.beginPath(); c.ellipse(x, y, 16, 7, 0, 0, 6.28); c.fill();
      c.restore();
    }
  });
}
function fxSwordFall(x, y) {
  FX.push({
    t: 0, dur: 0.45, draw(c, f) {
      const q = Math.min(1, f.t / 0.14), yy = y - 90 * (1 - q);
      c.save(); c.globalAlpha = f.t > 0.25 ? 1 - (f.t - 0.25) / 0.2 : 1;
      c.fillStyle = 'rgba(255,240,150,0.35)'; c.fillRect(x - 1, yy - 30, 3, 26);
      c.fillStyle = '#e8eef8'; c.fillRect(x - 1, yy - 16, 3, 14); c.fillStyle = '#ffffff'; c.fillRect(x, yy - 16, 1, 14);
      c.fillStyle = '#e8c040'; c.fillRect(x - 3, yy - 18, 7, 2); c.fillStyle = '#6a4a2a'; c.fillRect(x - 1, yy - 23, 3, 5);
      if (q >= 1) { c.fillStyle = 'rgba(255,250,200,0.6)'; c.beginPath(); c.ellipse(x, y, 10, 4, 0, 0, 6.28); c.fill(); }
      c.restore();
    }
  });
}
function fxLevelUp(big) {
  const dur = big ? 2.2 : 1.3;
  FX.push({
    t: 0, dur, follow: 1, draw(c, f) {
      const q = f.t / f.dur, x = P.x, y = P.y, w = (big ? 22 : 12) * (1 - q * 0.5);
      c.save(); c.globalAlpha = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
      const g = c.createLinearGradient(0, y - 220, 0, y); g.addColorStop(0, 'rgba(255,240,160,0)'); g.addColorStop(1, big ? 'rgba(255,230,120,0.75)' : 'rgba(160,255,230,0.6)');
      c.fillStyle = g; c.fillRect(x - w, y - 220, w * 2, 222);
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x - w * 0.25, y - 220, w * 0.5, 222);
      c.restore();
    }
  });
  for (let i = 0; i < (big ? 3 : 1); i++) TIMERS.push({ t: i * 0.25, fn() { fxRing(P.x, P.y, 6, big ? 90 : 50, big ? '#ffe070' : '#a0ffe0', 0.7, 3); } });
  for (let i = 0; i < (big ? 70 : 30); i++) PART.push({ x: P.x + rand(-20, 20), y: P.y - rand(0, 20), vx: rand(-15, 15), vy: rand(-110, -30), life: rand(0.6, 1.4), max: 1.4, col: pick(big ? ['#ffe070', '#fff8c0', '#ffffff'] : ['#a0ffe0', '#ffffff']), s: Math.random() < 0.4 ? 2 : 1, gr: 0 });
}

// ================= BẢN ĐỒ & CHUYỂN VÙNG =================
function enterZone(id, pos) {
  Z = getZone(id); S.zone = id;
  EN = []; PROJ = []; FX = []; STR = []; ZN = []; LOOT = []; TXT = []; PART = []; TIMERS = TIMERS.filter(t => false);
  for (const sp of Z.spawns) { sp.alive = 0; for (let i = 0; i < sp.n; i++) spawnEnemy(sp); }
  const home = Z.spawnPt || (Z.D.safe ? { x: Z.portals[0].x, y: Z.portals[0].y + 44 } : Z.entry);
  let p = pos || home;
  if (blocked(p.x, p.y, 5)) p = home;
  P.x = p.x; P.y = p.y; P.portalCd = 1.2; P.dash = null; P.recall = 0;
  cam.x = P.x - VW / 2; cam.y = P.y - VH / 2;
  makePet();
  const D = Z.D;
  banner(D.n, D.island ? 'Đảo tiên lơ lửng · Linh khí dồi dào, đả tọa nhanh gấp bội' : D.safe ? 'Nơi an toàn · Đả tọa, luyện đan, rèn khí' : `${REALMS[D.r]} · quái Sơ kỳ → Viên mãn`);
  questEvent('zone', id);
  WP = [];
  save();
}
function updZoneObjects(dt) {
  // cổng
  P.portalCd -= dt;
  for (const pt of Z.portals) {
    if (P.portalCd <= 0 && Math.hypot(P.x - pt.x, P.y - pt.y) < 12 && !P.dead && !TRIB) {
      P.portalCd = 2;
      if (pt.kind === 'home') { enterZone(0); return; }
      if (pt.kind === 'tele') { openTeleport(); return; }
    }
  }
  // linh thảo
  for (const h of Z.herbs) {
    if (h.cd > 0) { h.cd -= dt; continue; }
    if (Math.hypot(P.x - h.x, P.y - h.y) < 12 && !P.dead) {
      h.cd = 45; const n = Math.random() < 0.25 ? 2 : 1; addItem(h.id, n);
      floatText(h.x, h.y - 14, `+${n} ${ITEM[h.id].n}`, '#9fffb0', 0.85); burst(h.x, h.y - 6, ITEM[h.id].c, 14, 50); sfx('coin');
    }
  }
  // vật rơi
  for (let i = LOOT.length - 1; i >= 0; i--) {
    const l = LOOT[i]; l.t += dt;
    if (l.z > 0 || l.vz > 0) { l.vz -= 260 * dt; l.z = Math.max(0, l.z + l.vz * dt); if (l.z === 0) l.vz = 0; l.x += l.vx * dt; l.y += l.vy * dt; }
    const d = Math.hypot(P.x - l.x, P.y - 6 - l.y);
    if (l.t > 0.6 && d < 70 && !P.dead) { const s = 220 * dt; l.x += (P.x - l.x) / d * Math.min(s, d); l.y += (P.y - 6 - l.y) / d * Math.min(s, d); }
    if (l.t > 0.6 && d < 8) { pickLoot(l); LOOT.splice(i, 1); }
    else if (l.t > 90) LOOT.splice(i, 1);
  }
}

// ================= VÒNG LẶP =================
function update(dt) {
  GT += dt;
  musicTick(dt);
  if (mode !== 'play' || paused) return;
  S.time += dt;
  // hẹn giờ
  for (let i = TIMERS.length - 1; i >= 0; i--) { const t = TIMERS[i]; t.t -= dt; if (t.t <= 0) { TIMERS.splice(i, 1); t.fn(); } }
  updPlayer(dt);
  if (TRIB) updTrib(dt);
  for (const e of EN) { if (Math.abs(e.x - P.x) < 520 && Math.abs(e.y - P.y) < 400 || e.state !== 'idle') updEnemy(e, dt); }
  // tách quái chồng nhau
  for (let i = 0; i < EN.length; i++) {
    const a = EN[i]; if (a.dead || a.state === 'idle') continue;
    for (let j = i + 1; j < EN.length; j++) {
      const b = EN[j]; if (b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (a.r + b.r) * 0.7;
      if (d < m && d > 0.01) { const push = (m - d) * 0.5; moveEnt(a, -dx / d * push, -dy / d * push); moveEnt(b, dx / d * push, dy / d * push); }
    }
  }
  EN = EN.filter(e => !(e.dead && e.deadT <= 0));
  updPet(dt);
  // đạn
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.life -= dt;
    if (p.home) {
      if (!p.tg || p.tg.dead) p.tg = nearestEnemy(p.x, p.y, 220, e => !p.hit.has(e));
      if (p.tg) { const a = Math.atan2(ecy(p.tg) - p.y, p.tg.x - p.x), ca = Math.atan2(p.vy, p.vx); let da = a - ca; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const na = ca + clamp(da, -8 * dt, 8 * dt); p.vx = Math.cos(na) * p.spd; p.vy = Math.sin(na) * p.spd; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    let dead = p.life <= 0;
    if (p.from === 'p') {
      for (const e of EN) {
        if (e.dead || p.hit.has(e)) continue;
        if (Math.hypot(e.x - p.x, ecy(e) - p.y) < e.r + p.r) {
          p.hit.add(e); hurtEnemy(e, p.mult, { el: p.el, chance: p.chance, fx: p.fx }); if (!p.small) sfx('hit');
          burst(p.x, p.y, p.col, 5, 60);
          if (p.pierce > 0) p.pierce--; else { dead = true; break; }
        }
      }
    } else if (!P.dead && Math.hypot(P.x - p.x, P.y - 8 - p.y) < P.cr + p.r + 2) { hurtPlayer(p.dmg); dead = true; burst(p.x, p.y, p.col, 6, 50); }
    if (p.kind === 'orb' || p.kind === 'eorb' || p.kind === 'shard') if (Math.random() < 0.5) PART.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col, s: 1, gr: 0 });
    if (dead) PROJ.splice(i, 1);
  }
  // đòn trễ (vòng cảnh báo)
  for (let i = STR.length - 1; i >= 0; i--) {
    const s = STR[i]; s.t += dt;
    if (s.follow) { s.x = P.x; s.y = P.y; }
    if (s.t >= s.delay) {
      STR.splice(i, 1);
      if (s.from === 'p') s.fn(s);
      else if (s.from === 'trib') {
        fxBolt(s.x + rand(-30, 30), s.y - 240, s.x, s.y, '#9ec8ff', 0.4, 4); FLASH = Math.max(FLASH, 0.25); shake = 7; sfx('thunder');
        burst(s.x, s.y, '#d0e8ff', 25, 120); fxRing(s.x, s.y, 4, s.r + 8, '#cfe4ff', 0.35, 3);
        if (Math.hypot(P.x - s.x, P.y - s.y) < s.r + P.cr) hurtPlayer(STAT.hp * (0.13 + TRIB.r * 0.01), { pure: 1, trib: 1 });
      } else {
        if (Math.hypot(P.x - s.x, P.y - s.y) < s.r + P.cr) hurtPlayer(s.dmg);
        if (s.kind === 'rain') { fxPillar(s.x, s.y, 'fire'); }
        else { fxRing(s.x, s.y, 4, s.r + 6, '#ff9070', 0.35, 4); burst(s.x, s.y, '#c8a080', 20, 100); shake = Math.max(shake, 4); }
      }
    }
  }
  // vùng hiệu ứng kéo dài
  for (let i = ZN.length - 1; i >= 0; i--) {
    const z = ZN[i]; z.t += dt; z.acc += dt;
    if (z.upd) z.upd(z, dt);
    while (z.acc >= z.tick) { z.acc -= z.tick; z.fn(z); }
    if (z.t >= z.dur) ZN.splice(i, 1);
  }
  for (const f of FX) f.t += dt; FX = FX.filter(f => f.t < f.dur);
  for (const p of PART) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.gr || 0) * dt; p.vx *= 0.97; } PART = PART.filter(p => p.life > 0);
  if (PART.length > 900) PART.splice(0, PART.length - 900);
  for (const t of TXT) t.t += dt; TXT = TXT.filter(t => t.t < t.dur);
  shake = Math.max(0, shake - dt * 25); FLASH = Math.max(0, FLASH - dt * 1.5);
  updZoneObjects(dt);
}

function updPlayer(dt) {
  for (let i = 0; i < 3; i++) P.cds[i] = Math.max(0, P.cds[i] - dt);
  P.atkCd -= dt; P.potCd[0] -= dt; P.potCd[1] -= dt; P.flash -= dt; P.inv -= dt; P.combatT += dt;
  if (P.buffKC > 0) { P.buffKC -= dt; if (P.buffKC <= 0) calcStats(); if (Math.random() < 0.3) PART.push({ x: P.x + rand(-8, 8), y: P.y - rand(0, 20), vx: 0, vy: -30, life: 0.5, max: 0.5, col: '#ffd040', s: 1, gr: 0 }); }
  if (P.swing) { P.swing.t += dt; if (P.swing.t > P.swing.dur) P.swing = null; }
  if (P.dead) return;
  // hồi phục
  const inCombat = P.combatT < 4;
  const hr = P.med ? 0.05 : inCombat ? 0.003 : 0.02, mr = P.med ? 0.08 : inCombat ? 0.012 : 0.04;
  S.hp = Math.min(STAT.hp, S.hp + STAT.hp * hr * dt); S.mp = Math.min(STAT.mp, S.mp + STAT.mp * mr * dt);
  if (P.med) {
    P.medAcc += dt;
    if (P.medAcc >= 1) { P.medAcc -= 1; addExp(needExp(Math.min(S.L, 20)) / 150 * (Z.D.island ? 2 : Z.D.safe ? 1.2 : 1), true); questEvent('med'); }
    if (Math.random() < 0.35) { const a = rand(0, 6.28); PART.push({ x: P.x + Math.cos(a) * 22, y: P.y - 6 + Math.sin(a) * 12, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 18 - 8, life: 0.7, max: 0.7, col: pick(['#a0ffe0', '#fff8c0', '#80c0ff']), s: 1, gr: 0 }); }
  }
  // nhập liệu di chuyển
  let mx = 0, my = 0;
  if (!TRIB || true) {
    if (KEYS['a'] || KEYS['arrowleft']) mx -= 1; if (KEYS['d'] || KEYS['arrowright']) mx += 1;
    if (KEYS['w'] || KEYS['arrowup']) my -= 1; if (KEYS['s'] || KEYS['arrowdown']) my += 1;
    if (JOY.on) { mx = JOY.x; my = JOY.y; }
  }
  const manual = Math.hypot(mx, my) > 0.15;
  if (manual) { stopMed(); P.recall = 0; }
  if (P.dash) {
    const D = P.dash; D.t -= dt; moveEnt(P, D.vx * dt, D.vy * dt);
    for (const e of EN) if (!e.dead && !D.hit.has(e) && Math.hypot(e.x - P.x, e.y - P.y) < 16 + e.r) { D.hit.add(e); hurtEnemy(e, D.mult, { el: D.el, kb: D.kb, fx: D.fx }); }
    if (D.trail && (D.tt = (D.tt || 0) - dt) <= 0) { D.tt = 0.035; if (D.trail === 'vet') anim('vet', P.x, P.y - 8, { dur: 0.3, sc: 1, rot: Math.atan2(D.vy, D.vx) + Math.PI }); else anim(D.trail, P.x, P.y, { dur: 0.45, sc: 1.2, bottom: 1 }); }
    for (let i = 0; i < 3; i++) PART.push({ x: P.x + rand(-4, 4), y: P.y - rand(2, 16), vx: rand(-10, 10), vy: rand(-20, 0), life: 0.35, max: 0.35, col: D.col, s: 2, gr: 0 });
    if (D.t <= 0) P.dash = null;
    P.vx = D.vx; P.vy = D.vy;
    return;
  }
  if (!manual && S.auto && !TRIB && !Z.D.safe) { const v = autoHunt(dt); mx = v[0]; my = v[1]; }
  else if (!manual && S.auto && TRIB && TRIB.phase === 'tamma') { const v = autoHunt(dt); mx = v[0]; my = v[1]; }
  const l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; }
  P.moving = l > 0.15;
  const spd = STAT.spd * (P.med ? 0 : 1);
  const ox = P.x, oy = P.y;
  if (P.moving) {
    moveEnt(P, mx * spd * dt, my * spd * dt);
    if (!P.swing) { if (Math.abs(mx) > Math.abs(my) * 0.8) { P.dir = 'side'; P.face = mx > 0 ? 1 : -1; } else P.dir = my < 0 ? 'up' : 'down'; P.aim = Math.atan2(my, mx); }
    P.ft += dt;
    if (Math.random() < 0.08) PART.push({ x: P.x + rand(-3, 3), y: P.y, vx: 0, vy: -6, life: 0.35, max: 0.35, col: 'rgba(220,210,180,0.7)', s: 1, gr: 0 });
  }
  P.vx = (P.x - ox) / Math.max(dt, 0.001); P.vy = (P.y - oy) / Math.max(dt, 0.001);
  if (KEYS[' '] || KEYS['j'] || KEYS['mouse'] || JOY.atk) basicAttack();
  // về thôn
  if (P.recall > 0) {
    P.recall -= dt;
    if (Math.random() < 0.5) { const a = rand(0, 6.28); PART.push({ x: P.x + Math.cos(a) * 14, y: P.y - 4 + Math.sin(a) * 8, vx: 0, vy: -40, life: 0.6, max: 0.6, col: '#80e0ff', s: 1, gr: 0 }); }
    if (P.recall <= 0) enterZone(0);
  }
}
function autoHunt(dt) {
  if (S.hp / STAT.hp < 0.45) usePot(0);
  if (S.mp / STAT.mp < 0.2) usePot(1);
  const w = WEP[wt()];
  let tgt = nearestEnemy(P.x, P.y, 230, e => e.state !== 'return');
  if (!tgt) tgt = nearestEnemy(P.x, P.y, 1400, e => e.state !== 'return' && !e.boss && (e.L <= S.L + 1));
  if (!tgt) return [0, 0];
  const d = dist(P, tgt), want = w.melee ? w.range * 0.7 + tgt.r * 0.6 : w.range * 0.7;
  if (d < want + 40) {
    for (let i = 2; i >= 0; i--) if (canSkill(i)) { if (i === 2 && !(tgt.boss || EN.filter(e => !e.dead && dist(e, P) < 130).length >= 3)) continue; useSkill(i); break; }
    basicAttack();
  }
  if (d > want) {
    let ax = (tgt.x - P.x) / d, ay = (tgt.y - P.y) / d;
    if (P.unstick > 0) { P.unstick -= dt; return [P.ux, P.uy]; }
    P.stuckT += dt;
    if (P.stuckT > 0.5) { const moved = Math.hypot(P.x - P.lx, P.y - P.ly); P.stuckT = 0; P.lx = P.x; P.ly = P.y; if (moved < 4) { P.unstick = 0.6; const s = Math.random() < 0.5 ? 1 : -1; P.ux = -ay * s; P.uy = ax * s; } }
    return [ax, ay];
  }
  return [0, 0];
}

// ================= VẼ =================
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (mode === 'title') { drawTitleBG(); return; }
  ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, cv.width, cv.height);
  const WW = Z.W * TS, HH = Z.H * TS;
  let tx = P.x - VW / 2, ty = P.y - 10 - VH / 2;
  tx = WW < VW ? (WW - VW) / 2 : clamp(tx, 0, WW - VW); ty = HH < VH ? (HH - VH) / 2 : clamp(ty, 0, HH - VH);
  cam.x += (tx - cam.x) * 0.18; cam.y += (ty - cam.y) * 0.18;
  if (Math.abs(tx - cam.x) > 300 || Math.abs(ty - cam.y) > 300) { cam.x = tx; cam.y = ty; }
  const sx = shake ? rand(-shake, shake) * 0.5 : 0, sy = shake ? rand(-shake, shake) * 0.5 : 0;
  const ox = Math.round((cam.x + sx) * ZOOM), oy = Math.round((cam.y + sy) * ZOOM);
  ctx.setTransform(ZOOM, 0, 0, ZOOM, -ox, -oy);
  const vx0 = cam.x - 40, vy0 = cam.y - 40, vx1 = cam.x + VW + 40, vy1 = cam.y + VH + 60;
  const inV = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1 + 40;
  // nền
  const gx = Math.max(0, Math.floor(cam.x) - 2), gy = Math.max(0, Math.floor(cam.y) - 2);
  const gw = Math.min(Z.ground.width - gx, Math.ceil(VW) + 6), gh = Math.min(Z.ground.height - gy, Math.ceil(VH) + 6);
  if (gw > 0 && gh > 0) ctx.drawImage(Z.ground, gx, gy, gw, gh, gx, gy, gw, gh);
  // nước lấp lánh
  const pal = Z.D.pal;
  const tx0 = Math.max(0, Math.floor(cam.x / TS)), ty0 = Math.max(0, Math.floor(cam.y / TS)), tx1 = Math.min(Z.W - 1, Math.ceil((cam.x + VW) / TS)), ty1 = Math.min(Z.H - 1, Math.ceil((cam.y + VH) / TS));
  ctx.fillStyle = pal.lava ? 'rgba(255,200,80,0.55)' : pal.void ? 'rgba(200,200,255,0.7)' : 'rgba(255,255,255,0.35)';
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    if (Z.T[y * Z.W + x] !== 2) continue;
    const ph = (x * 7 + y * 13 + Math.floor(GT * 2)) % 9;
    if (ph < 2) ctx.fillRect(x * TS + ((x * 5 + y * 3) % 10) + 2, y * TS + ((x * 3 + y * 7) % 10) + 3, ph ? 4 : 3, 1);
  }
  // cổng & trận pháp
  for (const pt of Z.portals) if (inV(pt.x, pt.y)) drawPortal(pt);
  // vùng hiệu ứng mặt đất
  for (const z of ZN) drawZoneFx(z);
  for (const f of FX) if (f.ground) f.draw(ctx, f);
  // vòng cảnh báo
  for (const s of STR) {
    if (s.t < 0 || s.nw) continue;
    const q = clamp(s.t / s.delay, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(${s.col},${0.12 + q * 0.12})`; ctx.strokeStyle = `rgba(${s.col},0.8)`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = `rgba(${s.col},0.35)`; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * q, s.r * 0.7 * q, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  for (const e of EN) if (!e.dead && e.wind > 0 && e.windT === 'charge') {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.cdir); ctx.fillStyle = 'rgba(255,50,50,0.22)'; ctx.fillRect(0, -e.r * 0.8, e.boss ? 170 : 125, e.r * 1.6); ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.strokeRect(0, -e.r * 0.8, e.boss ? 170 : 125, e.r * 1.6); ctx.restore();
  }
  // đối tượng xếp theo chiều sâu
  const L = [];
  for (const t of Z.trees) if (inV(t.x, t.y)) L.push({ y: t.y, f: drawTree, o: t });
  if (Z.pieces) for (const p of Z.pieces) if (p.x < vx1 && p.x + p.w > vx0 && p.y < vy1 + 40 && p.y + p.h > vy0) L.push({ y: p.b, f: drawPiece, o: p });
  for (const h of Z.houses) { const [hw, hh] = houseSize(h.kind), l = h.x + 33 - hw / 2, t = h.y + 64 - hh; if (l < vx1 && l + hw > vx0 && t < vy1 + 40 && h.y + 64 > vy0) L.push({ y: h.y + 62, f: drawHouse, o: h }); }
  for (const n of Z.npcs) if (inV(n.x, n.y)) L.push({ y: n.y, f: drawNPC, o: n });
  for (const h of Z.herbs) if (h.cd <= 0 && inV(h.x, h.y)) L.push({ y: h.y, f: drawHerb, o: h });
  for (const e of EN) if (inV(e.x, e.y)) L.push({ y: e.y, f: drawEnemy, o: e });
  for (const l of LOOT) if (inV(l.x, l.y)) L.push({ y: l.y - 1, f: drawLoot, o: l });
  if (!P.dead) L.push({ y: P.y, f: drawPlayer, o: P });
  if (PET) L.push({ y: PET.y, f: drawPet, o: PET });
  L.sort((a, b) => a.y - b.y);
  for (const d of L) d.f(d.o);
  // đạn & hiệu ứng
  for (const p of PROJ) drawProj(p);
  for (const f of FX) if (!f.ground) f.draw(ctx, f);
  for (const p of PART) { ctx.globalAlpha = clamp(p.life / (p.max * 0.6), 0, 1); ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  ctx.globalAlpha = 1;
  // ===== lớp màn hình =====
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (Z.D.tint) { ctx.fillStyle = Z.D.tint; ctx.fillRect(0, 0, cv.width, cv.height); }
  drawLabels(ox, oy);
  drawWeather();
  if (TRIB) {
    ctx.fillStyle = 'rgba(8,10,30,0.42)'; ctx.fillRect(0, 0, cv.width, cv.height);
    const g = ctx.createLinearGradient(0, 0, 0, cv.height * 0.35); g.addColorStop(0, 'rgba(20,20,40,0.85)'); g.addColorStop(1, 'rgba(20,20,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height * 0.35);
    for (let i = 0; i < 9; i++) { const x = ((i * 211 + GT * 18 * (i % 2 ? 1 : -1)) % (cv.width + 300)) - 150; ctx.fillStyle = 'rgba(40,40,70,0.6)'; ctx.beginPath(); ctx.ellipse(x, 20 * DPR + (i % 3) * 18 * DPR, 140 * DPR, 30 * DPR, 0, 0, 6.28); ctx.fill(); }
  }
  if (FLASH > 0) { ctx.fillStyle = `rgba(230,240,255,${FLASH})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (!VIG || VIG.w !== cv.width) { VIG = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.35, cv.width / 2, cv.height / 2, cv.height * 0.95); VIG.addColorStop(0, 'rgba(0,0,0,0)'); VIG.addColorStop(1, 'rgba(0,0,0,0.5)'); VIG.w = cv.width; }
  ctx.fillStyle = VIG; ctx.fillRect(0, 0, cv.width, cv.height);
  if (P.dead) { ctx.fillStyle = 'rgba(60,0,0,0.35)'; ctx.fillRect(0, 0, cv.width, cv.height); }
}
let VIG = null;
function shadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, 6.283); ctx.fill(); }
function drawTree(t) { const img = treeSprite(t.kind, t.v); shadow(t.x, t.y, 11, 4); ctx.drawImage(img, Math.round(t.x - img.width / 2), Math.round(t.y - img.height + 2)); }
function drawHouse(h) { const img = houseSprite(h.roof, h.kind); if (h.kind === 'lantern') shadow(h.x + 33, h.y + 63, 5, 2); ctx.drawImage(img, Math.round(h.x + 33 - img.width / 2), h.y + 64 - img.height); }
function drawNPC(n) {
  shadow(n.x, n.y, 6, 2.5);
  const img = humanSprite('down', 0, n.robe, '#e8c040', n.hair, { beard: n.beard, fem: n.fem, apron: n.apron });
  const bob = Math.sin(GT * 2 + n.x) > 0.6 ? 1 : 0;
  ctx.drawImage(img, n.x - 8, n.y - 22 + bob);
  // dấu chấm than nhiệm vụ
  if (n.id === 'lao' || (n.id === 'duoc' && RECIPES.some(r => canCraft(r))) || (n.id === 'ren' && false)) {
    const yy = n.y - 30 + Math.sin(GT * 4) * 1.5; ctx.fillStyle = '#ffd030'; ctx.fillRect(n.x - 1, yy, 2, 4); ctx.fillRect(n.x - 1, yy + 5, 2, 1);
  }
}
function drawHerb(h) {
  const img = herbSprite(ITEM[h.id].c), a = 0.35 + Math.sin(GT * 3 + h.x) * 0.15;
  ctx.fillStyle = ITEM[h.id].c; ctx.globalAlpha = a * 0.5; ctx.beginPath(); ctx.ellipse(h.x, h.y - 6, 10, 8, 0, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(img, h.x - 6, h.y - 14);
  if (Math.random() < 0.04) PART.push({ x: h.x + rand(-5, 5), y: h.y - rand(4, 12), vx: 0, vy: -12, life: 0.8, max: 0.8, col: ITEM[h.id].c, s: 1, gr: 0 });
}
function drawLoot(l) {
  const y = Math.round(l.y - l.z - 2 + (l.z === 0 ? Math.sin(GT * 4 + l.x) * 1 : 0));
  shadow(l.x, l.y, 3, 1.5);
  if (l.kind === 'stone') ctx.drawImage(stoneSprite(), Math.round(l.x) - 4, y - 10);
  else {
    const col = l.kind === 'gear' ? RAR[l.it.rar].c : ITEM[l.id].c;
    if (l.kind === 'gear' && l.it.rar >= 2) { ctx.fillStyle = col; ctx.globalAlpha = 0.25 + Math.sin(GT * 5) * 0.1; ctx.fillRect(Math.round(l.x) - 2, y - 40, 4, 38); ctx.globalAlpha = 1; }
    const url = l.kind === 'gear' ? null : 1;
    ctx.fillStyle = shade(col, -0.5); ctx.fillRect(Math.round(l.x) - 4, y - 8, 8, 8); ctx.fillStyle = col; ctx.fillRect(Math.round(l.x) - 3, y - 7, 6, 6); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(l.x) - 2, y - 6, 2, 1);
  }
}
function drawPortal(pt) {
  const t = GT, x = pt.x, y = pt.y, big = pt.kind === 'tele';
  const R = big ? 22 : 14;
  ctx.save();
  ctx.fillStyle = big ? 'rgba(120,220,255,0.18)' : 'rgba(140,255,200,0.18)'; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.6, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = big ? '#7fe0ff' : '#90ffc8'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.6, 0, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, R * 0.65, R * 0.39, 0, 0, 6.283); ctx.stroke();
  for (let i = 0; i < (big ? 8 : 6); i++) { const a = t * 1.2 + i / (big ? 8 : 6) * 6.283; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x + Math.cos(a) * R * 0.82), Math.round(y + Math.sin(a) * R * 0.49), 2, 1); }
  const g = ctx.createLinearGradient(0, y - 40, 0, y); g.addColorStop(0, 'rgba(140,230,255,0)'); g.addColorStop(1, 'rgba(140,230,255,0.3)');
  ctx.fillStyle = g; ctx.fillRect(x - R * 0.6, y - 40, R * 1.2, 40);
  ctx.restore();
  if (Math.random() < 0.15) PART.push({ x: x + rand(-R * 0.6, R * 0.6), y: y - rand(0, 6), vx: 0, vy: -25, life: 0.9, max: 0.9, col: '#bff4ff', s: 1, gr: 0 });
}
function drawZoneFx(z) {
  const q = z.t / z.dur, fade = q > 0.85 ? (1 - q) / 0.15 : Math.min(1, z.t * 5);
  ctx.save(); ctx.globalAlpha = fade;
  if (z.kind === 'poison') {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + GT * 0.5, rr = z.r * 0.55; ctx.fillStyle = 'rgba(120,220,60,0.22)'; ctx.beginPath(); ctx.ellipse(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr * 0.6, z.r * 0.55, z.r * 0.35, 0, 0, 6.28); ctx.fill(); }
    if (Math.random() < 0.5) PART.push({ x: z.x + rand(-z.r, z.r), y: z.y + rand(-z.r * 0.6, z.r * 0.6), vx: 0, vy: -15, life: 0.8, max: 0.8, col: '#9aff5a', s: 2, gr: 0 });
  } else if (z.kind === 'vortex') {
    drawSk(ctx, 'xoay', Math.floor(z.t * 16) % 24, z.x, z.y, z.r * 2.3 / 92, { pass: 3, glow: 0.5 });
    ctx.strokeStyle = 'rgba(100,190,255,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * (0.35 + i * 0.3), z.r * (0.35 + i * 0.3) * 0.6, 0, GT * (4 - i) + i, GT * (4 - i) + i + 4); ctx.stroke(); }
    ctx.fillStyle = 'rgba(80,160,255,0.2)'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.6, 0, 0, 6.28); ctx.fill();
  } else if (z.kind === 'swordrain') {
    drawSk(ctx, 'kiemvung', Math.floor(z.t * 14) % 24, z.x, z.y, z.r * 2.3 / 89, { pass: 3, glow: 0.5 });
    ctx.strokeStyle = 'rgba(255,240,150,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.7, 0, 0, 6.28); ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,150,0.08)'; ctx.fill();
  }
  ctx.restore();
}
function drawPlayer() {
  const x = Math.round(P.x), y = Math.round(P.y);
  const r = Math.min(5, realmOf(S.L));
  if (r >= 1 || P.med) { // hào quang
    ctx.save(); ctx.globalAlpha = 0.25 + Math.sin(GT * 3) * 0.08; ctx.fillStyle = ['#a0ffe0', '#60e0c0', '#ffd860', '#c090ff', '#ff7060', '#ffffff'][r];
    ctx.beginPath(); ctx.ellipse(x, y, 11 + r, 4 + r * 0.4, 0, 0, 6.28); ctx.fill(); ctx.restore();
  }
  shadow(x, y, 6, 2.5);
  const fr = P.moving ? Math.floor(P.ft * 9) % 4 : 0;
  const dir = P.med ? 'down' : P.dir;
  const LC = LOOKCOL || { robe: ROBES[r], trim: '#e8c040', hair: '#2a1d1a', fem: false, hat: r >= 4 ? 'crown' : '' };
  const img = humanSprite(dir, fr, LC.robe, LC.trim, LC.hair, { hat: LC.hat, fem: LC.fem });
  const k = wt();
  const handX = x + (dir === 'side' ? P.face * 3 : 5), handY = y - 8;
  let wa = P.aim;
  if (P.swing) { const q = P.swing.t / P.swing.dur; wa = WEP[k].melee ? P.swing.ang - 1.1 + 2.2 * Math.min(1, q * 2) : P.swing.ang; }
  else if (!WEP[k].melee) wa = P.aim; else wa = P.face > 0 ? 0.9 : Math.PI - 0.9;
  const behind = dir === 'up';
  drawRealmBack(x, y + (P.med ? 3 : 0), dir, P.face, r);
  if (behind && !P.med) drawWeapon(k, handX, handY, wa);
  ctx.save(); ctx.translate(x, y + (P.med ? 3 : 0));
  if (dir === 'side' && P.face < 0) ctx.scale(-1, 1);
  if (P.inv > 0 && !P.dash && Math.floor(GT * 20) % 2) ctx.globalAlpha = 0.5;
  if (P.med) { ctx.drawImage(img, 0, 0, 16, 17, -8, -22, 16, 17); ctx.fillStyle = LC.robe; ctx.fillRect(-7, -6, 14, 3); ctx.fillStyle = shade(LC.robe, -0.3); ctx.fillRect(-7, -3, 14, 1); }
  else ctx.drawImage(img, -8, -22);
  if (P.flash > 0) { ctx.globalAlpha = 0.7; ctx.drawImage(whiteOf('pl_' + dir + fr + LC.robe + LC.hair + LC.hat + LC.fem, img), -8, -22); }
  ctx.restore();
  if (!behind && !P.med) drawWeapon(k, handX, handY, wa);
  drawRealmFront(x, y + (P.med ? 3 : 0), dir, P.face, r);
  if (P.buffKC > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, P.buffKC * 2) * (0.75 + Math.sin(GT * 6) * 0.2); drawSk(ctx, 'kimho', 3 + Math.floor(GT * 8) % 4, x, y + 3, 1.5, { bottom: 1, add: 1, pass: 2 }); ctx.restore(); }
}
function drawWeapon(k, x, y, ang) {
  const c = ctx; c.save(); c.translate(x, y); c.rotate(ang);
  if (k === 'kiem') { c.fillStyle = '#6a4a2a'; c.fillRect(-4, -1, 4, 2); c.fillStyle = '#e8c040'; c.fillRect(0, -2.5, 2, 5); c.fillStyle = '#dfe6f2'; c.fillRect(2, -1, 12, 2); c.fillStyle = '#ffffff'; c.fillRect(2, -1, 12, 1); c.fillRect(14, -0.5, 2, 1); }
  else if (k === 'dao') { c.fillStyle = '#6a4a2a'; c.fillRect(-4, -1, 4, 2); c.fillStyle = '#c0402a'; c.fillRect(0, -2, 1, 4); c.fillStyle = '#c8ced8'; c.fillRect(1, -1, 11, 3); c.fillRect(12, -1, 2, 2); c.fillStyle = '#ffffff'; c.fillRect(1, 1, 12, 1); }
  else if (k === 'truong') { c.fillStyle = '#8a5a2a'; c.fillRect(-7, -1, 19, 2); c.fillStyle = '#58b8ff'; c.globalAlpha = 0.35; c.beginPath(); c.arc(14, 0, 5, 0, 6.28); c.fill(); c.globalAlpha = 1; c.fillRect(12, -2, 4, 4); c.fillStyle = '#ffffff'; c.fillRect(13, -1, 1, 1); }
  else if (k === 'cung') { c.strokeStyle = '#8a5a2a'; c.lineWidth = 1.6; c.beginPath(); c.arc(-2, 0, 9, -1.15, 1.15); c.stroke(); c.strokeStyle = '#eeeeee'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-2 + Math.cos(-1.15) * 9, Math.sin(-1.15) * 9); c.lineTo(P.swing ? -4 : -1, 0); c.lineTo(-2 + Math.cos(1.15) * 9, Math.sin(1.15) * 9); c.stroke(); }
  else { c.fillStyle = 'rgba(224,168,96,0.4)'; c.beginPath(); c.arc(4, 0, 3.5, 0, 6.28); c.fill(); c.fillStyle = '#e0a860'; c.fillRect(2, -1.5, 4, 3); }
  c.restore();
}
function drawEnemy(e) {
  const fr = (e.moving || e.def.sh === 'wisp' || e.def.sh === 'ghost') ? Math.floor(e.ft * 6) % 2 : 0;
  let img, s = e.sc;
  if (e.tamma) img = humanSprite(P.x > e.x ? 'side' : 'down', fr * 2, '#2a1036', '#a040ff', '#0a0010');
  else if (e.boss && BOSS_ART[e.type]) { img = bossSprite(e.type, fr); s = 1; }
  else img = mobSprite(e.def.sh, e.def.c, fr, e.def.x, e.def.g);
  const w = img.width * s, h = img.height * s;
  e.imgH = h;
  const fl = (e.def.sh === 'wisp' || e.def.sh === 'ghost') ? Math.round(Math.sin(GT * 3 + e.id) * 2) : 0;
  let a = 1; if (e.dead) a = Math.max(0, e.deadT / 0.45);
  shadow(e.x, e.y, w * 0.32, 2.5 * s);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(e.x), Math.round(e.y));
  if (e.boss && !e.dead) { ctx.globalAlpha = 0.25 + Math.sin(GT * 4) * 0.1; ctx.fillStyle = e.tamma ? '#a040ff' : '#ff3030'; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.45, w * 0.16, 0, 0, 6.28); ctx.fill(); ctx.globalAlpha = a; }
  if (e.face < 0) ctx.scale(-1, 1);
  if (e.tamma) { ctx.globalAlpha = 0.85 * a; }
  ctx.drawImage(img, Math.round(-w / 2), -h - fl, w, h);
  const key = img.k;
  if (e.flash > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(whiteOf(key, img), Math.round(-w / 2), -h - fl, w, h); }
  else if (e.st.frozen > 0) { ctx.globalAlpha = 0.55; ctx.drawImage(tintOf(key, img, '#a8e8ff'), Math.round(-w / 2), -h - fl, w, h); }
  else if (e.wind > 0) { ctx.globalAlpha = 0.3 + Math.sin(GT * 40) * 0.2; ctx.drawImage(tintOf(key, img, '#ff2020'), Math.round(-w / 2), -h - fl, w, h); }
  else if (e.st.burn) { ctx.globalAlpha = 0.25; ctx.drawImage(tintOf(key, img, '#ff6a00'), Math.round(-w / 2), -h - fl, w, h); }
  else if (e.st.poison) { ctx.globalAlpha = 0.25; ctx.drawImage(tintOf(key, img, '#60ff20'), Math.round(-w / 2), -h - fl, w, h); }
  ctx.restore();
  if (e.tamma && !e.dead) { const k = wt(); drawWeapon(k, e.x + 4, e.y - 8, P.x > e.x ? 0.6 : Math.PI - 0.6); }
  if (e.st.root > 0 && !e.dead) { ctx.strokeStyle = '#3a9a2a'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(e.x - 6 + i * 6, e.y); ctx.quadraticCurveTo(e.x - 8 + i * 6, e.y - 8, e.x - 3 + i * 4, e.y - 12); ctx.stroke(); } }
  if (e.st.stun > 0 && !e.st.frozen && !e.st.root && !e.dead) { for (let i = 0; i < 3; i++) { const aa = GT * 6 + i * 2.1; ctx.fillStyle = '#ffe060'; ctx.fillRect(Math.round(e.x + Math.cos(aa) * 6), Math.round(e.y - h - 3 + Math.sin(aa) * 2), 2, 2); } }
}
function drawPet(p) {
  const k = S.pet.k, def = PETS.find(x => x.k === k);
  const fr = (p.moving || k === 'bird') ? Math.floor(p.ft * (k === 'bird' ? 8 : 7)) % 2 : 0;
  const img = k === 'fox' ? mobSprite('quad', def.c, fr, 'fox') : k === 'bird' ? mobSprite('bird', def.c, fr) : mobSprite('rabbit', def.c, fr);
  const lift = k === 'bird' ? 12 + Math.round(Math.sin(GT * 3) * 2) : 0;
  const sc = k === 'fox' ? 0.75 : 0.85;
  shadow(p.x, p.y, 5, 2);
  ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y - lift)); if (p.face < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, Math.round(-img.width * sc / 2), -Math.round(img.height * sc), Math.round(img.width * sc), Math.round(img.height * sc));
  ctx.restore();
  if (S.pet.q >= 3 && Math.random() < 0.1) PART.push({ x: p.x + rand(-5, 5), y: p.y - lift - rand(2, 10), vx: 0, vy: -10, life: 0.6, max: 0.6, col: RAR[S.pet.q].c, s: 1, gr: 0 });
}
function drawProj(p) {
  const c = ctx, x = p.x, y = p.y;
  if (p.kind === 'arrow') { c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx)); c.fillStyle = '#c8a070'; c.fillRect(-8, -0.5, 9, 1); c.fillStyle = '#ffffff'; c.fillRect(1, -1, 3, 2); c.fillStyle = p.col; c.fillRect(-9, -1.5, 3, 1); c.fillRect(-9, 0.5, 3, 1); c.restore(); }
  else if (p.kind === 'fsword') { c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx)); c.globalAlpha = 0.35; c.fillStyle = '#fff4a0'; c.fillRect(-16, -1.5, 14, 3); c.globalAlpha = 1; c.fillStyle = '#e8eef8'; c.fillRect(-2, -1, 10, 2); c.fillStyle = '#fff'; c.fillRect(-2, -1, 10, 1); c.fillStyle = '#e8c040'; c.fillRect(-4, -2, 2, 4); c.fillStyle = '#6a4a2a'; c.fillRect(-7, -0.5, 3, 1.5); c.restore(); }
  else if (p.kind === 'shard') { c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx)); c.fillStyle = '#9ae0ff'; c.fillRect(-5, -1.5, 9, 3); c.fillStyle = '#ffffff'; c.fillRect(-2, -0.5, 7, 1); c.restore(); }
  else { const r = p.small ? 2 : p.r; c.fillStyle = p.col; c.globalAlpha = 0.35; c.beginPath(); c.arc(x, y, r + 2, 0, 6.28); c.fill(); c.globalAlpha = 1; c.fillRect(Math.round(x - r / 2 - 1), Math.round(y - r / 2 - 1), r + 1, r + 1); c.fillStyle = '#fff'; c.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2); }
}
function lvColor(L) { const d = L - S.L; return d >= 2 ? '#ff5a5a' : d >= 1 ? '#ffb060' : d <= -3 ? '#9aa0a0' : d <= -1 ? '#8fff8f' : '#ffffff'; }
function drawLabels(ox, oy) {
  const c = ctx, f = DPR;
  const sx = x => x * ZOOM - ox, sy = y => y * ZOOM - oy;
  c.textAlign = 'center'; c.lineJoin = 'round';
  const label = (txt, x, y, size, col, bold) => { c.font = `${bold ? '700 ' : '600 '}${Math.round(size * f)}px "Segoe UI",Tahoma,sans-serif`; c.lineWidth = 3 * f; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); };
  for (const n of Z.npcs) { const x = sx(n.x), y = sy(n.y - 24); if (x < -100 || x > cv.width + 100 || y < -50 || y > cv.height + 50) continue; label(n.n, x, y, 12, '#ffe08a', 1); label(n.role, x, y + 13 * f, 10, '#bfe8ff'); }
  for (const pt of Z.portals) { const x = sx(pt.x), y = sy(pt.y - 26); if (x < -100 || x > cv.width + 100) continue; label(pt.label, x, y, 11, '#9ff4ff', 1); }
  for (const e of EN) {
    if (e.dead) continue; const img_h = e.boss ? (e.imgH || 18 * e.sc) : 16;
    const x = sx(e.x), y = sy(e.y - img_h - 4);
    if (x < -100 || x > cv.width + 100 || y < -60 || y > cv.height + 60) continue;
    if (e.boss) label(e.def.n, x, y - 10 * f, 13, e.tamma ? '#d090ff' : '#ffcf40', 1);
    else label(e.def.n, x, y - 10 * f, 11, lvColor(e.L));
    label(realmName(e.L), x, y + 1 * f, 9, e.boss ? '#ffb0b0' : '#a8d8a8');
    if (e.hp < e.maxhp) { const bw = (e.boss ? 60 : 34) * f, bh = 4 * f; c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(x - bw / 2 - f, y + 4 * f, bw + 2 * f, bh + 2 * f); c.fillStyle = '#d83030'; c.fillRect(x - bw / 2, y + 5 * f, bw * Math.max(0, e.hp / e.maxhp), bh); }
  }
  if (!P.dead) { label(S.name, sx(P.x), sy(P.y - 26) - 2 * f, 11, '#ffffff', 1); }
  // số sát thương
  for (const t of TXT) {
    const q = t.t / t.dur, x = sx(t.x + t.vx * t.t), y = sy(t.y) - (q * 26 + (q < 0.15 ? 0 : 0)) * f * 1.4;
    c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
    const pop = q < 0.12 ? 1 + (0.12 - q) * 4 : 1;
    if (!(t.font && drawCritText(c, t.txt, x, y + 6 * f, t.font, 26 * f * pop))) label(t.txt, x, y, 13 * t.sc * pop, t.col, 1);
  }
  c.globalAlpha = 1;
  if (P.recall > 0) label('Đang về thôn... ' + P.recall.toFixed(1) + 's', cv.width / 2, cv.height * 0.62, 14, '#9ff4ff', 1);
  if (TRIB) {
    const T = TRIB; const txt = T.phase === 'bolt' ? `${TRIB_NAME[T.r]} · ${T.fired}/${T.total} đạo lôi · trúng ${T.hits}` : `Tâm Ma Kiếp · còn ${Math.max(0, 75 - T.tmT).toFixed(0)}s`;
    label(txt, cv.width / 2, 92 * f, 16, '#cfe4ff', 1);
  }
}
function drawWeather() {
  const W = cv.width, H = cv.height, f = DPR, type = Z.D.weather;
  if (!WP.length) { for (let i = 0; i < 60; i++) WP.push({ x: Math.random() * W, y: Math.random() * H, p: Math.random() * 6.28, s: rand(0.5, 1.5) }); }
  const dt = 1 / 60;
  for (const w of WP) {
    w.p += dt;
    if (type === 'snow') { w.y += (20 + w.s * 25) * f * dt; w.x += Math.sin(w.p) * 0.4 * f; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(w.x, w.y, 2 * f * w.s, 2 * f * w.s); }
    else if (type === 'ember') { w.y -= (15 + w.s * 20) * f * dt; w.x += Math.sin(w.p * 2) * 0.5 * f; ctx.fillStyle = `rgba(255,${120 + Math.floor(w.s * 60)},40,${0.5 + Math.sin(w.p * 5) * 0.3})`; ctx.fillRect(w.x, w.y, 2 * f, 2 * f); }
    else if (type === 'firefly') { w.x += Math.cos(w.p * 0.7) * 0.3 * f; w.y += Math.sin(w.p * 0.9) * 0.3 * f; const a = 0.3 + Math.sin(w.p * 3) * 0.3; ctx.fillStyle = `rgba(230,255,120,${Math.max(0, a)})`; ctx.fillRect(w.x, w.y, 2 * f, 2 * f); }
    else if (type === 'leaf') { w.y += (12 + w.s * 10) * f * dt; w.x += (Math.sin(w.p) * 0.6 + 0.3) * f; ctx.fillStyle = w.s > 1 ? 'rgba(120,180,80,0.6)' : 'rgba(255,180,200,0.6)'; ctx.fillRect(w.x, w.y, 3 * f, 2 * f); }
    else if (type === 'mist') { w.x += 0.15 * f * w.s; ctx.fillStyle = 'rgba(180,160,200,0.035)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 90 * f * w.s, 30 * f * w.s, 0, 0, 6.28); ctx.fill(); }
    else if (type === 'stars') { const a = 0.4 + Math.sin(w.p * 2) * 0.4; ctx.fillStyle = `rgba(220,220,255,${Math.max(0, a)})`; ctx.fillRect(w.x, w.y, 2 * f, 2 * f); w.y += 3 * f * dt; }
    if (w.y > H + 20) { w.y = -10; w.x = Math.random() * W; } if (w.y < -20) { w.y = H + 10; w.x = Math.random() * W; }
    if (w.x > W + 120) w.x = -100; if (w.x < -120) w.x = W + 100;
  }
}
// cảnh nền màn hình tiêu đề
const TITLE_IMG = new Image(); TITLE_IMG.src = 'assets/ui/title.png';
function drawTitleBG() {
  const W = cv.width, H = cv.height, t = GT;
  if (TITLE_IMG.complete && TITLE_IMG.naturalWidth) { // ảnh nền rừng trúc đêm trăng, trôi chậm + đom đóm
    const iw = TITLE_IMG.naturalWidth, ih = TITLE_IMG.naturalHeight, sc = Math.max(W / iw, H / ih) * 1.06;
    const ox = (W - iw * sc) / 2 + Math.sin(t * 0.07) * W * 0.02, oy = (H - ih * sc) / 2;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(TITLE_IMG, ox, oy, iw * sc, ih * sc);
    for (let i = 0; i < 40; i++) {
      const x = (i * 9973 % W + Math.sin(t * 0.6 + i) * 30), y = H * 0.45 + (i * 7919 % (H * 0.5)) + Math.cos(t * 0.5 + i * 1.7) * 18, a = 0.35 + Math.sin(t * 2.2 + i) * 0.35;
      ctx.fillStyle = `rgba(255,230,140,${Math.max(0, a)})`; ctx.fillRect(Math.round(x), Math.round(y), 2 * DPR, 2 * DPR);
    }
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1830'); g.addColorStop(0.55, '#24405a'); g.addColorStop(1, '#e8b880');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,240,200,0.9)'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.28, H * 0.07, 0, 6.28); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.15)'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.28, H * 0.12, 0, 6.28); ctx.fill();
  for (let i = 0; i < 60; i++) { const x = (i * 9973 % W), y = (i * 7919 % (H * 0.5)); ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.sin(t * 2 + i) * 0.3})`; ctx.fillRect(x, y, 2, 2); }
  const layers = [['#2a3a5a', 0.55, 0.18, 3], ['#1e2c46', 0.65, 0.22, 5], ['#131d30', 0.78, 0.2, 7], ['#0a111e', 0.9, 0.14, 11]];
  layers.forEach(([col, base, amp, seed], li) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
    const off = t * (4 + li * 6);
    for (let x = 0; x <= W; x += 8) { const xx = x + off; const y = H * base - (Math.abs(Math.sin(xx * 0.003 + seed)) * amp * H + Math.sin(xx * 0.011 + seed * 2) * amp * H * 0.25); ctx.lineTo(x, y); }
    ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let c = 0; c < 3; c++) { const cx = ((c * 600 + t * (10 + li * 8)) % (W + 600)) - 300; ctx.beginPath(); ctx.ellipse(cx, H * (base - 0.02), 220, 22, 0, 0, 6.28); ctx.fill(); }
  });
  // tiên nhân ngự kiếm bay qua
  const fx = ((t * 60) % (W + 400)) - 200, fy = H * 0.35 + Math.sin(t) * 20;
  ctx.fillStyle = 'rgba(255,250,220,0.9)'; ctx.fillRect(fx, fy, 30, 2); ctx.fillStyle = 'rgba(160,220,255,0.35)'; ctx.fillRect(fx - 80, fy, 80, 2);
  ctx.fillStyle = '#0a111e'; ctx.fillRect(fx + 10, fy - 12, 5, 12); ctx.fillRect(fx + 11, fy - 16, 4, 4);
}

// ================= LƯU =================
const SAVE_KEY = 'tienlo_vandao_save_v1';
function save() { if (!S || mode !== 'play') return; S.savedAt = Date.now(); S.x = P.x; S.y = P.y; S.zone = Z ? Z.id : 0; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1 && s.name) return s; } catch (e) { } return null; }

let last = performance.now(), saveT = 0, hudT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt);
  render();
  if (mode === 'play') {
    hudT -= dt; updateHUDFast();
    if (hudT <= 0) { hudT = 0.2; updateHUD(); }
    saveT += dt; if (saveT > 15) { saveT = 0; save(); }
  }
  requestAnimationFrame(frame);
}
