'use strict';
// ================= BẢN ĐỒ VẼ SẴN (assets/maps) =================
// Dữ liệu do tools/build_maps.py tạo: MAPDATA[key] = { W, H, solid, water, pieces }.
// pieces: [sx, sy, w, h, dx, dy, chân] — mảnh đồ vật cắt từ obj.png, vẽ xen kẽ với nhân vật theo y = chân.
const MAPIMG = {};
function mapImages(key) {
  if (MAPIMG[key]) return MAPIMG[key];
  const ld = n => { const im = new Image(); im.src = `assets/maps/${key}/${n}.png`; return im; };
  return (MAPIMG[key] = { ground: ld('ground'), obj: ld('obj'), mini: ld('mini') });
}
// nạp sẵn ảnh của mọi vùng dùng bản đồ vẽ sẵn
for (const z of ZONES) if (z.img) mapImages(z.img);

function unpackBits(b64, n) {
  const bin = atob(b64), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  return out;
}

function buildImageZone(Zr, rng, MD, k) {
  const { W, H, T, solid, D } = Zr, { I, inB } = k;
  const sol = unpackBits(MD.solid, W * H), wat = unpackBits(MD.water, W * H);
  for (let i = 0; i < W * H; i++) { solid[i] = sol[i]; if (wat[i]) T[i] = 2; }
  const imgs = mapImages(D.img);
  Zr.ground = imgs.ground; Zr.mini = imgs.mini; Zr.objImg = imgs.obj;
  Zr.pieces = MD.pieces.map(p => ({ sx: p[0], sy: p[1], w: p[2], h: p[3], x: p[4], y: p[5], b: p[6] }));
  // ô đi được gần nhất với ô (x, y)
  const free = (x, y) => {
    for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const a = x + dx, b = y + dy;
      if (inB(a, b) && !solid[I(a, b)]) return [a, b];
    }
    return [x, y];
  };
  const clear = (x, y, r) => { for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (inB(a, b) && T[I(a, b)] !== 2) solid[I(a, b)] = 0; };
  const px = t => ({ x: t[0] * TS + 8, y: t[1] * TS + 8 });
  if (D.safe) {
    const pt = D.portal; clear(pt[0], pt[1], 1);
    Zr.portals.push(Object.assign(px(pt), { kind: 'tele', label: 'Truyền Tống Trận' }));
    if (D.spawn) Zr.spawnPt = px(free(...D.spawn));
    for (const id in D.npc || {}) { const t = free(...D.npc[id]); Zr.npcs.push(Object.assign({ id, x: t[0] * TS + 8, y: t[1] * TS + 12 }, NPCDEF[id])); }
    return;
  }
  // ===== bãi săn: cửa vào, hang boss, quái rải theo khoảng cách đi bộ từ cửa vào
  const ent = free(...D.entry), bossT = free(...D.bossAt);
  clear(bossT[0], bossT[1], 1);
  Zr.portals.push(Object.assign(px(ent), { kind: 'home', label: 'Về Vân Thủy Thôn' }));
  const e2 = free(ent[0] + (D.entryDir ? D.entryDir[0] : 2), ent[1] + (D.entryDir ? D.entryDir[1] : 0));
  Zr.entry = px(e2); Zr.bossPos = px(bossT);
  const dist = new Int32Array(W * H).fill(-1), q = [ent]; dist[I(...ent)] = 0;
  for (let h = 0; h < q.length; h++) {
    const [x, y] = q[h];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy;
      if (!inB(a, b) || solid[I(a, b)] || dist[I(a, b)] >= 0) continue;
      dist[I(a, b)] = dist[I(x, y)] + 1; q.push([a, b]);
    }
  }
  const far = Math.max(1, dist[I(...bossT)] > 0 ? dist[I(...bossT)] : Math.max(...dist));
  const reach = q.filter(([x, y]) => dist[I(x, y)] > 10);
  let tries = 0;
  while (Zr.spawns.length < 34 && tries++ < 6000) {
    const [x, y] = reach[Math.floor(rng() * reach.length)];
    if (Math.hypot(x - bossT[0], y - bossT[1]) < 10) continue;
    if (Zr.spawns.some(s => Math.hypot(s.tx - x, s.ty - y) < 6)) continue;
    const frac = clamp(dist[I(x, y)] / far, 0, 0.999);
    const lv = D.r * 4 + Math.min(3, Math.floor(frac * 4));
    const mi = clamp(Math.floor(frac * D.mobs.length + (rng() - 0.5) * 1.2), 0, D.mobs.length - 1);
    Zr.spawns.push({ tx: x, ty: y, x: x * TS + 8, y: y * TS + 8, L: lv, type: D.mobs[mi], n: 2 + Math.floor(rng() * 2) });
  }
  Zr.spawns.push({ x: Zr.bossPos.x, y: Zr.bossPos.y, L: D.r * 4 + 3, type: D.boss, boss: 1, n: 1 });
  tries = 0;
  while (Zr.herbs.length < 16 && tries++ < 3000) {
    const [x, y] = reach[Math.floor(rng() * reach.length)];
    if (Zr.herbs.some(h => Math.hypot(h.x - x * TS, h.y - y * TS) < 64)) continue;
    Zr.herbs.push({ x: x * TS + 8, y: y * TS + 12, id: D.herb, cd: 0 });
  }
}

function drawPiece(p) { if (Z.objImg.complete) ctx.drawImage(Z.objImg, p.sx, p.sy, p.w, p.h, p.x, p.y, p.w, p.h); }
