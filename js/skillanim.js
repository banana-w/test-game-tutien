// ===== HOẠT ẢNH CHIÊU THỨC TỪ ATLAS (assets/fx/skill.webp, tools/build_skillfx.py) =====
const SKIMGS = ['assets/fx/skill.webp', 'assets/fx/realm.webp'].map(u => { const i = new Image(); i.src = u; return i; }), SKIMG = SKIMGS[0];
// vẽ khung i của khóa k, tâm ô tại (x,y); sc: tỉ lệ, sy: tỉ lệ dọc riêng, rot: góc xoay, bottom: neo đáy ô
function drawSk(c, k, i, x, y, sc, o) {
  const S = SKFX[k], IM = S && SKIMGS[S.a || 0]; if (!S || !IM.naturalWidth) return;
  o = o || {};
  const f = S.f[Math.max(0, Math.min(S.f.length - 1, i))]; if (!f || !f[2]) return;
  const sx = sc * (o.flip ? -1 : 1), sy = sc * (o.sy || 1);
  c.save(); c.translate(x, y - (o.bottom ? S.h * sy / 2 : 0)); if (o.rot) c.rotate(o.rot); c.scale(sx, sy);
  if (o.add) c.globalCompositeOperation = 'lighter';
  if (o.alpha != null) c.globalAlpha *= o.alpha;
  c.imageSmoothingEnabled = true;
  for (let n = o.pass || 1; n > 0; n--) c.drawImage(IM, f[0], f[1], f[2], f[3], f[4], f[5], f[2], f[3]);
  if (o.glow) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= o.glow; c.drawImage(IM, f[0], f[1], f[2], f[3], f[4], f[5], f[2], f[3]); }
  c.restore();
}
// phát một hoạt ảnh: o = { pass (vẽ chồng n lần cho đậm), glow (thêm lớp cộng sáng), dur, sc, sy, ground, add, delay, loop (fps), hold, follow, rot, flip, bottom, from, to, fade, alpha }
function anim(k, x, y, o) {
  const S = SKFX[k]; if (!S) return null;
  o = o || {};
  const from = o.from || 0, to = o.to != null ? o.to : S.f.length - 1, n = to - from + 1;
  const fx = {
    t: -(o.delay || 0), dur: (o.dur || 0.5) + (o.delay || 0), ground: !!o.ground, draw(c, f) {
      if (f.t < 0) return;
      const live = f.dur - (o.delay || 0), q = f.t / live;
      let i;
      if (o.loop) i = from + Math.floor(f.t * o.loop) % n;
      else if (o.hold) i = from + Math.min(n - 1, Math.floor(f.t / o.hold * n));
      else i = from + Math.min(n - 1, Math.floor(q * n));
      const fade = o.fade == null ? 0.2 : o.fade, a = q > 1 - fade ? (1 - q) / fade : 1;
      const px = o.follow ? o.follow.x + (o.ox || 0) : x, py = o.follow ? o.follow.y + (o.oy || 0) : y;
      c.save(); c.globalAlpha = Math.max(0, a) * (o.alpha != null ? o.alpha : 1);
      drawSk(c, k, i, px, py, o.sc || 1, { sy: o.sy, rot: o.rot, flip: o.flip, bottom: o.bottom, add: o.add, pass: o.pass, glow: o.glow });
      c.restore();
    }
  };
  FX.push(fx); return fx;
}
// tia sét ảnh: kéo giãn một biến thể tia giữa hai điểm
function skBolt(x0, y0, x1, y1, dur) {
  const S = SKFX.dien, len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
  const i = Math.floor(Math.random() * Math.min(6, S.f.length)), f = S.f[i], sc = len / f[2];
  FX.push({ t: 0, dur: dur || 0.3, draw(c, fx) {
    const q = fx.t / fx.dur; c.save(); c.globalAlpha = q < 0.5 ? 1 : (1 - q) * 2;
    drawSk(c, 'dien', i, (x0 + x1) / 2, (y0 + y1) / 2, sc, { sy: Math.min(1.2, 0.5 + sc * 0.4) / sc, rot: ang, add: 1 });
    c.restore();
  } });
}
// hiệu ứng trúng đòn theo chiêu (o.fx trong hurtEnemy)
const HITFX = {
  kimkhi: e => anim('kimkhi', e.x, ecy(e), { dur: 0.3, sc: 1.3, add: 1 }),
  bangvo: e => anim('bangvo', e.x, ecy(e) + 4, { dur: 0.45, sc: 0.32, add: 1 }),
  mamtrung: e => anim('mamtrung', e.x, ecy(e), { dur: 0.45, sc: 0.9, to: 6 }),
  hoathe: e => anim('hoathe', e.x, e.y, { dur: 0.5, sc: 1.1, bottom: 1 }),
  khoi: e => anim('khoi', e.x, e.y - 4, { dur: 0.4, sc: 1.1 }),
};
// cột lửa phượng vũ: biến thể cột nhảy liên tục, mọc lên rồi tắt
function skPillar(x, y) {
  for (let i = 0; i < 10; i++) PART.push({ x: x + rand(-8, 8), y: y - rand(0, 30), vx: rand(-10, 10), vy: rand(-90, -40), life: rand(0.4, 0.8), max: 0.8, col: pick(['#ffd040', '#ff8a20', '#ff5a10']), s: 2, gr: 0 });
  FX.push({ t: 0, dur: 0.65, draw(c, f) {
    const q = f.t / f.dur, grow = Math.min(1, q * 5), i = Math.floor(f.t * 24) % 5;
    c.save(); c.globalAlpha = q > 0.6 ? (1 - q) / 0.4 : 1;
    c.fillStyle = 'rgba(255,120,20,0.35)'; c.beginPath(); c.ellipse(x, y, 15, 6, 0, 0, 6.28); c.fill();
    drawSk(c, 'hoacot', i, x, y + 4, 0.55, { sy: grow * 1.15, bottom: 1, add: 1 });
    drawSk(c, 'hoacot', (i + 2) % 5, x + 3, y + 4, 0.4, { sy: grow * 0.9, bottom: 1, add: 1, flip: 1 });
    c.restore();
  } });
}

// ===== HÀO QUANG / CÁNH THEO CẢNH GIỚI (assets/fx/realm.webp) =====
// Kim Đan: viên kim đan xoay · Nguyên Anh: thêm vương miện hàn tinh · Hóa Thần: lôi dực + vòng tử tiêu
// Chân Tiên: thiên dực (Đao/hệ Hỏa: cửu vĩ) + vầng sáng + kim đan
const WSC = 0.6; // tỉ lệ cánh (ô 112x100) so với nhân vật 16x22
function realmWings(r) { return r >= 5 ? (wt() === 'dao' ? 'cuuvi' : 'thien') : r >= 4 ? 'loi' : null; }
// hàng cánh theo hướng: xuống 0, trái 2, phải 4, lên 6 (mỗi hướng 2 hàng × 12 khung vỗ)
function wingFrame(dir, face) { const row = dir === 'down' ? 0 : dir === 'up' ? 6 : face > 0 ? 4 : 2; return row * 12 + Math.floor(GT * 14) % 24; }
function wingY(w) { return w === 'cuuvi' ? -19 : -26; }
function drawRealmBack(x, y, dir, face, r) {
  const c = ctx, w = realmWings(r);
  if (r >= 4) drawSk(c, 'ttdat', Math.floor(GT * 10) % 11, x, y + 1, 0.55, { add: 1, alpha: 0.7, sy: 0.6 });
  if (r === 3 || r === 4) drawSk(c, 'htvong', Math.floor(GT * 10) % 20, x, y - 19, 0.55, { pass: 2, glow: 0.6 });
  if (r >= 4 && r < 5) drawSk(c, 'ttrim', Math.floor(GT * 12) % 16, x, y - 16, 0.75, { pass: 2, glow: 0.6 });
  if (w && dir !== 'up') drawSk(c, w + '_b', wingFrame(dir, face), x, y + wingY(w), WSC, { pass: w === 'loi' ? 2 : 1, add: w === 'loi' });
  if (r >= 5 && w !== 'cuuvi') drawSk(c, w + '_h', Math.floor(GT * 12) % 24, x, y - 26, WSC, { add: 1 });
  if (r === 2 || r === 3 || r >= 5) { const a = GT * 2.2; if (Math.sin(a) < 0) drawSk(c, 'kimdan', Math.floor(GT * 16) % 32, x + Math.cos(a) * 13, y - 13 + Math.sin(a) * 4, 0.4, { pass: 2, glow: 0.5 }); }
}
function drawRealmFront(x, y, dir, face, r) {
  const c = ctx, w = realmWings(r);
  if (w && dir !== 'down') drawSk(c, w + '_f', wingFrame(dir, face), x, y + wingY(w), WSC, { pass: w === 'loi' ? 2 : 1, add: w === 'loi' });
  if (r >= 4 && r < 5) drawSk(c, 'ttrim', 16 + Math.floor(GT * 12) % 16, x, y - 6, 0.75, { pass: 2, glow: 0.6 });
  if (r === 2 || r === 3 || r >= 5) { const a = GT * 2.2; if (Math.sin(a) >= 0) drawSk(c, 'kimdan', Math.floor(GT * 16) % 32, x + Math.cos(a) * 13, y - 13 + Math.sin(a) * 4, 0.4, { pass: 2, glow: 0.5 }); }
}
// đột phá đại cảnh giới: vòng kết đan nở ra, viên đan bay lên; Hóa Thần trở lên thêm vòng sét tử tiêu
function fxBreakRealm(r) {
  for (let i = 0; i < 3; i++) anim('danvong', 0, 0, { dur: 0.9, sc: 1.2 + i * 0.9, follow: P, oy: -10, add: 1, delay: i * 0.22, pass: 2 });
  anim('kimdan', 0, 0, { dur: 1.6, sc: 0.7, follow: P, oy: -34, add: 1, loop: 20, fade: 0.3 });
  if (r >= 4) anim('ttpeak', 0, 0, { dur: 0.9, sc: 1.4, follow: P, oy: -14, add: 1, delay: 0.3 });
}
