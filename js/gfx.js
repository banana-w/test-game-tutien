'use strict';
// ================= SPRITE PIXEL (vẽ bằng code, không cần file ảnh) =================
// Mỗi sprite được vẽ bằng khối màu, rồi finish() tự thêm viền tối 1px và ánh sáng từ trên-trái.
const SPR = {};
function spr(key, w, h, fn, fin) {
  let c = SPR[key]; if (c) return c;
  c = document.createElement('canvas'); c.width = w; c.height = h; c.k = key;
  const g = c.getContext('2d');
  fn(g, (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); });
  if (fin) finish(g, w, h, fin === true ? {} : fin);
  SPR[key] = c; return c;
}
function whiteOf(key, src) {
  return spr(key + '#w', src.width, src.height, g => {
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, src.width, src.height);
  });
}
function tintOf(key, src, col) {
  return spr(key + '#t' + col, src.width, src.height, g => {
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, src.width, src.height);
  });
}

// ---------- Bộ công cụ vẽ ----------
function rgbOf(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
// viền ngoài (tự lấy màu tối của điểm ảnh kề bên) + mép sáng trên-trái, mép tối dưới-phải
function finish(g, w, h, o) {
  const id = g.getImageData(0, 0, w, h), d = id.data, s = new Uint8ClampedArray(d);
  const A = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 40;
  const oc = o.ol ? rgbOf(o.ol) : null, rim = o.rim === undefined ? 0.16 : o.rim;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (A(x, y)) {
      if (!rim) continue;
      let f = 0;
      if (!A(x - 1, y) || !A(x, y - 1)) f = rim; else if (!A(x + 1, y) || !A(x, y + 1)) f = -rim;
      if (f > 0) for (let k = 0; k < 3; k++) d[i + k] = s[i + k] + (255 - s[i + k]) * f;
      else if (f < 0) for (let k = 0; k < 3; k++) d[i + k] = s[i + k] * (1 + f);
      continue;
    }
    if (o.ol === false) continue;
    let n = -1;
    if (A(x, y + 1)) n = ((y + 1) * w + x) * 4; else if (A(x, y - 1)) n = ((y - 1) * w + x) * 4;
    else if (A(x + 1, y)) n = (y * w + x + 1) * 4; else if (A(x - 1, y)) n = (y * w + x - 1) * 4;
    if (n < 0) continue;
    if (oc) { d[i] = oc[0]; d[i + 1] = oc[1]; d[i + 2] = oc[2]; }
    else { d[i] = s[n] * 0.3 + 6; d[i + 1] = s[n + 1] * 0.26 + 4; d[i + 2] = s[n + 2] * 0.34 + 14; }
    d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
}
// dải màu tối → sáng
function ramp(c, n) {
  return n === 5 ? [shade(c, -0.5), shade(c, -0.27), c, shade(c, 0.28), shade(c, 0.56)]
    : [shade(c, -0.42), shade(c, -0.18), c, shade(c, 0.3)];
}
// khối tròn đổ bóng 3D theo dải màu R; clipY: chỉ vẽ tới hàng này
function ball(p, cx, cy, rx, ry, R, clipY) {
  const k = R.length;
  for (let y = -ry; y <= ry; y++) {
    if (clipY !== undefined && cy + y > clipY) break;
    for (let x = -rx; x <= rx; x++) {
      const nx = x / (rx + 0.5), ny = y / (ry + 0.5), d = nx * nx + ny * ny;
      if (d > 1) continue;
      const l = -nx * 0.42 - ny * 0.56 + Math.sqrt(1 - d) * 0.6;
      p(cx + x, cy + y, 1, 1, R[clamp(Math.floor((l + 0.3) / 1.25 * k), 0, k - 1)]);
    }
  }
}
function ell(p, cx, cy, rx, ry, col) {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    p(cx - w, cy + y, w * 2 + 1, 1, col);
  }
}
function poly(p, pts, col) {
  let y0 = 1e9, y1 = -1e9; for (const q of pts) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yc = y + 0.5;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.round(xs[k]), b = Math.round(xs[k + 1]); if (b > a) p(a, y, b - a, 1, col); }
  }
}
function line(p, x0, y0, x1, y1, col, w) {
  w = w || 1; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) p(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w, col);
}
function star4(p, x, y, col, big) { p(x, y, 1, 1, '#ffffff'); p(x - 1, y, 1, 1, col); p(x + 1, y, 1, 1, col); p(x, y - 1, 1, 1, col); p(x, y + 1, 1, 1, col); if (big) { p(x - 2, y, 1, 1, col); p(x + 2, y, 1, 1, col); p(x, y - 2, 1, 1, col); p(x, y + 2, 1, 1, col); } }
// ngọn lửa nhiều lớp, đáy tại (cx, by), cao h, nửa rộng w, nghiêng s
function flame(p, cx, by, h, w, s, F) {
  poly(p, [[cx - w, by], [cx - w * 0.6, by - h * 0.5], [cx + s * 2, by - h], [cx + w * 0.7, by - h * 0.45], [cx + w, by]], F[0]);
  poly(p, [[cx - w * 0.6, by], [cx + s, by - h * 0.72], [cx + w * 0.6, by]], F[1]);
  poly(p, [[cx - w * 0.3, by], [cx, by - h * 0.4], [cx + w * 0.3, by]], F[2]);
}

// ---------- Nhân vật (người chơi / NPC / tâm ma) 16x22 ----------
// dir: down | side (quay phải) | up ; fr 0..3 (1 và 3 là bước chân)
function humanSprite(dir, fr, robe, trim, hair, opt) {
  opt = opt || {};
  const key = `hu_${dir}_${fr}_${robe}_${trim}_${hair}_${opt.beard ? 1 : 0}_${opt.hat || ''}_${opt.fem ? 1 : 0}_${opt.apron ? 1 : 0}`;
  return spr(key, 16, 22, (g, p) => {
    const skin = opt.skin || '#f4cfa6', skinD = shade(skin, -0.16), blush = '#f2a39a';
    const RD = shade(robe, -0.3), RDD = shade(robe, -0.48), RL = shade(robe, 0.2), RLL = shade(robe, 0.4);
    const HR = hair, HL = shade(hair, hair === '#e8e8e8' ? -0.12 : 0.3), HD = shade(hair, -0.3);
    const TD = shade(trim, -0.3), inner = '#f7f2e4', shoe = '#2e2220', shoeB = '#1c1412', eye = '#1d1424', jade = '#5fd3a8';
    const b = (fr === 1 || fr === 3) ? 1 : 0;
    const sw = fr === 1 ? 1 : fr === 3 ? -1 : 0;
    const bare = !!opt.apron;
    const bun = (x) => {
      if (opt.hat === 'crown') { p(x - 1, 1 + b, 6, 2, '#e8c040'); p(x - 1, 0 + b, 1, 1, '#e8c040'); p(x + 4, 0 + b, 1, 1, '#e8c040'); p(x + 1, 0 + b, 2, 1, '#ffe890'); p(x + 1, 1 + b, 2, 1, '#e0304a'); return; }
      p(x, 1 + b, 4, 2, HR); p(x + 1, 1 + b, 2, 1, HL);
      if (opt.fem) { p(x + 4, 1 + b, 2, 2, '#ff7ab0'); p(x + 4, 1 + b, 1, 1, '#ffd0e4'); }
      else { p(x - 1, 2 + b, 1, 1, trim); p(x + 4, 1 + b, 1, 1, trim); }
    };

    if (dir === 'side') {
      // chân bước
      if (fr === 0 || fr === 2) { p(6, 19, 2, 2, shoe); p(8, 19, 2, 2, shoeB); }
      else { p(4, 19, 3, 2, fr === 1 ? shoeB : shoe); p(9, 19, 3, 2, fr === 1 ? shoe : shoeB); }
      // tay áo phía sau
      p(4 - sw, 11 + b, 2, 5, RDD);
      // vạt áo
      p(5, 15 + b, 6, 2, robe); p(4, 17, 8, 2, robe); p(4, 17, 2, 2, RL); p(10, 15 + b, 1, 4, RD); p(4, 18, 8, 1, RD); p(4, 18, 8, 0, trim);
      // thân
      if (bare) { p(5, 10 + b, 6, 5, skin); p(9, 10 + b, 2, 5, skinD); p(8, 11 + b, 3, 7, '#6a4a30'); }
      else { p(5, 10 + b, 6, 5, robe); p(5, 10 + b, 2, 5, RL); p(9, 10 + b, 1, 1, inner); p(10, 10 + b, 1, 2, inner); p(8, 10 + b, 1, 1, trim); p(9, 11 + b, 1, 1, trim); }
      p(5, 14 + b, 6, 1, trim); p(4, 15 + b, 1, 2, TD);
      // tóc sau + đuôi ngựa
      p(3, 5 + b, 2, 6 + (opt.fem ? 3 : 0), HR); p(3, 5 + b, 1, 2, HL); p(3, 5 + b, 2, 1, trim);
      // đầu
      p(5, 2 + b, 6, 1, HR); p(4, 3 + b, 8, 2, HR); p(4, 5 + b, 4, 4, HR); p(5, 9 + b, 2, 1, HR);
      p(8, 5 + b, 4, 4, skin); p(8, 9 + b, 3, 1, skin); p(12, 7 + b, 1, 1, skin);
      p(8, 5 + b, 3, 1, HR); p(6, 3 + b, 3, 1, HL); p(7, 7 + b, 1, 1, skinD);
      p(10, 7 + b, 1, 2, eye); p(9, 8 + b, 1, 1, blush); p(11, 9 + b, 1, 1, skinD);
      if (opt.beard) { p(9, 9 + b, 4, 1, HR); p(9, 10 + b, 3, 2, HR); p(10, 12 + b, 1, 1, HR); }
      bun(5);
      // tay áo trước (đung đưa)
      if (bare) { p(7 + sw, 11 + b, 2, 5, skin); p(8 + sw, 11 + b, 1, 5, skinD); }
      else { p(7 + sw, 11 + b, 3, 5, robe); p(7 + sw, 11 + b, 1, 5, RL); p(7 + sw, 15 + b, 3, 1, RD); p(8 + sw, 16 + b, 2, 1, skin); }
      return;
    }

    const up = dir === 'up';
    // chân
    if (fr === 0 || fr === 2) { p(5, 19, 2, 2, shoe); p(9, 19, 2, 2, shoe); }
    else if (fr === 1) { p(5, 19, 2, 2, shoe); p(9, 19, 2, 1, shoeB); }
    else { p(9, 19, 2, 2, shoe); p(5, 19, 2, 1, shoeB); }
    // vạt áo dưới
    for (let y = 15 + b; y <= 18; y++) {
      const hw = y >= 17 ? 5 : 4, x0 = 8 - hw;
      p(x0, y, hw * 2, 1, robe); p(x0, y, 2, 1, RL); p(x0 + hw * 2 - 2, y, 2, 1, RD);
    }
    p(3, 18, 10, 1, RD); p(4, 18, 8, 1, shade(trim, -0.15));
    if (!up && !bare) p(7, 15 + b, 1, 4 - b, RD);
    // thân trên
    if (bare) {
      p(4, 10 + b, 8, 5, skin); p(10, 10 + b, 2, 5, skinD); p(7, 11 + b, 2, 1, skinD);
      if (!up) { p(5, 11 + b, 6, 8 - b, '#6a4a30'); p(5, 11 + b, 1, 8 - b, '#84603e'); p(5, 10 + b, 1, 1, '#6a4a30'); p(10, 10 + b, 1, 1, '#6a4a30'); }
    } else {
      p(4, 10 + b, 8, 5, robe); p(4, 10 + b, 2, 5, RL); p(10, 10 + b, 2, 5, RD);
      if (!up) {
        p(6, 10 + b, 4, 1, inner); p(7, 11 + b, 2, 1, inner);
        p(5, 10 + b, 1, 1, trim); p(10, 10 + b, 1, 1, trim); p(6, 11 + b, 1, 1, trim); p(9, 11 + b, 1, 1, trim); p(7, 12 + b, 2, 1, TD);
      } else p(7, 11 + b, 2, 3, RD);
    }
    p(4, 14 + b, 8, 1, trim); if (!up) p(7, 14 + b, 2, 1, jade); else p(8, 15 + b, 1, 2, TD);
    if (!up && !bare) p(9, 15 + b, 1, 2, TD);
    // tay áo rộng
    const lo = Math.max(0, sw), ro = Math.max(0, -sw);
    if (bare) {
      p(2, 11 + b + lo, 2, 5, skin); p(12, 11 + b + ro, 2, 5, skinD);
    } else {
      p(1, 11 + b + lo, 3, 5, RL); p(1, 15 + b + lo, 3, 1, robe); p(3, 11 + b + lo, 1, 4, robe);
      p(12, 11 + b + ro, 3, 5, RD); p(12, 15 + b + ro, 3, 1, RDD); p(12, 11 + b + ro, 1, 4, robe);
      if (!up) { p(2, 16 + b + lo, 2, 1, skin); p(12, 16 + b + ro, 2, 1, skinD); }
    }
    // đầu
    if (up) {
      p(5, 2 + b, 6, 1, HR); p(4, 3 + b, 8, 6, HR); p(5, 9 + b, 6, 1, HR); p(6, 3 + b, 3, 1, HL); p(5, 4 + b, 1, 2, HL); p(11, 4 + b, 1, 5, HD);
      p(7, 10 + b, 2, 4 + (opt.fem ? 3 : 0), HR); p(7, 11 + b, 1, 2 + (opt.fem ? 3 : 0), HL); p(7, 10 + b, 2, 1, trim);
      if (opt.fem) { p(4, 9 + b, 2, 4, HR); p(10, 9 + b, 2, 4, HD); }
    } else {
      p(5, 2 + b, 6, 1, HR); p(4, 3 + b, 8, 3, HR);
      p(4, 6 + b, 8, 3, skin); p(5, 9 + b, 6, 1, skin);
      p(6, 3 + b, 3, 1, HL); p(5, 4 + b, 1, 1, HL);
      p(4, 6 + b, 1, 3, HR); p(11, 6 + b, 1, 3, HR); p(5, 6 + b, 1, 1, HR); p(10, 6 + b, 1, 1, HR); p(7, 6 + b, 1, 1, HR);
      p(10, 7 + b, 1, 2, skinD); p(10, 9 + b, 1, 1, skinD);
      p(6, 7 + b, 1, 2, eye); p(9, 7 + b, 1, 2, eye); p(6, 7 + b, 1, 1, '#4a3a5a'); p(9, 7 + b, 1, 1, '#4a3a5a');
      p(5, 8 + b, 1, 1, blush); p(10, 8 + b, 1, 1, blush); p(7, 9 + b, 2, 1, skinD);
      if (opt.beard) { p(5, 9 + b, 6, 1, HR); p(6, 10 + b, 4, 2, HR); p(7, 12 + b, 2, 1, HR); p(6, 10 + b, 1, 1, HL); p(5, 6 + b, 2, 1, HR); p(9, 6 + b, 2, 1, HR); }
      if (opt.fem) { p(3, 6 + b, 2, 7, HR); p(11, 6 + b, 2, 7, HD); p(3, 6 + b, 1, 3, HL); }
    }
    bun(6);
  }, true);
}

// ---------- Yêu thú ----------
function mobSprite(sh, col, fr, x, glow) {
  const key = `m_${sh}_${col}_${fr}_${x || ''}_${glow || ''}`;
  const R = ramp(col, 5);
  switch (sh) {
    case 'blob': return spr(key, 18, 16, (g, p) => {
      const w = fr ? 8 : 7, h = fr ? 5 : 6, cy = 14 - h;
      ball(p, 9, cy, w, h, R);
      p(9 - w + 2, 14, 2 * w - 3, 1, R[0]);
      p(5, cy - h + 3, 2, 1, '#ffffff'); p(4, cy - h + 4, 1, 2, '#ffffff'); p(6, cy - h + 4, 1, 1, R[4]);
      p(13, cy + 2, 1, 1, R[4]); p(5, cy + 3, 1, 1, R[3]); p(11, cy + 4, 1, 1, R[3]);
      const ey = cy - 1;
      p(6, ey, 2, 2, '#1a1a24'); p(11, ey, 2, 2, '#1a1a24'); p(6, ey, 1, 1, '#ffffff'); p(11, ey, 1, 1, '#ffffff');
      p(8, ey + 3, 3, 1, R[0]); p(9, ey + 3, 1, 1, '#1a1a24');
    }, true);
    case 'mush': return spr(key, 16, 18, (g, p) => {
      const leg = fr ? 1 : 0, st = ['#a8946e', '#d8c6a0', '#f2e6cc', '#fffaf0'];
      p(4 + leg, 15, 3, 2, '#8a7656'); p(9 - leg, 15, 3, 2, '#8a7656');
      ball(p, 8, 12, 4, 4, st);
      p(6, 11, 1, 2, '#2a1a1a'); p(9, 11, 1, 2, '#2a1a1a'); p(6, 11, 1, 1, '#ffffff'); p(9, 11, 1, 1, '#ffffff');
      p(7, 14, 2, 1, '#9a4a3a'); p(5, 13, 1, 1, '#f0b0a0'); p(10, 13, 1, 1, '#f0b0a0');
      ball(p, 8, 9, 7, 7, R, 8);
      p(2, 9, 12, 1, shade(col, -0.55)); p(3, 9, 10, 1, shade(col, -0.35));
      const sp = '#fff6f0';
      p(4, 4, 2, 2, sp); p(9, 3, 3, 1, sp); p(10, 4, 2, 1, sp); p(12, 6, 2, 1, sp); p(6, 7, 2, 1, sp); p(3, 7, 1, 1, sp); p(8, 6, 1, 1, sp);
    }, true);
    case 'quad': return spr(key, 26, 18, (g, p) => {
      const lg = fr ? 1 : 0, boar = x === 'tusk', fox = x === 'fox', horn = x === 'horn';
      const paw = R[0], top = boar ? 13 : 12;
      // đuôi
      if (fox) { poly(p, [[8, 9], [2, 3], [0, 7], [2, 12]], R[3]); p(1, 4, 2, 3, '#fff6ec'); p(0, 5, 1, 2, '#fff6ec'); }
      else if (boar) { p(4, 8, 2, 1, R[1]); p(3, 7, 1, 1, R[1]); p(3, 9, 1, 1, R[1]); }
      else { poly(p, [[8, 8], [3, 4], [0, 6], [2, 10], [5, 11]], R[1]); p(1, 6, 3, 2, R[3]); }
      // chân phía xa
      const leg = (lx, c) => { p(lx, top, 2, 17 - top, c); p(lx, 16, 2, 1, paw); };
      leg(7 + lg, R[1]); leg(17 - lg, R[1]);
      // thân
      ball(p, 13, 10, 8, boar ? 5 : 4, R);
      if (fox) p(16, 11, 4, 2, '#fff4e8');
      if (boar) for (let i = 0; i < 6; i++) { p(8 + i * 2, 4 + (i % 2), 1, 2, R[0]); }
      else if (!fox) { p(9, 5, 1, 1, R[3]); p(12, 5, 1, 1, R[3]); poly(p, [[15, 5], [19, 5], [20, 12], [15, 13]], R[2]); p(16, 6, 2, 1, R[3]); }
      if (horn) { p(10, 8, 1, 1, '#d8c0ff'); p(14, 11, 1, 1, '#d8c0ff'); p(7, 10, 1, 1, '#a890ff'); }
      // chân phía gần
      leg(9 - lg, R[2]); leg(19 + lg, R[2]);
      // đầu
      if (boar) {
        ball(p, 20, 9, 5, 4, R);
        p(23, 8, 2, 4, '#d8a090'); p(24, 9, 1, 1, '#6a2a2a'); p(24, 11, 1, 1, '#6a2a2a');
        p(22, 12, 1, 1, '#fffbe8'); p(23, 11, 1, 1, '#fffbe8'); p(22, 13, 1, 1, '#e8e0c8');
        poly(p, [[17, 6], [18, 3], [20, 6]], R[1]);
        p(21, 7, 1, 1, '#ff5030');
      } else {
        ball(p, 20, 7, 4, 3, R);
        poly(p, [[21, 7], [25, 8], [25, 10], [21, 11]], fox ? '#fff4e8' : R[2]);
        p(24, 8, 1, 1, '#181818'); p(22, 10, 3, 1, R[0]);
        if (!fox) p(23, 10, 1, 1, '#ffffff');
        poly(p, [[16, 5], [17, 1], [19, 5]], R[1]); poly(p, [[19, 5], [21, 0], [22, 5]], R[2]);
        p(20, 3, 1, 2, fox ? '#2a1a14' : '#d8a0a0');
        if (fox) { p(17, 1, 1, 1, '#2a1a14'); p(21, 0, 1, 1, '#2a1a14'); }
        p(21, 6, 2, 1, '#1a1010'); p(21, 6, 1, 1, glow || (horn ? '#e070ff' : fox ? '#3a1a10' : '#ffe070'));
        if (horn) { line(p, 18, 3, 15, 0, '#ffe9a0'); line(p, 20, 3, 18, 0, '#e8d080'); }
      }
    }, true);
    case 'wisp': return spr(key, 16, 18, (g, p) => {
      const s = fr ? 1 : -1, L1 = shade(col, 0.35), L2 = shade(col, 0.72);
      ell(p, 8, 12, 5, 4, col);
      poly(p, [[3, 12], [4, 7], [8 + s * 2, 1], [11, 6], [13, 12]], col);
      poly(p, [[2, 11], [1, 7 + (fr ? 1 : 0)], [4, 9]], col); poly(p, [[14, 11], [15, 7 + (fr ? 0 : 1)], [12, 9]], col);
      poly(p, [[5, 13], [6, 8], [8 - s, 4], [10, 8], [11, 13]], L1);
      ell(p, 8, 13, 3, 2, L1); ell(p, 8, 13, 2, 1, L2); p(7, 12, 2, 1, '#ffffff');
      p(6, 11, 1, 2, '#3a1408'); p(10, 11, 1, 2, '#3a1408');
    }, { ol: shade(col, -0.6), rim: 0 });
    case 'ghost': return spr(key, 16, 20, (g, p) => {
      ball(p, 8, 8, 6, 6, R);
      for (let xx = 2; xx <= 14; xx++) p(xx, 9, 1, 7, xx < 5 ? R[3] : xx < 10 ? R[2] : xx < 13 ? R[1] : R[0]);
      for (let i = 0; i < 5; i++) { const xx = 2 + i * 3 - (i === 4 ? 1 : 0), long = (i + fr) % 2; p(xx, 16, 2, 1 + long, i < 2 ? R[2] : R[1]); }
      p(1, 10 + fr, 2, 3, R[3]); p(14, 11 - fr, 1, 3, R[1]);
      p(5, 6, 2, 3, '#1c2236'); p(9, 6, 2, 3, '#1c2236'); p(5, 6, 1, 1, '#ffffff'); p(9, 6, 1, 1, '#ffffff');
      p(7, 11, 2, 2, '#1c2236'); p(3, 3, 2, 1, R[4]); p(2, 4, 1, 2, R[4]);
    }, true);
    case 'golem': return spr(key, 22, 22, (g, p) => {
      const a = fr ? 1 : 0, gl = glow || '#ffcc33', glL = shade(gl, 0.5);
      p(6, 16, 4, 5, R[1]); p(12, 16, 4, 5, R[0]); p(6, 16, 4, 1, R[2]); p(5, 20, 5, 1, R[0]); p(12, 20, 5, 1, R[0]);
      poly(p, [[4, 7], [18, 7], [17, 16], [5, 16]], R[2]);
      p(5, 7, 12, 2, R[3]); p(5, 7, 5, 1, R[4]); p(14, 9, 3, 7, R[1]); p(6, 15, 11, 1, R[1]);
      p(6, 10, 3, 2, R[3]); p(12, 12, 2, 2, R[3]);
      p(8, 1, 6, 6, R[2]); p(8, 1, 6, 1, R[4]); p(8, 2, 1, 4, R[3]); p(13, 2, 1, 5, R[1]); p(8, 3, 6, 1, R[1]);
      p(9, 4, 1, 1, gl); p(12, 4, 1, 1, gl);
      ball(p, 3, 11 - a, 2, 4, R); ball(p, 18, 11 + a, 2, 4, R);
      p(1, 14 - a, 4, 2, R[1]); p(17, 14 + a, 4, 2, R[0]);
      line(p, 10, 9, 11, 12, gl); line(p, 11, 12, 9, 14, gl); p(14, 10, 1, 2, gl); p(2, 9 - a, 1, 2, gl); p(19, 10 + a, 1, 2, gl);
      p(10, 11, 2, 2, glL);
    }, true);
    case 'snake': return spr(key, 22, 14, (g, p) => {
      for (let i = 0; i < 8; i++) {
        const cx = 2 + Math.round(i * 2), cy = Math.round(9 + Math.sin(i * 1.1 + fr * 1.6) * 2), r = i < 2 ? 1 : 2;
        ball(p, cx, cy, r, r, R);
        if (i % 2 && r > 1) p(cx, cy - 1, 1, 1, R[0]);
        if (r > 1) p(cx - 1, cy + 1, 2, 1, shade(col, 0.45));
      }
      ball(p, 17, 6, 3, 3, R); p(19, 6, 1, 2, R[2]); p(20, 7, 1, 1, R[1]);
      p(17, 5, 2, 1, '#ffde40'); p(18, 5, 1, 1, '#1a1a10');
      p(16, 8, 3, 1, shade(col, 0.45));
      if (fr) { p(21, 8, 1, 1, '#e02020'); p(20, 8, 1, 1, '#e02020'); }
    }, true);
    case 'bird': return spr(key, 18, 15, (g, p) => {
      p(1, 8, 4, 2, R[1]); p(0, 9, 2, 3, R[0]);
      ball(p, 8, 9, 5, 3, R);
      ball(p, 13, 6, 3, 3, R); p(16, 6, 2, 1, '#ffb030'); p(16, 7, 1, 1, '#d88a20'); p(14, 5, 1, 1, '#111111'); p(13, 2, 1, 2, R[4]); p(12, 1, 1, 2, R[3]);
      if (fr) { poly(p, [[5, 8], [4, 1], [11, 7]], R[3]); p(6, 4, 2, 1, R[4]); }
      else { poly(p, [[5, 9], [4, 14], [11, 10]], R[3]); }
    }, true);
    case 'rabbit': return spr(key, 14, 14, (g, p) => {
      const h = fr ? 1 : 0, RR = ['#a8acc8', '#ccd0e8', col, '#ffffff'];
      ball(p, 6, 10 - h, 5, 3, RR);
      ball(p, 10, 6 - h, 3, 3, RR);
      p(8, 0 - h + 1, 2, 4, col); p(11, 0 - h + 1, 2, 4, '#ccd0e8'); p(9, 1 - h + 1, 1, 2, '#ffb0c0');
      p(11, 6 - h, 1, 1, '#e04060'); p(13, 7 - h, 1, 1, '#ffb0c0'); p(1, 9 - h, 2, 2, '#ffffff');
    }, true);
  }
}

// ---------- Boss (vẽ riêng, kích thước thật) ----------
const BOSS_ART = { b1: 1, b2: 1, b3: 1, b4: 1, b5: 1 };
function bossSprite(type, fr) {
  const a = fr ? 1 : 0, s = fr ? 1 : -1;
  switch (type) {
    case 'b1': return spr('boss_b1_' + fr, 66, 47, (g, p) => { // Thanh Lang Vương
      const R = ramp('#5a7a9a', 5), M = ramp('#b8cce0', 5);
      const leg = (x, y, w, h, c) => { p(x, y, w, h, c); p(x, y + h - 2, w + 1, 2, shade(c, -0.35)); p(x + w, y + h - 1, 1, 1, '#eef2f8'); p(x + w - 2, y + h - 1, 1, 1, '#eef2f8'); };
      poly(p, [[17, 20], [7, 9], [1, 11], [3, 20], [11, 27]], R[1]); poly(p, [[15, 20], [7, 12], [4, 14], [8, 21]], R[3]); p(3, 12, 3, 3, M[3]);
      leg(18 - a, 30, 5, 14, R[0]); leg(42 + a, 30, 5, 14, R[0]);
      ball(p, 30, 25, 16, 9, R);
      for (let i = 0; i < 5; i++) poly(p, [[18 + i * 5, 31], [20 + i * 5, 36], [22 + i * 5, 31]], R[1]);
      line(p, 24, 20, 30, 23, R[4]); line(p, 27, 19, 33, 22, R[4]);
      ball(p, 42, 19, 10, 11, M);
      poly(p, [[35, 11], [27, 8], [33, 17]], M[3]); poly(p, [[33, 19], [25, 21], [33, 25]], M[2]); poly(p, [[36, 27], [31, 34], [40, 29]], M[1]); poly(p, [[44, 28], [44, 36], [48, 28]], M[1]); poly(p, [[39, 8], [36, 2], [43, 8]], M[3]);
      leg(22 + a, 31, 6, 14, R[2]); leg(46 - a, 31, 6, 14, R[2]);
      ball(p, 52, 15, 8, 7, R);
      poly(p, [[55, 13], [63, 15], [63, 19], [56, 21]], R[3]); p(56, 19, 7, 2, R[2]);
      p(61, 15, 2, 2, '#141820'); line(p, 56, 21, 62, 20, '#1a2030'); p(58, 21, 1, 2, '#ffffff'); p(61, 20, 1, 2, '#ffffff');
      poly(p, [[46, 10], [47, 1], [51, 8]], R[1]); poly(p, [[50, 9], [53, 0], [55, 8]], R[2]); p(52, 4, 1, 3, '#d89aa0');
      p(52, 10, 6, 1, R[0]); p(53, 12, 3, 1, '#7ff8ff'); p(54, 11, 1, 1, '#ffffff'); p(56, 12, 1, 1, '#3ad8ff');
      p(49, 9, 2, 1, '#e8eef8'); p(48, 10, 1, 1, '#e8eef8');
    }, true);
    case 'b2': return spr('boss_b2_' + fr, 68, 54, (g, p) => { // Viêm Ngục Lân
      const R = ramp('#c0401a', 5), G = ramp('#f0c040', 5), F = ['#ff5a1a', '#ffa02a', '#ffe070'];
      const hoof = (x, y, h, c) => { p(x, y, 3, h, c); p(x - 1, y + h, 5, 2, '#2a1a14'); p(x - 1, y + h - 3, 5, 2, F[1]); };
      flame(p, 10, 30, 22, 7, s, F); flame(p, 15, 28, 14, 5, -s, F);
      hoof(20 - a, 34, 12, R[0]); hoof(42 + a, 34, 12, R[0]);
      ball(p, 31, 30, 15, 8, R);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) { const xx = 21 + i * 4 + (row % 2) * 2, yy = 25 + row * 3; p(xx - 1, yy + 1, 1, 1, R[1]); p(xx, yy + 2, 2, 1, R[1]); p(xx + 2, yy + 1, 1, 1, R[1]); }
      for (let i = 0; i < 6; i++) p(20 + i * 4, 36, 3, 2, G[2 + (i % 2)]);
      ball(p, 46, 23, 7, 10, R);
      hoof(24 + a, 35, 11, R[2]); hoof(47 - a, 33, 13, R[2]);
      flame(p, 37, 22, 10, 3, s, F); flame(p, 41, 18, 11, 3, -s, F); flame(p, 45, 14, 10, 3, s, F); flame(p, 32, 24, 8, 3, -s, F);
      ball(p, 54, 13, 7, 6, R);
      poly(p, [[56, 12], [66, 15], [65, 19], [56, 19]], R[3]); p(64, 15, 2, 1, '#3a1008'); line(p, 58, 19, 64, 18, '#4a1008'); p(60, 19, 1, 1, '#ffffff');
      line(p, 59, 18, 51, 24 + a, G[3]); line(p, 60, 17, 54, 25 + a, G[2]);
      line(p, 51, 8, 47, 1, G[2]); line(p, 49, 5, 45, 4, G[2]); line(p, 55, 7, 56, 0, G[3]); line(p, 56, 3, 59, 1, G[3]);
      p(55, 10, 5, 1, R[0]); p(57, 11, 2, 1, '#fff6a0'); p(58, 11, 1, 1, '#ffffff');
    }, true);
    case 'b3': return spr('boss_b3_' + fr, 48, 64, (g, p) => { // Băng Phách Yêu Cơ
      const R = ramp('#bfe6ff', 5), H = ramp('#8fc8ec', 5), SK = ['#c8b8d0', '#e8dcec', '#f6eef8', '#ffffff'];
      poly(p, [[14, 10], [34, 10], [38, 30], [40, 44 + a], [33, 40], [15, 40], [8, 44 - a], [10, 30]], H[2]);
      line(p, 12, 26, 10, 42 - a, H[1]); line(p, 36, 26, 38, 42 + a, H[1]); line(p, 14, 20, 12, 34, H[3]); line(p, 34, 18, 36, 34, H[1]);
      poly(p, [[17, 26], [31, 26], [42, 54], [6, 54]], R[2]);
      poly(p, [[17, 26], [21, 26], [14, 54], [6, 54]], R[3]); poly(p, [[28, 26], [31, 26], [42, 54], [35, 54]], R[1]);
      for (let i = 0; i < 6; i++) poly(p, [[6 + i * 6, 53], [9 + i * 6, 59 + ((i + fr) % 2) * 3], [12 + i * 6, 53]], i % 2 ? '#e8fbff' : '#8ad0f4');
      poly(p, [[17, 24], [11, 28], [4, 43], [12, 42], [18, 32]], R[3]); poly(p, [[31, 24], [37, 28], [44, 43], [36, 42], [30, 32]], R[1]);
      p(7, 42, 4, 2, SK[2]); p(37, 42, 4, 2, SK[1]);
      poly(p, [[18, 21], [30, 21], [29, 32], [19, 32]], R[2]); p(18, 21, 4, 11, R[3]);
      p(22, 21, 4, 3, '#ffffff'); line(p, 21, 21, 24, 25, '#6ab0e0'); line(p, 27, 21, 24, 25, '#6ab0e0');
      p(17, 31, 14, 2, '#5aa8e0'); p(23, 33, 2, 9, '#5aa8e0'); p(23, 33, 1, 9, '#8ad0ff');
      p(22, 19, 4, 3, SK[1]);
      ball(p, 24, 14, 6, 7, SK);
      ball(p, 24, 12, 7, 6, H, 10); p(17, 10, 2, 9, H[2]); p(29, 10, 2, 9, H[1]); p(19, 11, 2, 1, H[2]); p(27, 11, 2, 1, H[1]);
      p(20, 14, 2, 2, '#2a5a90'); p(26, 14, 2, 2, '#2a5a90'); p(20, 14, 1, 1, '#bfe8ff'); p(26, 14, 1, 1, '#bfe8ff');
      p(23, 18, 2, 1, '#c87aa0'); p(19, 16, 1, 1, '#f4c0d0'); p(28, 16, 1, 1, '#f4c0d0');
      p(18, 6, 12, 2, '#9ad8ff'); p(23, 6, 2, 1, '#2a7ac8');
      poly(p, [[18, 7], [19, 1], [21, 7]], '#e8fbff'); poly(p, [[22, 7], [24, 0], [26, 7]], '#bfeaff'); poly(p, [[27, 7], [29, 1], [30, 7]], '#e8fbff');
      const cr = (cx, cy) => { poly(p, [[cx, cy - 3], [cx + 2, cy], [cx, cy + 3], [cx - 2, cy]], '#bfeaff'); p(cx, cy - 2, 1, 3, '#ffffff'); };
      cr(4, 18 + a * 2); cr(44, 22 - a * 2); cr(43, 50 + a); cr(3, 52 - a);
    }, true);
    case 'b4': return spr('boss_b4_' + fr, 64, 64, (g, p) => { // Huyết Ma Lão Tổ
      const R = ramp('#7a2030', 5), gl = fr ? '#ff6070' : '#ff3050', B = ['#a89c80', '#c8bca0', '#e8dcc0', '#fff8e8'];
      ball(p, 22, 52, 6, 9, R); ball(p, 42, 52, 6, 9, R);
      p(15, 59, 13, 3, R[0]); p(36, 59, 13, 3, R[0]); for (const xx of [15, 19, 23, 37, 41, 45]) p(xx, 62, 2, 1, B[2]);
      poly(p, [[18, 44], [46, 44], [42, 56], [22, 56]], '#2a1418'); p(31, 46, 2, 10, '#3a1c22');
      poly(p, [[6, 18], [58, 18], [48, 45], [16, 45]], R[2]);
      ball(p, 24, 25, 9, 7, R); ball(p, 40, 25, 9, 7, R);
      for (let i = 0; i < 3; i++) { p(27, 33 + i * 4, 4, 3, R[3]); p(33, 33 + i * 4, 4, 3, R[2]); }
      p(31, 24, 2, 9, gl); p(28, 27, 8, 2, gl); p(29, 31, 6, 1, gl); ball(p, 32, 28, 2, 2, ['#c02040', gl, '#ffa0b0', '#ffffff']);
      p(14, 42, 36, 3, '#3a2020');
      for (const xx of [19, 30, 41]) { ball(p, xx + 1, 45, 2, 2, B); p(xx, 45, 1, 1, '#1a0a0a'); p(xx + 2, 45, 1, 1, '#1a0a0a'); }
      ball(p, 8, 30, 6, 12, R); ball(p, 56, 30, 6, 12, R);
      p(3, 40 + a, 10, 4, R[1]); p(51, 40 - a, 10, 4, R[0]);
      for (const xx of [3, 6, 9, 12]) { p(xx, 44 + a, 1, 3, B[2]); p(xx + 48, 44 - a, 1, 3, B[1]); }
      poly(p, [[5, 19], [1, 8], [12, 16]], B[2]); poly(p, [[59, 19], [63, 8], [52, 16]], B[1]);
      ball(p, 32, 12, 8, 8, R);
      poly(p, [[26, 7], [20, 4], [12, 0], [15, 6], [24, 11]], B[2]); poly(p, [[38, 7], [44, 4], [52, 0], [49, 6], [40, 11]], B[1]);
      p(26, 9, 5, 1, R[0]); p(33, 9, 5, 1, R[0]);
      p(27, 11, 3, 2, '#ffd040'); p(34, 11, 3, 2, '#ffd040'); p(28, 11, 1, 1, '#ffffff'); p(35, 11, 1, 1, '#ffffff');
      p(28, 16, 8, 2, '#1a0508'); for (let i = 0; i < 4; i++) p(28 + i * 2, 16 + (i % 2), 1, 1, B[3]);
      for (const [xx, yy] of [[4, 50], [60, 48], [10, 56], [54, 58]]) p(xx, yy + a, 1, 2, gl);
    }, true);
    case 'b5': return spr('boss_b5_' + fr, 58, 64, (g, p) => { // Thiên Ngoại Tinh Quân
      const N = ramp('#23235e', 5), gold = '#f0d070', trim = '#cfe0ff', rng = mulberry32(555);
      for (let t = 0; t < 120; t++) { const an = t / 120 * 6.283; p(Math.round(29 + Math.cos(an) * 13), Math.round(15 + Math.sin(an) * 13), 1, 1, gold); p(Math.round(29 + Math.cos(an) * 12), Math.round(15 + Math.sin(an) * 12), 1, 1, '#fff0b0'); }
      poly(p, [[20, 24], [38, 24], [50, 57], [8, 57]], N[2]);
      poly(p, [[20, 24], [24, 24], [16, 57], [8, 57]], N[3]); poly(p, [[35, 24], [38, 24], [50, 57], [43, 57]], N[1]);
      for (let i = 0; i < 40; i++) { const yy = 26 + Math.floor(rng() * 30), t = (yy - 24) / 33, x0 = 20 - 12 * t, x1 = 38 + 12 * t; p(Math.round(x0 + 2 + rng() * (x1 - x0 - 4)), yy, 1, 1, rng() < 0.4 ? '#ffffff' : '#a8a0ff'); }
      for (let i = 0; i < 7; i++) { const xx = 9 + i * 6, h = 2 + ((i + fr) % 3); p(xx, 57, 4, h, N[2]); p(xx + 1, 57 + h + 1, 1, 1, '#a8a0ff'); }
      line(p, 29, 30, 29, 57, trim); line(p, 20, 24, 8, 57, trim); line(p, 38, 24, 50, 57, trim);
      poly(p, [[20, 25], [8, 36], [4, 46], [14, 44], [21, 34]], N[3]); poly(p, [[38, 25], [50, 36], [54, 46], [44, 44], [37, 34]], N[1]);
      line(p, 4, 46, 14, 44, trim); line(p, 54, 46, 44, 44, trim);
      ball(p, 29, 16, 8, 9, N);
      ell(p, 29, 17, 4, 5, '#e8eeff'); p(32, 14, 1, 7, '#c0c8e8'); p(26, 22, 6, 1, '#c0c8e8');
      p(26, 16, 2, 1, '#38d8ff'); p(31, 16, 2, 1, '#38d8ff'); p(29, 11, 1, 2, gold);
      ball(p, 48, 42, 4, 4, ['#5a6aff', '#8aa8ff', '#d0e0ff', '#ffffff']);
      const st = fr ? [[7, 14], [51, 24], [11, 48]] : [[5, 10], [53, 30], [8, 52]];
      for (const [xx, yy] of st) star4(p, xx, yy, '#bfc8ff', 1);
    }, true);
  }
}

// ---------- Cây cối ----------
function treeSprite(kind, v) {
  const key = 'tr_' + kind + '_' + v;
  const rng = mulberry32(v * 77 + kind.length * 13);
  const trunk = (p, x, y, w, h) => {
    p(x, y, w, h, '#6a4628'); p(x, y, 2, h, '#8a5e36'); p(x + w - 2, y, 2, h, '#4a2e18');
    p(x - 3, y + h - 2, 3, 2, '#5a3a20'); p(x + w, y + h - 2, 3, 2, '#4a2e18'); p(x - 1, y + h - 3, 1, 1, '#5a3a20');
    p(x + 2, y + 4, 1, 3, '#4a2e18'); p(x + 3, y + 9, 1, 2, '#4a2e18');
  };
  if (kind === 'oak' || kind === 'autumn' || kind === 'swamp' || kind === 'sakura') {
    const C = kind === 'sakura' ? ['#a24474', '#cc6c98', '#ec9cc0', '#ffc6de', '#fff0f6'] : kind === 'oak' ? ['#1f4d1c', '#2c6a28', '#3f8a34', '#5aa843', '#86cc5c']
      : kind === 'autumn' ? ['#5a1a10', '#8a2a18', '#c0461e', '#e8762a', '#ffb050']
        : ['#1a2620', '#26362a', '#384836', '#4e5e44', '#6a7658'];
    return spr(key, 34, 42, (g, p) => {
      trunk(p, 14, 26, 6, 14);
      line(p, 16, 28, 11, 22, '#5a3a20', 2); line(p, 18, 28, 23, 22, '#4a2e18', 2);
      const R = C.slice(0, 4), j = () => Math.floor(rng() * 3) - 1;
      const cl = [[17, 20, 13, 7], [9, 17, 7, 6], [25, 17, 7, 6], [12, 11, 8, 6], [22, 10, 8, 6], [17, 6, 7, 5]];
      for (const [cx, cy, rx, ry] of cl) {
        const X = cx + j(), Y = cy + j();
        ball(p, X, Y, rx, ry, R);
        for (let i = 0; i < 4; i++) p(X - Math.floor(rx * 0.5) + Math.floor(rng() * rx * 0.6), Y - Math.floor(ry * 0.6) + Math.floor(rng() * 2), 2, 1, C[4]);
        for (let i = 0; i < 3; i++) p(X + Math.floor(rng() * rx * 0.8), Y + Math.floor(rng() * ry * 0.7), 1, 1, C[0]);
      }
      if (kind === 'sakura') for (let i = 0; i < 7; i++) p(3 + Math.floor(rng() * 28), 4 + Math.floor(rng() * 24), 1, 1, '#ffffff');
      if (kind === 'autumn') for (let i = 0; i < 6; i++) p(4 + Math.floor(rng() * 26), 4 + Math.floor(rng() * 22), 1, 1, '#ffe080');
      if (kind === 'swamp') for (let i = 0; i < 6; i++) { const xx = 5 + Math.floor(rng() * 24); p(xx, 24 + Math.floor(rng() * 3), 1, 4 + Math.floor(rng() * 6), '#5a6a4a'); }
    }, true);
  }
  if (kind === 'pine' || kind === 'snowpine') {
    const C = ['#123a24', '#1d5432', '#2a7044', '#3e8e56'];
    return spr(key, 28, 46, (g, p) => {
      p(12, 36, 4, 9, '#5a3a22'); p(12, 36, 1, 9, '#7a5030'); p(15, 36, 1, 9, '#3a2412'); p(10, 43, 8, 2, '#4a2e18');
      for (let t = 0; t < 4; t++) {
        const top = 2 + t * 8, hh = 12 + (t > 1 ? 1 : 0), hw = 5 + t * 2.6;
        poly(p, [[14, top], [14 - hw, top + hh], [14 + hw, top + hh]], C[1]);
        poly(p, [[14, top], [14 - hw, top + hh], [12, top + hh]], C[2]);
        poly(p, [[14, top + 1], [14 - hw * 0.5, top + hh * 0.55], [13, top + hh * 0.5]], C[3]);
        for (let xx = Math.round(14 - hw); xx < 14 + hw; xx += 3) p(xx, top + hh, 2, 1, C[0]);
        if (kind === 'snowpine') { poly(p, [[14, top], [14 - hw * 0.55, top + hh * 0.5], [14 + hw * 0.55, top + hh * 0.5]], '#ffffff'); p(Math.round(14 - hw * 0.5), Math.round(top + hh * 0.5), Math.round(hw), 1, '#dbe8f4'); p(Math.round(14 - hw + 1), top + hh - 1, 3, 1, '#f4faff'); }
      }
    }, true);
  }
  if (kind === 'dead') {
    const tr = '#4a3a44', trD = '#33262f', trL = '#64525c';
    return spr(key, 30, 40, (g, p) => {
      p(13, 14, 4, 26, tr); p(13, 14, 1, 26, trL); p(16, 14, 1, 26, trD); p(10, 38, 10, 2, trD); p(9, 37, 2, 2, tr); p(19, 37, 2, 2, trD);
      const br = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) p(x + Math.round(dx * i), y + Math.round(dy * i), 2, 2, i > n - 3 ? trD : tr); };
      br(13, 20, -0.9, -1, 9); br(16, 18, 1, -1.1, 10); br(14, 12, 0, -1, 9); br(6, 12, -0.6, -0.8, 5); br(24, 9, 0.8, -0.5, 5);
      br(15, 26, 1.1, -0.6, 7);
      p(14, 24, 2, 2, '#1a1218'); p(14, 25, 1, 1, '#ffcc40');
      for (let i = 0; i < 4; i++) p(4 + Math.floor(rng() * 22), 2 + Math.floor(rng() * 14), 2, 1, '#6a5a64');
    }, true);
  }
  if (kind === 'crystal') {
    const C = rng() < 0.5 ? ['#3a2a7a', '#6a5ad8', '#a898ff', '#e8e0ff'] : ['#1a4a6a', '#3a8ad0', '#7ad0ff', '#e0f8ff'];
    return spr(key, 26, 44, (g, p) => {
      p(3, 40, 20, 3, '#2a2440'); p(4, 40, 18, 1, '#3e3860');
      const shard = (cx, h, w) => {
        for (let y = 0; y < h; y++) {
          const ww = y < w ? y : w; const yy = 41 - h + y;
          p(cx - ww, yy, ww, 1, C[1]); p(cx, yy, ww, 1, C[2]); p(cx - ww, yy, 1, 1, C[0]);
        }
        p(cx, 41 - h + 2, 1, Math.floor(h * 0.5), C[3]); p(cx + 1, 41 - h + 4, 1, Math.floor(h * 0.25), C[3]);
      };
      shard(7, 22, 4); shard(19, 18, 4); shard(13, 37, 6);
    }, true);
  }
  return treeSprite('oak', v);
}

// ---------- Kiến trúc cổ trang: mái lưu ly cong, đấu củng, cột son, nền bạch ngọc ----------
// Bộ hàm dùng chung cho mọi công trình. Thứ tự vẽ: từ sau ra trước, từ trên xuống
// (tầng trên → mái trên → hàng cột dưới → mái dưới → nền đá + bậc thềm).
const ARCH = {
  red: ['#4a0c10', '#7e1a1c', '#a82a26', '#d0503e'],
  marble: ['#727888', '#9ea4b4', '#c8cdd8', '#e6e9f0', '#ffffff'],
  gold: ['#7a5014', '#b88424', '#e6b63e', '#fff0a0'],
  bracket: '#2a1c24',
};
const HOUSE_SIZE = { hall: [104, 96], pagoda: [40, 116], pavilion: [50, 60], lantern: [14, 26], lau: [80, 92], gate: [60, 66], stele: [16, 26], cauldron: [20, 22] };
function houseSize(kind) { return HOUSE_SIZE[kind] || [72, 72]; }

// Mái chái (hip roof) cong: nóc rộng wT ở y, chân mái rộng wB ở y+h, hai đầu đao vểnh lên lift px.
function archRoof(p, cx, y, wT, wB, h, R, o) {
  o = o || {};
  const lift = o.lift === undefined ? 4 : o.lift, hT = wT / 2, hB = wB / 2;
  const x0 = Math.round(cx - hB), x1 = Math.round(cx + hB);
  for (let x = x0; x < x1; x++) {
    const dx = Math.abs(x + 0.5 - cx);
    const yb = y + h - Math.round(lift * Math.pow(dx / hB, 3));
    const yt = dx <= hT ? y + 3 : y + 3 + Math.round((dx - hT) / Math.max(1, hB - hT) * (h - 3 - lift) * 0.95);
    if (yb <= yt) continue;
    const side = dx <= hT ? 0 : (x < cx ? 1 : -1); // mái chái trái sáng hơn, phải tối hơn
    const base = R[2 + side];
    p(x, yt, 1, yb - yt, base);
    const m = ((x - x0) % 3 + 3) % 3;
    if (yb - yt > 3) p(x, yt + 1, 1, yb - yt - 3, m === 0 ? R[1 + side] : m === 1 ? R[Math.min(4, 3 + side)] : base);
    for (let yy = yt + 4; yy < yb - 3; yy += 4) p(x, yy, 1, 1, R[1 + Math.min(0, side)]);
    p(x, yb - 2, 1, 1, m === 1 ? R[4] : R[3]); p(x, yb - 1, 1, 1, m === 0 ? R[0] : R[1]);
  }
  // gờ mái chái
  line(p, Math.round(cx - hT), y + 3, x0 + 2, y + h - lift - 1, R[0]);
  line(p, Math.round(cx + hT) - 1, y + 3, x1 - 3, y + h - lift - 1, R[0]);
  line(p, Math.round(cx - hT) + 1, y + 3, x0 + 3, y + h - lift - 1, R[4]);
  // nóc mái + hai đầu xi vẫn (đuôi rồng cong)
  const rl = Math.round(cx - hT) - 1, rr = Math.round(cx + hT) + 1;
  p(rl, y, rr - rl, 3, R[0]); p(rl, y, rr - rl, 1, R[2]);
  if (o.ridge !== false) {
    const cs = Math.max(3, Math.round(h / 5));
    poly(p, [[rl, y + 3], [rl - 1, y - cs], [rl + 2, y - cs - 1], [rl + 3, y - 1], [rl + 4, y + 1]], R[0]);
    poly(p, [[rr, y + 3], [rr + 1, y - cs], [rr - 2, y - cs - 1], [rr - 3, y - 1], [rr - 4, y + 1]], R[0]);
    p(rl, y - cs, 1, 1, ARCH.gold[2]); p(rr - 1, y - cs, 1, 1, ARCH.gold[2]);
  }
  if (o.finial) { p(Math.round(cx) - 1, y - 4, 2, 4, ARCH.gold[1]); ball(p, Math.round(cx), y - 5, 2, 2, ARCH.gold); }
  // đầu đao bay ở 4 góc
  const tip = o.tip === undefined ? Math.max(2, Math.round(h / 6)) : o.tip, yc = y + h - lift;
  poly(p, [[x0 + 3, yc], [x0 - tip, yc - tip - 1], [x0 - tip + 1, yc - tip - 2], [x0 + 4, yc - 3]], R[0]);
  poly(p, [[x1 - 3, yc], [x1 + tip, yc - tip - 1], [x1 + tip - 1, yc - tip - 2], [x1 - 4, yc - 3]], R[0]);
  p(x0 - tip, yc - tip - 1, 1, 2, ARCH.gold[2]); p(x1 + tip - 1, yc - tip - 1, 1, 2, ARCH.gold[2]);
}
// dải đấu củng (bracket) sơn xanh-vàng-đỏ dưới mái
function archBrackets(p, x0, x1, y, h, R) {
  h = h || 3; p(x0, y, x1 - x0, h, ARCH.bracket);
  for (let x = x0 + 1; x < x1 - 1; x += 4) { p(x, y, 2, 1, R[3]); p(x + 1, y + 1, 1, 1, ARCH.gold[2]); if (h > 2) p(x, y + 2, 3, 1, R[1]); }
}
// xà ngang vẽ hoa văn
function archBeam(p, x0, x1, y, R) {
  p(x0, y, x1 - x0, 3, R[1]); p(x0, y, x1 - x0, 1, R[3]); p(x0, y + 2, x1 - x0, 1, ARCH.red[1]);
  for (let x = x0 + 2; x < x1 - 2; x += 6) { p(x, y + 1, 2, 1, ARCH.gold[2]); p(x + 3, y + 1, 1, 1, ARCH.red[3]); }
}
// hàng cột son + cửa bàn khoa (song mắt cáo) giữa các cột
function archColonnade(p, x0, x1, yT, yB, n, o) {
  o = o || {};
  const R = ARCH.red, gap = (x1 - x0 - 3) / (n - 1), lat = o.lattice || '#c8783a';
  p(x0, yT, x1 - x0, yB - yT, o.wall || R[1]);
  for (let i = 0; i < n - 1; i++) {
    const bx = Math.round(x0 + i * gap) + 3, bw = Math.round(x0 + (i + 1) * gap) - bx;
    if (bw < 3) continue;
    const mid = i === Math.floor((n - 1) / 2);
    if (o.door && mid) {
      p(bx, yT, bw, yB - yT, '#2a1014'); p(bx + 1, yT + 2, bw - 2, yB - yT - 2, R[1]);
      p(bx + Math.floor(bw / 2), yT + 2, 1, yB - yT - 2, R[0]);
      for (let yy = yT + 4; yy < yB - 2; yy += 4) { p(bx + 2, yy, 1, 1, ARCH.gold[2]); p(bx + bw - 3, yy, 1, 1, ARCH.gold[2]); }
      continue;
    }
    if (o.wall) { const wy = yT + Math.round((yB - yT) * 0.25), wh = Math.round((yB - yT) * 0.4); p(bx + 1, wy, bw - 2, wh, '#3a1a14'); p(bx + 2, wy + 1, bw - 4, wh - 2, '#f2dca0'); for (let xx = bx + 3; xx < bx + bw - 2; xx += 3) p(xx, wy + 1, 1, wh - 2, '#8a4a2a'); continue; }
    const lh = Math.round((yB - yT) * 0.62);
    for (let yy = yT + 1; yy < yT + lh; yy++) for (let xx = bx + 1; xx < bx + bw - 1; xx++) if ((xx + yy) % 3 === 0 || (xx - yy + 99) % 3 === 0) p(xx, yy, 1, 1, lat);
    p(bx, yT + lh, bw, 1, R[0]); p(bx + 1, yT + lh + 2, bw - 2, yB - yT - lh - 3, R[0]);
  }
  for (let i = 0; i < n; i++) {
    const px = Math.round(x0 + i * gap);
    p(px, yT, 3, yB - yT, R[2]); p(px, yT, 1, yB - yT, R[3]); p(px + 2, yT, 1, yB - yT, R[0]);
    p(px - 1, yB - 2, 5, 2, ARCH.marble[2]); p(px - 1, yB - 2, 5, 1, ARCH.marble[3]);
  }
}
// nền bạch ngọc: mặt nền + lan can + bậc thềm giữa
function archTerrace(p, x0, x1, yT, h, o) {
  o = o || {};
  const M = ARCH.marble, w = x1 - x0, cx = Math.round((x0 + x1) / 2), sw = o.stairs || 0, sx0 = cx - Math.round(sw / 2), sx1 = sx0 + sw;
  p(x0, yT, w, 3, M[3]); p(x0, yT, w, 1, M[4]);
  p(x0, yT + 3, w, h - 3, M[2]); p(x0, yT + h - 1, w, 1, M[0]);
  for (let yy = yT + 7; yy < yT + h - 1; yy += 5) p(x0, yy, w, 1, M[1]);
  for (let xx = x0 + 6; xx < x1 - 2; xx += 9) p(xx, yT + 3, 1, h - 4, M[1]);
  p(x0, yT + 3, 1, h - 3, M[3]); p(x1 - 1, yT + 3, 1, h - 3, M[1]);
  if (o.rail) {
    const ry = yT - 4;
    for (let xx = x0; xx < x1; xx++) { if (sw && xx >= sx0 - 1 && xx < sx1 + 1) continue; p(xx, ry, 1, 1, M[4]); p(xx, yT - 1, 1, 1, M[1]); if (xx % 2 === 0) p(xx, ry + 1, 1, 2, M[2]); }
    for (let xx = x0; xx < x1; xx += 5) { if (sw && xx >= sx0 - 2 && xx < sx1 + 1) continue; p(xx, ry - 1, 2, 5, M[3]); p(xx, ry - 1, 2, 1, M[4]); p(xx + 1, ry, 1, 4, M[1]); }
  }
  if (sw) {
    for (let yy = yT; yy < yT + h; yy++) { const k = yy - yT; p(sx0 - 1, yy, sw + 2, 1, (k % 3 === 0) ? M[4] : (k % 3 === 1) ? M[3] : M[1]); }
    p(sx0 - 3, yT - 3, 3, h + 3, M[2]); p(sx0 - 3, yT - 3, 1, h + 3, M[3]); p(sx1, yT - 3, 3, h + 3, M[1]); p(sx1 + 2, yT - 3, 1, h + 3, M[0]);
    p(sx0 - 3, yT - 4, 3, 1, M[4]); p(sx1, yT - 4, 3, 1, M[4]);
    if (o.dragon) { p(cx - 2, yT, 4, h, M[2]); for (let yy = yT + 1; yy < yT + h; yy += 2) p(cx - 1 + (yy % 4 ? 0 : 1), yy, 2, 1, M[1]); }
  }
}
function archPlaque(p, cx, y, w, h, bg) {
  const x = Math.round(cx - w / 2);
  p(x, y, w, h, ARCH.gold[1]); p(x, y, w, 1, ARCH.gold[3]); p(x + 1, y + 1, w - 2, h - 2, bg || '#163848');
  for (let i = 0; i < 3; i++) { const gx = x + 2 + Math.round(i * (w - 5) / 3); p(gx, y + 2, 2, 1, ARCH.gold[2]); p(gx, y + 2, 1, h - 4, ARCH.gold[2]); p(gx + 1, y + h - 3, 1, 1, ARCH.gold[2]); }
}
function archLantern(p, x, y) {
  p(x, y, 1, 2, '#3a2a1a'); p(x - 1, y + 2, 3, 1, ARCH.gold[2]);
  ball(p, x, y + 5, 2, 3, ['#8a1a10', '#c82a1c', '#f05030', '#ffb060']);
  p(x - 1, y + 8, 3, 1, ARCH.gold[2]); p(x, y + 9, 1, 2, '#ffd040');
}

// ---------- Nhà cửa trong thôn ----------
function houseSprite(roof, kind) {
  const [W, H] = houseSize(kind);
  return spr('house_' + roof + kind, W, H, (g, p) => {
    const R = ramp(roof, 5);
    if (kind === 'hall') { // chính điện hai tầng mái
      const cx = 52;
      archColonnade(p, 28, 76, 26, 40, 5, { wall: ARCH.red[1] });
      archBrackets(p, 24, 80, 24, 3, R);
      archRoof(p, cx, 7, 40, 86, 19, R, { lift: 5, finial: 1 });
      archPlaque(p, cx, 28, 14, 8);
      archColonnade(p, 14, 90, 57, 75, 7, { door: 1 });
      archBeam(p, 12, 92, 55, R);
      archBrackets(p, 10, 94, 52, 3, R);
      archRoof(p, cx, 35, 70, 104, 19, R, { lift: 6 });
      archTerrace(p, 4, 100, 76, 20, { rail: 1, stairs: 22, dragon: 1 });
      archLantern(p, 17, 56); archLantern(p, 87, 56);
      return;
    }
    if (kind === 'lantern') { // đèn đá (thạch đăng)
      const M = ['#5a5e68', '#7e838e', '#a4a9b4', '#c8ccd6'];
      p(3, 22, 8, 3, M[1]); p(3, 22, 8, 1, M[2]); p(4, 21, 6, 1, M[2]);
      p(5, 14, 4, 7, M[1]); p(5, 14, 1, 7, M[2]); p(8, 14, 1, 7, M[0]);
      p(3, 12, 8, 2, M[2]); p(3, 13, 8, 1, M[1]);
      p(4, 7, 6, 5, M[1]); p(5, 8, 4, 3, '#ffc850'); p(6, 8, 2, 2, '#fff4c0');
      poly(p, [[1, 7], [7, 2], [13, 7]], M[2]); p(1, 6, 12, 1, M[3]); p(1, 7, 12, 1, M[0]);
      p(6, 0, 2, 3, M[2]); p(6, 0, 1, 1, M[3]);
      return;
    }
    if (kind === 'pagoda') { // tháp nhiều tầng
      const cx = 20, M = ARCH.marble;
      archTerrace(p, 3, 37, 104, 12, { stairs: 10 });
      let cur = 104;
      for (let i = 0; i < 7; i++) {
        const bw = 20 - i * 2, bh = 8, bx = Math.round(cx - bw / 2), by = cur - bh;
        p(bx, by, bw, bh, M[3]); p(bx, by, 2, bh, ARCH.red[2]); p(bx + bw - 2, by, 2, bh, ARCH.red[1]);
        p(cx - 2, by + 2, 4, bh - 2, '#1e1a2a'); p(cx - 2, by + 2, 4, 1, ARCH.gold[2]); p(cx - 1, by + 3, 2, 1, '#e8c060');
        const rw = bw + 12, ry = by - 5;
        archRoof(p, cx, ry, Math.max(2, bw - 8), rw, 7, R, { lift: 2, ridge: false, tip: 2 });
        cur = ry + 3;
      }
      p(cx - 1, cur - 14, 2, 14, ARCH.gold[1]);
      for (let i = 0; i < 4; i++) p(cx - 2 + (i % 2 ? 0 : 0), cur - 4 - i * 3, 4, 1, ARCH.gold[2]);
      ball(p, cx, cur - 16, 2, 2, ARCH.gold);
      return;
    }
    if (kind === 'lau') { // lầu hai tầng (động phủ trên đảo tiên)
      const cx = 40, M = ARCH.marble;
      archColonnade(p, 20, 60, 26, 40, 5, {});
      for (let x = 18; x < 62; x++) { p(x, 37, 1, 1, M[4]); if (x % 2 === 0) p(x, 38, 1, 2, M[2]); } p(18, 40, 44, 1, M[1]); // lan can tầng trên
      archBrackets(p, 16, 64, 23, 3, R);
      archRoof(p, cx, 5, 26, 70, 19, R, { lift: 5, finial: 1 });
      archPlaque(p, cx, 27, 12, 7);
      archColonnade(p, 10, 70, 55, 74, 6, { door: 1 });
      archBeam(p, 8, 72, 52, R);
      archBrackets(p, 7, 73, 49, 3, R);
      archRoof(p, cx, 33, 54, 80, 17, R, { lift: 6 });
      archTerrace(p, 3, 77, 74, 18, { rail: 1, stairs: 18 });
      archLantern(p, 13, 54); archLantern(p, 67, 54);
      return;
    }
    if (kind === 'gate') { // cổng sơn môn (bài phường) ba gian
      const cx = 30, Rd = ARCH.red, M = ARCH.marble;
      for (const x of [cx - 21, cx + 18]) { // trụ chính
        p(x - 2, 58, 8, 7, M[2]); p(x - 2, 58, 8, 1, M[4]); p(x - 2, 64, 8, 1, M[0]);
        p(x, 20, 4, 38, Rd[2]); p(x, 20, 1, 38, Rd[3]); p(x + 3, 20, 1, 38, Rd[0]);
      }
      for (const x of [cx - 29, cx + 26]) { p(x - 1, 60, 6, 5, M[2]); p(x - 1, 60, 6, 1, M[4]); p(x, 34, 3, 26, Rd[2]); p(x, 34, 1, 26, Rd[3]); p(x + 2, 34, 1, 26, Rd[0]); } // trụ phụ
      archBeam(p, cx - 23, cx + 24, 20, R); archBeam(p, cx - 23, cx + 24, 29, R);
      archPlaque(p, cx, 22, 18, 7, '#163848');
      for (const sx of [-1, 1]) { const x0 = sx < 0 ? cx - 30 : cx + 18; archBeam(p, x0, x0 + 12, 34, R); archRoof(p, x0 + 6, 25, 4, 18, 8, R, { lift: 2, ridge: false, tip: 2 }); }
      archBrackets(p, cx - 24, cx + 25, 17, 3, R);
      archRoof(p, cx, 3, 22, 56, 15, R, { lift: 5, finial: 1 });
      return;
    }
    if (kind === 'stele') { // bia đá trên lưng rùa
      const S = ['#5a5e68', '#7e838e', '#a4a9b4', '#c8ccd6', '#e4e6ec'];
      ball(p, 8, 22, 7, 3, S.slice(0, 4)); p(1, 22, 3, 2, S[1]); p(12, 22, 3, 2, S[0]); p(13, 20, 2, 2, S[2]);
      p(3, 5, 10, 16, S[2]); p(3, 5, 2, 16, S[3]); p(11, 5, 2, 16, S[1]);
      ball(p, 8, 5, 5, 3, S.slice(1), 5);
      p(5, 3, 6, 2, S[3]); p(6, 2, 4, 1, S[4]);
      for (let y = 8; y < 19; y += 3) { p(6, y, 2, 1, '#b88424'); p(9, y + 1, 2, 1, '#b88424'); p(6, y + 1, 1, 1, '#e6b63e'); }
      return;
    }
    if (kind === 'cauldron') { // đỉnh đồng (đan lô) ba chân
      const B = ['#3a2210', '#6a4418', '#9a6a28', '#c89a48', '#ecd08a'];
      p(4, 16, 2, 5, B[1]); p(14, 16, 2, 5, B[0]); p(9, 17, 2, 4, B[1]);
      ball(p, 10, 13, 8, 5, B.slice(1));
      p(2, 8, 16, 2, B[3]); p(2, 8, 16, 1, B[4]); p(3, 10, 14, 1, B[0]);
      p(1, 4, 2, 5, B[2]); p(17, 4, 2, 5, B[1]); p(1, 4, 4, 1, B[3]); p(15, 4, 4, 1, B[2]);
      p(4, 9, 12, 1, '#ff9030'); p(6, 9, 8, 1, '#ffd070');
      for (let x = 5; x < 16; x += 3) p(x, 13, 1, 1, B[4]);
      p(8, 12, 4, 3, B[0]); p(9, 13, 2, 1, B[3]);
      return;
    }
    if (kind === 'pavilion') { // đình nghỉ chân bên hồ
      const cx = 25, Rd = ARCH.red;
      archTerrace(p, 3, 47, 50, 10, { stairs: 12 });
      for (const x of [9, 19, 29, 39]) { p(x, 31, 3, 19, Rd[2]); p(x, 31, 1, 19, Rd[3]); p(x + 2, 31, 1, 19, Rd[0]); }
      p(8, 43, 35, 2, Rd[1]); p(8, 43, 35, 1, Rd[3]); for (let x = 10; x < 42; x += 3) p(x, 45, 1, 3, Rd[1]);
      archBrackets(p, 6, 44, 30, 2, R);
      archRoof(p, cx, 13, 8, 50, 18, R, { lift: 6, ridge: false });
      archRoof(p, cx, 5, 2, 22, 9, R, { lift: 3, ridge: false, tip: 2 });
      p(cx - 1, 0, 2, 5, ARCH.gold[1]); ball(p, cx, 1, 1, 1, ARCH.gold);
      archLantern(p, 8, 32); archLantern(p, 42, 32);
      return;
    }
    // nhà một tầng mái: tiệm thuốc / lò rèn / nhà dân
    const cx = 36;
    if (kind === 'forge') { p(52, 0, 9, 20, '#5a5048'); p(51, 0, 11, 2, '#7a7068'); p(53, 2, 1, 18, '#6e6458'); p(54, 5, 5, 1, '#4a423a'); p(54, 10, 5, 1, '#4a423a'); }
    archColonnade(p, 10, 62, 41, 63, 5, kind === 'forge' ? { door: 1 } : kind === 'shop' ? { door: 1 } : { door: 1, wall: '#e8dcc0' });
    archBeam(p, 8, 64, 39, R);
    archBrackets(p, 7, 65, 36, 3, R);
    archRoof(p, cx, 10, 36, 72, 27, R, { lift: 6, finial: kind === 'shop' });
    archTerrace(p, 3, 69, 63, 9, { stairs: 16, rail: kind === 'shop' });
    if (kind === 'shop') {
      archPlaque(p, cx, 40, 16, 6, '#7a2418');
      for (const bx of [12, 56]) { p(bx, 44, 1, 14, '#3a2414'); p(bx + 1, 45, 4, 10, '#c03a2a'); p(bx + 1, 45, 4, 1, ARCH.gold[2]); p(bx + 2, 47, 2, 1, ARCH.gold[3]); p(bx + 3, 48, 1, 4, ARCH.gold[3]); p(bx + 1, 54, 4, 1, ARCH.gold[2]); }
    } else if (kind === 'forge') {
      archPlaque(p, cx, 40, 16, 6, '#2a2a2a');
      p(8, 58, 9, 4, '#3a3a40'); p(9, 56, 7, 2, '#5a5a62'); p(10, 56, 5, 1, '#8a8a94'); p(11, 62, 3, 1, '#2a2a30');
      ball(p, 62, 59, 3, 2, ['#8a1a08', '#e0501a', '#ffa030', '#fff0a0']);
    }
    archLantern(p, 15, 41); archLantern(p, 57, 41);
  }, true);
}

// ---------- Linh thảo, đá, vật rơi ----------
function herbSprite(col) {
  return spr('herb_' + col, 12, 14, (g, p) => {
    p(5, 6, 2, 7, '#2a6a2a'); p(5, 6, 1, 7, '#3a8a3a');
    poly(p, [[5, 11], [1, 8], [2, 11]], '#3a8a3a'); poly(p, [[7, 10], [11, 7], [10, 10]], '#2f7a2f'); p(1, 8, 1, 1, '#6ac05a');
    ball(p, 6, 4, 3, 3, ramp(col)); p(5, 2, 2, 1, '#ffffff');
  }, true);
}
function stoneSprite() {
  return spr('stone', 9, 12, (g, p) => {
    poly(p, [[4.5, 1], [8, 5], [4.5, 11], [1, 5]], '#38b8d8');
    poly(p, [[4.5, 1], [8, 5], [1, 5]], '#7ff0ff'); poly(p, [[4.5, 1], [4.5, 5], [1, 5]], '#b8f8ff');
    p(3, 3, 1, 2, '#ffffff'); p(5, 8, 1, 1, '#1a6a8a');
  }, { ol: '#0e3a50', rim: 0 });
}

// ---------- Icon cho giao diện (dataURL) ----------
const ICONS = {};
function iconURL(kind, col) {
  const key = kind + col; if (ICONS[key]) return ICONS[key];
  const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d');
  const p = (x, y, w, h, cc) => { g.fillStyle = cc; g.fillRect(x, y, w, h); };
  const d = shade(col, -0.4), l = shade(col, 0.45), o = shade(col, -0.7);
  switch (kind) {
    case 'pill': ell(p, 8, 9, 5, 5, o); ell(p, 8, 9, 4, 4, col); ell(p, 7, 8, 2, 2, l); p(6, 6, 2, 1, '#fff'); ell(p, 9, 11, 2, 1, d); break;
    case 'orb': ell(p, 8, 8, 6, 6, o); ell(p, 8, 8, 5, 5, col); ell(p, 7, 7, 3, 3, l); p(5, 5, 2, 2, '#fff'); break;
    case 'herb': p(7, 7, 2, 8, '#2a7a2a'); p(3, 10, 4, 2, '#3a9a3a'); p(9, 9, 4, 2, '#3a9a3a'); ell(p, 8, 5, 4, 4, o); ell(p, 8, 5, 3, 3, col); p(7, 4, 2, 2, '#fff'); break;
    case 'fang': for (let y = 0; y < 13; y++) { const w = Math.max(1, Math.floor((13 - y) / 3)); p(5 + Math.floor(y / 3), y + 1, w + 1, 1, y < 2 ? o : col); p(5 + Math.floor(y / 3), y + 1, 1, 1, l); } break;
    case 'crystal': for (let y = 0; y < 14; y++) { const w = y < 6 ? y : Math.max(1, 13 - y); p(8 - w / 2, y + 1, w || 1, 1, y < 7 ? l : col); } p(7, 3, 1, 6, '#fff'); break;
    case 'egg': ell(p, 8, 9, 5, 6, o); ell(p, 8, 9, 4, 5, col); p(6, 6, 2, 2, '#fff'); p(5, 10, 2, 1, '#c06040'); p(9, 8, 2, 1, '#40a0c0'); p(8, 12, 2, 1, '#60c060'); break;
    case 'stone': for (let y = 0; y < 14; y++) { const w = y < 5 ? y + 1 : 13 - y; p(8 - w / 2, y + 1, w, 1, y < 6 ? '#7ff0ff' : '#38b8d8'); } p(7, 3, 1, 4, '#fff'); break;
    case 'kiem': p(3, 12, 3, 1, '#6a4a2a'); p(2, 13, 2, 2, '#6a4a2a'); p(4, 10, 3, 3, '#e8c040'); for (let i = 0; i < 9; i++) p(6 + i, 9 - i, 2, 2, i > 6 ? l : col); break;
    case 'dao': p(2, 13, 3, 2, '#6a4a2a'); p(4, 11, 3, 2, '#e8c040'); for (let i = 0; i < 9; i++) p(6 + i, 10 - i, 2, 3 - (i > 6 ? 1 : 0), col); p(7, 10, 7, 1, l); break;
    case 'truong': for (let i = 0; i < 12; i++) p(2 + i, 14 - i, 2, 2, '#8a5a2a'); ell(p, 13, 3, 3, 3, o); ell(p, 13, 3, 2, 2, col); p(12, 2, 1, 1, '#fff'); break;
    case 'cung': for (let y = 1; y < 15; y++) { const x = Math.round(4 + Math.sin(y / 14 * Math.PI) * 6); p(x, y, 2, 1, '#8a5a2a'); } p(4, 1, 1, 14, '#f0f0e0'); p(5, 8, 8, 1, col); p(12, 7, 2, 3, col); break;
    case 'quyen': ell(p, 8, 9, 5, 5, o); ell(p, 8, 9, 4, 4, col); p(4, 6, 8, 2, l); p(5, 8, 1, 3, d); p(8, 8, 1, 3, d); p(11, 8, 1, 3, d); break;
    case 'armor': p(3, 3, 10, 12, o); p(4, 3, 8, 11, col); p(7, 3, 2, 11, d); p(4, 8, 8, 1, '#e8c040'); p(1, 4, 3, 6, col); p(12, 4, 3, 6, col); p(6, 2, 4, 2, l); break;
    case 'ring': ell(p, 8, 10, 5, 4, o); ell(p, 8, 10, 4, 3, '#e8c040'); ell(p, 8, 10, 2, 1, '#2a1a10'); ell(p, 8, 4, 3, 3, o); ell(p, 8, 4, 2, 2, col); p(7, 3, 1, 1, '#fff'); break;
    case 'amulet': p(7, 0, 2, 4, '#c04040'); ell(p, 8, 9, 5, 5, o); ell(p, 8, 9, 4, 4, col); ell(p, 8, 9, 2, 2, l); p(7, 8, 1, 1, '#fff'); p(8, 14, 1, 2, '#c04040'); break;
    default: ell(p, 8, 8, 6, 6, col);
  }
  return (ICONS[key] = c.toDataURL());
}
function itemIcon(it) {
  if (it.slot === 'weapon') return iconURL(it.wt, it.wt === 'truong' ? '#58b8ff' : it.wt === 'cung' ? '#7be05a' : it.wt === 'quyen' ? '#e0a860' : it.wt === 'dao' ? '#d8dde8' : '#e8eef8');
  return iconURL(it.slot, RAR[it.rar].c === '#d8d8d8' ? '#a0a0b0' : RAR[it.rar].c);
}
