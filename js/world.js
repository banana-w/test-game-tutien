'use strict';
// ================= TẠO BẢN ĐỒ =================
const TS = 16;
const ZC = {}; // cache bản đồ đã tạo
// vùng chắn đường của từng loại công trình: [thụt vào 2 bên, đỉnh tính từ đáy, đáy tính từ đáy] (px); [] = tự xử lý
const FOOT = { hall: [6, 44, 12], pagoda: [8, 24, 4], pavilion: [4, 22, 4], lantern: [3, 8, 1], lau: [8, 46, 14], stele: [3, 10, 2], cauldron: [4, 12, 2], gate: [] };
const NPCDEF = {
  duoc: { n: 'Dược Sư Mộc Lan', role: 'Luyện đan · Đan dược', robe: '#3aa86a', hair: '#3a2a2a', fem: 1 },
  lao: { n: 'Vân Hạc Chân Nhân', role: 'Trưởng lão · Nhiệm vụ', robe: '#e8e8f0', hair: '#e8e8e8', beard: 1 },
  ren: { n: 'Thiết Thủ Lão Hàn', role: 'Thợ rèn · Trang bị', robe: '#8a4a2a', hair: '#2a2020', beard: 1, apron: 1 },
};
const SMALL = { lantern: 1, stele: 1, cauldron: 1 };
// tile: 0 cỏ, 1 đường đất, 2 nước, 3 sân đá
function makeNoise(rng, W, H, cell) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2, grid = [];
  for (let i = 0; i < gw * gh; i++) grid.push(rng());
  return (x, y) => {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const s = t => t * t * (3 - 2 * t);
    const a = grid[y0 * gw + x0], b = grid[y0 * gw + x0 + 1], c = grid[(y0 + 1) * gw + x0], d = grid[(y0 + 1) * gw + x0 + 1];
    const u = s(tx), v = s(ty);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function getZone(id) {
  if (ZC[id]) return ZC[id];
  const D = ZONES[id], MD = D.img && window.MAPDATA && MAPDATA[D.img], W = MD ? MD.W : D.W, H = MD ? MD.H : D.H, rng = mulberry32(D.seed * 9973 + 7);
  const Zr = { id, D, W, H, T: new Uint8Array(W * H), solid: new Uint8Array(W * H), trees: [], houses: [], npcs: [], herbs: [], portals: [], spawns: [], decor: [] };
  const T = Zr.T, solid = Zr.solid, I = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x, y, v) => { if (inB(x, y)) T[I(x, y)] = v; };
  const near = new Uint8Array(W * H); // ô gần đường, không trồng cây
  const mark = (cx, cy, r) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (inB(x, y)) near[I(x, y)] = 1; };
  const carve = (pts, rad, tile) => {
    for (let k = 0; k < pts.length - 1; k++) {
      let [x0, y0] = pts[k]; const [x1, y1] = pts[k + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = Math.round(x0 + (x1 - x0) * t + Math.sin(t * 9 + k) * 1.2), y = Math.round(y0 + (y1 - y0) * t + Math.cos(t * 7 + k) * 1.2);
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dy * dy <= rad * rad + 1) set(x + dx, y + dy, tile);
        mark(x, y, rad + 2);
      }
    }
  };
  const addTree = (x, y) => {
    if (!inB(x, y) || T[I(x, y)] === 2) return false;
    Zr.trees.push({ x: x * TS + 8, y: y * TS + 14, kind: pick2(rng, D.tree), v: Math.floor(rng() * 6) });
    solid[I(x, y)] = 1; return true;
  };

  // đặt công trình: tâm ngang ở cột tx+2, đáy sprite ở cuối hàng ty+3
  const build = (h) => {
    const [hw] = houseSize(h.kind), hx = h.tx * TS, hy = h.ty * TS, left = hx + 33 - hw / 2, bot = hy + 64, f = FOOT[h.kind] || [4, 32, 10];
    Zr.houses.push({ x: hx, y: hy, roof: h.roof, kind: h.kind });
    if (f.length)
      for (let y = Math.floor((bot - f[1]) / TS); y <= Math.floor((bot - f[2] - 1) / TS); y++)
        for (let x = Math.floor((left + f[0]) / TS); x <= Math.floor((left + hw - f[0] - 1) / TS); x++) if (inB(x, y)) solid[I(x, y)] = 1;
    mark(h.tx + 2, h.ty + 2, SMALL[h.kind] ? 1 : Math.ceil(hw / 32) + 2);
    if (!h.prop) for (let y = h.ty + 4; y < h.ty + 6; y++) set(h.tx + 2, y, 1);
  };

  if (MD) buildImageZone(Zr, rng, MD, { I, inB });
  else if (D.safe) {
    // ===== THÔN =====
    const cx = W >> 1, cy = H >> 1;
    carve([[cx, cy], [cx, 2]], 1, 1); carve([[cx, cy], [cx, H - 3]], 1, 1); carve([[cx, cy], [2, cy + 2]], 1, 1); carve([[cx, cy], [W - 3, cy - 1]], 1, 1);
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 8; x <= cx + 8; x++) set(x, y, 3);
    mark(cx, cy, 9);
    // ao
    const pn = makeNoise(rng, W, H, 4);
    for (let y = H - 11; y < H - 3; y++) for (let x = 4; x < 15; x++) { const dx = (x - 9.5) / 5.5, dy = (y - (H - 7)) / 4; if (dx * dx + dy * dy + (pn(x, y) - 0.5) * 0.5 < 1) set(x, y, 2); }
    // nhà
    // công trình: tâm ngang ở cột tx+2, chân (đáy sprite) ở cuối hàng ty+3
    const H4 = [
      { tx: cx - 13, ty: cy - 11, roof: '#2f8a72', kind: 'shop', npc: 'duoc' },
      { tx: cx - 2, ty: cy - 13, roof: '#2f7f86', kind: 'hall', npc: 'lao' },
      { tx: cx + 9, ty: cy - 11, roof: '#7a3a2e', kind: 'forge', npc: 'ren' },
      { tx: cx + 10, ty: cy + 5, roof: '#4e5a68', kind: '' },
      { tx: cx - 15, ty: cy + 3, roof: '#5a6a4a', kind: '' },
      { tx: W - 7, ty: 5, roof: '#2f7f86', kind: 'pagoda', prop: 1 },
      { tx: 16, ty: H - 11, roof: '#2f7f86', kind: 'pavilion', prop: 1 },
    ];
    for (const [c, r] of [[cx - 9, cy - 6], [cx + 9, cy - 6], [cx - 9, cy + 6], [cx + 9, cy + 6]]) H4.push({ tx: c - 2, ty: r - 3, roof: '#8a8e98', kind: 'lantern', prop: 1 });
    for (const h of H4) build(h);
    for (const h of H4) if (h.npc) Zr.npcs.push(Object.assign({ id: h.npc, x: (h.tx + 2) * TS, y: (h.ty + 5) * TS + 4 }, NPCDEF[h.npc]));
    Zr.portals.push({ x: cx * TS + 8, y: cy * TS + 8, kind: 'tele', label: 'Truyền Tống Trận' });
    // hàng rào cây quanh thôn
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < 2) { solid[I(x, y)] = 1; if ((x + y) % 2 === 0 || edge === 0) addTree(x, y); }
      else if (!near[I(x, y)] && T[I(x, y)] === 0 && rng() < 0.03 && edge > 3) addTree(x, y);
    }
  } else {
    // ===== BÃI SĂN =====
    const nW = makeNoise(rng, W, H, 9), nT = makeNoise(rng, W, H, 6);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (nW(x, y) > 0.7) T[I(x, y)] = 2;
    const ent = [3, H >> 1], bossP = [W - 9, Math.round(H * (0.3 + rng() * 0.4))];
    const pts = [ent]; for (let k = 1; k <= 4; k++) pts.push([Math.round(6 + k * (W - 18) / 5), Math.round(clamp(H / 2 + (rng() - 0.5) * H * 0.7, 6, H - 7))]); pts.push(bossP);
    carve(pts, 1, 1);
    for (let b = 0; b < 3; b++) { const a = pts[1 + Math.floor(rng() * 3)]; carve([a, [Math.round(clamp(a[0] + (rng() - 0.5) * 30, 5, W - 6)), Math.round(clamp(a[1] + (rng() < 0.5 ? -1 : 1) * (10 + rng() * 14), 5, H - 6))]], 1, 1); }
    // dọn khu cửa vào & hang boss
    for (const [px, py, r] of [[ent[0], ent[1], 4], [bossP[0], bossP[1], 6]]) {
      for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) if (inB(x, y) && (x - px) ** 2 + (y - py) ** 2 <= r * r) { if (T[I(x, y)] === 2) T[I(x, y)] = 0; }
      mark(px, py, r + 1);
    }
    Zr.portals.push({ x: (ent[0] + 1) * TS + 8, y: ent[1] * TS + 8, kind: 'home', label: 'Về Vân Thủy Thôn' });
    Zr.entry = { x: (ent[0] + 3) * TS + 8, y: ent[1] * TS + 8 };
    Zr.bossPos = { x: bossP[0] * TS + 8, y: bossP[1] * TS + 8 };
    // cây
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < 2) { solid[I(x, y)] = 1; if ((x + y) % 2 === 0 || edge === 1) addTree(x, y); continue; }
      if (near[I(x, y)] || T[I(x, y)] !== 0) continue;
      const dens = nT(x, y) > 0.56 ? 0.32 : 0.035;
      if (rng() < dens) {
        let ok = true;
        for (let yy = y - 1; yy <= y + 1 && ok; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (inB(xx, yy) && solid[I(xx, yy)] && !(xx === x && yy === y)) { ok = false; break; }
        if (ok) addTree(x, y);
      }
    }
    // điểm sinh quái
    let tries = 0;
    while (Zr.spawns.length < 34 && tries++ < 4000) {
      const x = 8 + Math.floor(rng() * (W - 16)), y = 3 + Math.floor(rng() * (H - 6));
      if (T[I(x, y)] === 2 || solid[I(x, y)]) continue;
      if (Math.hypot(x - ent[0], y - ent[1]) < 12 || Math.hypot(x - bossP[0], y - bossP[1]) < 10) continue;
      if (Zr.spawns.some(s => Math.hypot(s.tx - x, s.ty - y) < 6)) continue;
      const frac = clamp((x - 10) / (W - 22), 0, 0.999);
      const lv = D.r * 4 + Math.min(3, Math.floor(frac * 4));
      const mi = clamp(Math.floor(frac * D.mobs.length + (rng() - 0.5) * 1.2), 0, D.mobs.length - 1);
      Zr.spawns.push({ tx: x, ty: y, x: x * TS + 8, y: y * TS + 8, L: lv, type: D.mobs[mi], n: 2 + Math.floor(rng() * 2) });
    }
    Zr.spawns.push({ x: Zr.bossPos.x, y: Zr.bossPos.y, L: D.r * 4 + 3, type: D.boss, boss: 1, n: 1 });
    // linh thảo
    tries = 0;
    while (Zr.herbs.length < 16 && tries++ < 3000) {
      const x = 6 + Math.floor(rng() * (W - 12)), y = 3 + Math.floor(rng() * (H - 6));
      if (T[I(x, y)] !== 0 || solid[I(x, y)]) continue;
      Zr.herbs.push({ x: x * TS + 8, y: y * TS + 12, id: D.herb, cd: 0 });
    }
  }
  // nước luôn là chướng ngại
  for (let i = 0; i < W * H; i++) if (T[i] === 2) solid[i] = 1;
  // trang trí (không cản đường)
  const dec = D.decor || [];
  for (let i = 0; i < (dec.length && !MD ? W * H * 0.12 : 0); i++) {
    const x = Math.floor(rng() * W), y = Math.floor(rng() * H);
    if (T[I(x, y)] !== 0 || solid[I(x, y)]) continue;
    Zr.decor.push({ x: x * TS + Math.floor(rng() * 12) + 2, y: y * TS + Math.floor(rng() * 12) + 2, k: pick2(rng, dec), v: Math.floor(rng() * 4) });
  }
  if (!MD) bakeGround(Zr, rng);
  ZC[id] = Zr; return Zr;
}
function pick2(rng, a) { return a[Math.floor(rng() * a.length)]; }

function bakeGround(Zr, rng) {
  const { W, H, T, D } = Zr, pal = D.pal;
  const c = document.createElement('canvas'); c.width = W * TS; c.height = H * TS;
  const g = c.getContext('2d');
  const p = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const tile = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : T[y * W + x];
  const nPatch = makeNoise(rng, W * 4, H * 4, 7);
  const waterDepth = (tx, ty) => { let d = 3; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (tile(tx + dx, ty + dy) !== 2 && !(tx + dx < 0 || ty + dy < 0 || tx + dx >= W || ty + dy >= H)) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy))); return d; };
  const plain = !pal.lava && !pal.void && !pal.ice;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const t = T[ty * W + tx], X = tx * TS, Y = ty * TS;
    if (t === 2) {
      const dep = waterDepth(tx, ty);
      const wc = dep >= 3 ? shade(pal.water, pal.lava ? 0.03 : -0.05) : dep === 2 ? pal.water : shade(pal.water, pal.lava ? 0.12 : 0.06);
      p(X, Y, TS, TS, wc);
      for (let i = 0; i < 3; i++) { const wx = X + Math.floor(rng() * 11), wy = Y + Math.floor(rng() * 14); p(wx, wy, 4, 1, shade(wc, pal.lava ? 0.3 : pal.void ? 0.15 : 0.16)); p(wx + 1, wy + 1, 2, 1, shade(wc, -0.1)); }
      if (pal.lava && rng() < 0.4) { const bx = X + 3 + Math.floor(rng() * 9), by = Y + 3 + Math.floor(rng() * 9); p(bx, by, 3, 2, '#ffd060'); p(bx + 1, by, 1, 1, '#fff4c0'); }
      if (pal.void) for (let i = 0; i < 2; i++) p(X + Math.floor(rng() * 16), Y + Math.floor(rng() * 16), 1, 1, rng() < 0.5 ? '#ffffff' : '#a0a0ff');
      if (plain && dep >= 2 && rng() < 0.12) {
        const lx = X + 3 + Math.floor(rng() * 8), ly = Y + 3 + Math.floor(rng() * 8);
        p(lx - 1, ly + 1, 7, 3, shade(pal.water, -0.3)); p(lx, ly, 6, 3, '#3f9a3a'); p(lx - 1, ly + 1, 1, 1, '#3f9a3a'); p(lx + 6, ly + 1, 1, 1, '#3f9a3a');
        p(lx + 2, ly, 2, 1, shade(pal.water, 0.05)); p(lx, ly, 2, 1, '#62bc52');
        if (rng() < 0.4) { p(lx + 3, ly + 1, 2, 1, '#ff9ac0'); p(lx + 3, ly, 1, 1, '#ffd8e8'); }
      }
      continue;
    }
    const base = t === 1 ? pal.path : t === 3 ? pal.plaza : pal.g;
    p(X, Y, TS, TS, base[0]);
    if (t === 0) {
      // mảng cỏ đậm / nhạt theo vùng (khối 4px, có răng cưa) cho nền đỡ lặp ô
      for (let by = 0; by < 4; by++) for (let bx = 0; bx < 4; bx++) {
        const n = nPatch(tx * 4 + bx, ty * 4 + by) + (rng() - 0.5) * 0.08;
        if (n > 0.66) p(X + bx * 4, Y + by * 4, 4, 4, shade(base[0], 0.07));
        else if (n < 0.3) p(X + bx * 4, Y + by * 4, 4, 4, shade(base[0], -0.07));
      }
    }
    for (let i = 0; i < 8; i++) p(X + Math.floor(rng() * TS), Y + Math.floor(rng() * TS), 1 + (rng() < 0.3 ? 1 : 0), 1, base[1 + (rng() < 0.5 ? 0 : 1)]);
    if (t === 0 && rng() < 0.45) {
      const gx = X + Math.floor(rng() * 12), gy = Y + 2 + Math.floor(rng() * 11), dk = shade(pal.g[0], -0.22), lt = shade(pal.g[2], 0.12);
      p(gx, gy, 1, 3, dk); p(gx + 1, gy - 1, 1, 4, pal.g[1]); p(gx + 2, gy + 1, 1, 2, dk); p(gx + 1, gy - 1, 1, 1, lt); p(gx + 3, gy, 1, 3, pal.g[1]); p(gx + 3, gy, 1, 1, lt);
    }
    if (t === 1 && rng() < 0.5) { const sx = X + 2 + Math.floor(rng() * 11), sy = Y + 2 + Math.floor(rng() * 11); p(sx, sy, 2, 1, shade(base[0], 0.2)); p(sx, sy + 1, 2, 1, shade(base[0], -0.25)); }
    if (t === 1 && rng() < 0.3) { const sx = X + 2 + Math.floor(rng() * 12), sy = Y + 2 + Math.floor(rng() * 12); p(sx, sy, 1, 1, shade(base[0], -0.2)); }
    if (t === 3) {
      // gạch đá lát so le, có mép sáng/tối
      for (let r = 0; r < 2; r++) for (let c = -1; c < 2; c++) {
        const sx = X + c * 8 + ((ty * 2 + r) % 2 ? 4 : 0), sy = Y + r * 8, v = shade(base[0], (rng() - 0.5) * 0.08);
        const x0 = Math.max(sx, X), x1 = Math.min(sx + 8, X + TS); if (x1 <= x0) continue;
        p(x0, sy, x1 - x0, 8, v); p(x0, sy, x1 - x0, 1, shade(v, 0.14)); p(x0, sy + 7, x1 - x0, 1, shade(v, -0.22));
        if (sx >= X) p(sx, sy, 1, 7, shade(v, 0.08)); if (sx + 7 < X + TS) p(sx + 7, sy, 1, 8, shade(v, -0.22));
        if (rng() < 0.12) p(x0 + 1 + Math.floor(rng() * Math.max(1, x1 - x0 - 3)), sy + 2 + Math.floor(rng() * 4), 2, 1, '#6e8a52');
        if (rng() < 0.08) { const cx = x0 + 2; p(cx, sy + 3, 2, 1, shade(v, -0.3)); p(cx + 2, sy + 4, 1, 1, shade(v, -0.3)); }
      }
    }
  }
  // viền đường & bờ nước
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const t = T[ty * W + tx], X = tx * TS, Y = ty * TS;
    const nb = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    if (t === 1 || t === 3) {
      nb.forEach(([dx, dy], k) => {
        if (tile(tx + dx, ty + dy) !== 0) return;
        for (let i = 0; i < TS; i++) {
          if (rng() < 0.55) {
            const l = 1 + Math.floor(rng() * 2);
            if (k === 0) p(X + i, Y, 1, l, pal.g[0]); else if (k === 2) p(X + i, Y + TS - l, 1, l, pal.g[0]);
            else if (k === 1) p(X + TS - l, Y + i, l, 1, pal.g[0]); else p(X, Y + i, l, 1, pal.g[0]);
          }
        }
      });
    } else if (t === 2) {
      const shore = pal.lava ? '#ffc040' : pal.void ? '#6a5ad8' : pal.ice ? '#e8f8ff' : shade(pal.water, 0.35);
      const rim = pal.lava ? '#3a1a10' : pal.void ? '#000000' : shade(pal.g[0], -0.4);
      nb.forEach(([dx, dy], k) => {
        if (tile(tx + dx, ty + dy) === 2) return;
        if (k === 0) { p(X, Y, TS, 2, rim); p(X, Y + 2, TS, 1, shore); }
        else if (k === 2) { p(X, Y + TS - 1, TS, 1, rim); p(X, Y + TS - 2, TS, 1, shore); }
        else if (k === 1) { p(X + TS - 1, Y, 1, TS, rim); p(X + TS - 2, Y, 1, TS, shore); }
        else { p(X, Y, 1, TS, rim); p(X + 1, Y, 1, TS, shore); }
      });
    }
  }
  // trang trí
  for (const d of Zr.decor) {
    const { x, y, v } = d;
    switch (d.k) {
      case 'flower': { const fc = ['#ffffff', '#ffd23a', '#ff7ab0', '#9ad0ff'][v]; p(x, y + 1, 1, 2, '#2a6a2a'); p(x - 1, y, 3, 1, fc); p(x, y - 1, 1, 3, fc); p(x, y, 1, 1, '#ffe080'); break; }
      case 'tuft': p(x, y, 1, 3, pal.g[1]); p(x + 1, y - 1, 1, 4, shade(pal.g[0], -0.2)); p(x + 2, y + 1, 1, 2, pal.g[1]); break;
      case 'rock': { const rc = pal.ice ? '#a8b8c8' : pal.void ? '#4a4a6a' : '#8a8a84'; p(x, y, 5, 3, shade(rc, -0.3)); p(x, y, 4, 2, rc); p(x + 1, y, 2, 1, shade(rc, 0.3)); break; }
      case 'mushroom': p(x + 1, y + 1, 1, 2, '#f0e8d0'); p(x, y, 3, 1, '#d83a2a'); p(x + 1, y - 1, 1, 1, '#d83a2a'); break;
      case 'pmush': p(x + 1, y + 1, 1, 2, '#c0b0d0'); p(x, y, 3, 1, '#a040d0'); p(x + 1, y - 1, 1, 1, '#d070ff'); break;
      case 'crack': p(x, y, 3, 1, '#2a120a'); p(x + 2, y + 1, 3, 1, '#2a120a'); p(x + 1, y, 1, 1, '#ff7a20'); p(x + 3, y + 1, 1, 1, '#ffb040'); break;
      case 'bone': p(x, y, 5, 1, '#e8e0d0'); p(x - 1, y - 1, 1, 3, '#e8e0d0'); p(x + 5, y - 1, 1, 3, '#e8e0d0'); break;
      case 'icec': p(x + 1, y - 3, 1, 4, '#c8f0ff'); p(x, y - 1, 1, 2, '#9ad8ff'); p(x + 2, y - 2, 1, 3, '#e8fbff'); break;
      case 'snowm': p(x, y, 6, 2, '#ffffff'); p(x + 1, y - 1, 4, 1, '#ffffff'); p(x, y + 2, 6, 1, '#c8d8e8'); break;
      case 'star': p(x, y, 1, 1, '#ffffff'); if (v < 2) { p(x - 1, y, 3, 1, '#a0a0ff'); p(x, y - 1, 1, 3, '#a0a0ff'); p(x, y, 1, 1, '#fff'); } break;
    }
  }
  Zr.ground = c;
  // bản đồ nhỏ
  const m = document.createElement('canvas'); m.width = W; m.height = H; const mg = m.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = T[y * W + x];
    mg.fillStyle = Zr.solid[y * W + x] && t !== 2 ? shade(pal.g[0], -0.45) : t === 2 ? pal.water : t === 1 ? pal.path[0] : t === 3 ? pal.plaza[0] : pal.g[0];
    mg.fillRect(x, y, 1, 1);
  }
  for (const h of Zr.houses) { if (SMALL[h.kind]) continue; const [hw] = houseSize(h.kind), w = Math.max(2, Math.round(hw / TS) - 1); mg.fillStyle = h.roof; mg.fillRect(Math.round(h.x / TS + 2 - w / 2), h.y / TS + 1, w, 3); }
  Zr.mini = m;
}

function solidAt(px, py) {
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
  if (tx < 0 || ty < 0 || tx >= Z.W || ty >= Z.H) return true;
  return Z.solid[ty * Z.W + tx] === 1;
}
function blocked(x, y, r) {
  const ry = r * 0.6;
  return solidAt(x - r, y - ry) || solidAt(x + r, y - ry) || solidAt(x - r, y + ry) || solidAt(x + r, y + ry);
}
function moveEnt(e, dx, dy) {
  let moved = false;
  const r = e.cr || 5, stuck = blocked(e.x, e.y, r); // đang kẹt trong vật cản thì cho đi tự do để thoát ra
  if (dx && (stuck || !blocked(e.x + dx, e.y, r))) { e.x = clamp(e.x + dx, 8, Z.W * TS - 8); moved = true; }
  if (dy && (stuck || !blocked(e.x, e.y + dy, r))) { e.y = clamp(e.y + dy, 8, Z.H * TS - 8); moved = true; }
  return moved;
}
