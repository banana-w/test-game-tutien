"""Chuyển bản đồ vẽ sẵn (hinhanh/unpacked) thành dữ liệu cho game.

Mỗi bản đồ ra:
  assets/maps/<key>/ground.png  nền (ghép từ g_*.png)
  assets/maps/<key>/obj.png     các mảnh đồ vật (từ lớp t_*.png) xếp vào một tấm
  assets/maps/<key>/mini.png    bản đồ nhỏ
  assets/maps/<key>.js          MAPDATA[key] = { W, H, solid, pieces }

Đồ vật được cắt theo "chân": mỗi điểm ảnh thuộc về đáy của dải điểm ảnh liền nhau
theo chiều dọc chứa nó, gom theo băng 16px tính từ chân -> game vẽ từng mảnh xen kẽ
với nhân vật theo chiều sâu (y = chân). Ô bị chặn = nước/trời (màu xanh nền) hoặc
chân đồ vật cao (gốc cây, chân nhà).

Dùng: python tools/build_maps.py   (chạy trong thư mục tu-tien)
"""
import base64
import json
import os
import re
import sys

import numpy as np
from PIL import Image

SRC = os.path.join('..', 'hinhanh', 'unpacked')
OUT = os.path.join('assets', 'maps')
TS = 16
BAND = 16


def stitch(folder, prefix):
    tiles = {}
    for n in os.listdir(folder):
        m = re.fullmatch(prefix + r'_(\d+)_(\d+)\.png', n)
        if m:
            tiles[(int(m.group(1)), int(m.group(2)))] = Image.open(os.path.join(folder, n)).convert('RGBA')
    if not tiles:
        return None
    cols = max(k[0] for k in tiles) + 1
    rows = max(k[1] for k in tiles) + 1
    # a = hàng hay cột? ảnh mini quyết định, nhưng các bản đồ hiện có đều là (hàng, cột) -> thử cả hai, chọn khớp mini
    def build(a_is_x):
        cw, rh = {}, {}
        for (a, b), im in tiles.items():
            x, y = (a, b) if a_is_x else (b, a)
            cw[x] = max(cw.get(x, 0), im.width); rh[y] = max(rh.get(y, 0), im.height)
        xs = np.cumsum([0] + [cw[i] for i in range(len(cw))]); ys = np.cumsum([0] + [rh[i] for i in range(len(rh))])
        out = Image.new('RGBA', (int(xs[-1]), int(ys[-1])), (0, 0, 0, 0))
        for (a, b), im in tiles.items():
            x, y = (a, b) if a_is_x else (b, a)
            out.paste(im, (int(xs[x]), int(ys[y])))
        return out
    return build


def pick_order(folder):
    b = stitch(folder, 'g')
    mini_p = os.path.join(folder, 'mini.png')
    cands = [b(True), b(False)]
    if not os.path.exists(mini_p):
        return True
    mini = Image.open(mini_p).convert('RGB')
    best, bi = 1e18, True
    for i, c in enumerate(cands):
        if c.size[0] * mini.size[1] != c.size[1] * mini.size[0]:
            continue
        s = np.abs(np.asarray(c.convert('RGB').resize(mini.size, Image.BILINEAR), float) - np.asarray(mini, float)).mean()
        if s < best:
            best, bi = s, (i == 0)
    return bi


def bases(alpha, gap=3):
    """chân của dải dọc chứa mỗi điểm ảnh (lấp khe hở <= gap px)."""
    H, W = alpha.shape
    filled = alpha.copy()
    for k in range(1, gap + 1):  # lấp khe nhỏ theo chiều dọc
        up = np.zeros_like(alpha); up[:-k] = alpha[k:]
        dn = np.zeros_like(alpha); dn[k:] = alpha[:-k]
        filled |= up & dn
    base = np.full((H, W), -1, np.int32)
    runlen = np.zeros((H, W), np.int32)
    cur = np.full(W, -1, np.int32)
    for y in range(H - 1, -1, -1):
        on = filled[y]
        start = on & (cur < 0)
        cur = np.where(on, np.where(cur < 0, y, cur), -1)
        base[y] = cur
    # độ dài dải: đếm từ trên xuống
    top = np.full(W, -1, np.int32)
    tops = np.full((H, W), -1, np.int32)
    for y in range(H):
        on = filled[y]
        top = np.where(on, np.where(top < 0, y, top), -1)
        tops[y] = top
    runlen = np.where(base >= 0, base - tops + 1, 0)
    base[~alpha] = -1
    return base, runlen


def water_mask(rgb):
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    return (b > r + 40) & (b >= g - 12)


def pack(pieces):
    """xếp mảnh theo kệ; trả về (W, H, vị trí)"""
    order = sorted(range(len(pieces)), key=lambda i: -pieces[i].size[1])
    AW = 2048
    x = y = rowh = 0
    pos = [None] * len(pieces)
    for i in order:
        w, h = pieces[i].size
        if x + w > AW:
            x = 0; y += rowh + 1; rowh = 0
        pos[i] = (x, y); x += w + 1; rowh = max(rowh, h)
    return AW, y + rowh, pos


def build_map(key, ground, top, mini=None, extra_solid=None):
    os.makedirs(os.path.join(OUT, key), exist_ok=True)
    Wp, Hp = ground.size
    W, H = Wp // TS, Hp // TS
    g = np.asarray(ground.convert('RGBA'))
    t = np.asarray(top) if top is not None else np.zeros((Hp, Wp, 4), np.uint8)
    alpha = t[..., 3] > 8
    base, runlen = bases(alpha)
    # ---- mảnh đồ vật: gom theo băng chân, tách theo cụm cột liền nhau
    pieces, meta = [], []
    band = np.where(base >= 0, base // BAND, -1)
    for bnd in range(0, Hp // BAND + 1):
        m = band == bnd
        if not m.any():
            continue
        cols = np.where(m.any(0))[0]
        # cụm cột liền nhau (cho phép hở 2px)
        groups, s = [], cols[0]
        for a, b in zip(cols[:-1], cols[1:]):
            if b - a > 3:
                groups.append((s, a)); s = b
        groups.append((s, cols[-1]))
        for x0, x1 in groups:
            sub = m[:, x0:x1 + 1]
            rows = np.where(sub.any(1))[0]
            y0, y1 = rows[0], rows[-1]
            crop = t[y0:y1 + 1, x0:x1 + 1].copy()
            crop[..., 3] = np.where(sub[y0:y1 + 1], crop[..., 3], 0)
            if (crop[..., 3] > 0).sum() < 6:
                continue
            by = int(base[y0:y1 + 1, x0:x1 + 1][sub[y0:y1 + 1]].max())
            pieces.append(Image.fromarray(crop, 'RGBA'))
            meta.append((int(x0), int(y0), by))
    AW, AH, pos = pack(pieces)
    atlas = Image.new('RGBA', (AW, max(1, AH)), (0, 0, 0, 0))
    for im, p in zip(pieces, pos):
        atlas.paste(im, p)
    atlas.save(os.path.join(OUT, key, 'obj.png'), optimize=True)
    plist = [[p[0], p[1], im.size[0], im.size[1], m[0], m[1], m[2]] for im, p, m in zip(pieces, pos, meta)]
    # ---- ô bị chặn
    wat = water_mask(g[..., :3]) & (g[..., 3] > 0)
    if g.shape[2] == 4:
        wat |= g[..., 3] == 0
    foot = np.zeros((Hp, Wp), bool)
    ys, xs = np.nonzero((base >= 0) & (runlen >= 12))
    near = base[ys, xs] - ys <= 5
    foot[ys[near], xs[near]] = True
    solid = np.zeros((H, W), np.uint8)
    for ty in range(H):
        for tx in range(W):
            sl = (slice(ty * TS, ty * TS + TS), slice(tx * TS, tx * TS + TS))
            if wat[sl].mean() > 0.5 or foot[sl].sum() >= 14:
                solid[ty, tx] = 1
    solid[0, :] = solid[-1, :] = 1; solid[:, 0] = solid[:, -1] = 1
    if extra_solid is not None:
        solid |= extra_solid
    water = np.zeros((H, W), np.uint8)
    for ty in range(H):
        for tx in range(W):
            if wat[ty * TS:ty * TS + TS, tx * TS:tx * TS + TS].mean() > 0.5:
                water[ty, tx] = 1
    ground.convert('RGBA').save(os.path.join(OUT, key, 'ground.png'), optimize=True)
    (mini or ground.convert('RGB').resize((W * 2, H * 2), Image.BILINEAR)).save(os.path.join(OUT, key, 'mini.png'))
    data = {'W': W, 'H': H,
            'solid': base64.b64encode(np.packbits(solid.ravel()).tobytes()).decode(),
            'water': base64.b64encode(np.packbits(water.ravel()).tobytes()).decode(),
            'pieces': plist}
    with open(os.path.join(OUT, key + '.js'), 'w', encoding='utf-8') as f:
        f.write('(window.MAPDATA = window.MAPDATA || {})[%s] = %s;\n' % (json.dumps(key), json.dumps(data, separators=(',', ':'))))
    print(f'{key}: {W}x{H} ô, {len(pieces)} mảnh, atlas {AW}x{AH}, chặn {solid.mean():.0%}')


def tiled(folder):
    a_is_x = pick_order(folder)
    g = stitch(folder, 'g')(a_is_x)
    tb = stitch(folder, 't')
    t = tb(a_is_x) if tb else None
    if t is not None and t.size != g.size:
        t2 = Image.new('RGBA', g.size, (0, 0, 0, 0)); t2.paste(t, (0, 0)); t = t2
    mini = Image.open(os.path.join(folder, 'mini.png')).convert('RGB') if os.path.exists(os.path.join(folder, 'mini.png')) else None
    return g, t, mini


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    want = sys.argv[1:] or ['16', '25', '5']
    for k in want:
        if k == '2220':
            import island_objects
            g, t = island_objects.build(SRC)
            build_map('map2220', g, t, extra_solid=island_objects.outside(g))
            continue
        g, t, mini = tiled(os.path.join(SRC, k))
        build_map('map' + k, g, t, mini)
