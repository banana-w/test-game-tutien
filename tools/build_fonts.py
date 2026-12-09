"""Cắt chữ số chí mạng (res/critfont/crit_sheet*.png) -> assets/fx/*.png + js/critfont.js

Mỗi tấm: hàng chữ số đầu tiên (0-9) + một hình hiệu ứng nổ lớn nhất (trừ chữ số).
Dùng: python tools/build_fonts.py   (trong thư mục tu-tien)
"""
import json
import os
import shutil
from collections import deque

import numpy as np
from PIL import Image

SRC = os.path.join('..', 'hinhanh', 'unpacked', 'res', 'critfont')
OUT = os.path.join('assets', 'fx')
SHEETS = {'do': 'crit_sheet', 'kim': 'crit_sheet_hoang_kim', 'thuy': 'crit_sheet_bang_phach', 'loi': 'crit_sheet_loi_dinh',
          'muc': 'crit_sheet_mac_but', 'hoa': 'crit_sheet_phuong_hoang', 'moc': 'crit_sheet_van_kiem'}


# chọn tay hình nổ cho các tấm mà cách tự dò lấy nhầm
HIT = {'do': [186, 8, 46, 36], 'thuy': [2, 92, 88, 38], 'muc': [28, 100, 34, 34]}


def runs(v):
    out, s = [], None
    for i, on in enumerate(list(v) + [False]):
        if on and s is None: s = i
        if not on and s is not None: out.append((s, i)); s = None
    return out


def comps(mask, grow=2):
    H, W = mask.shape
    g = mask.copy()
    for _ in range(grow):  # nới để gom các tia rời
        g = g | np.roll(g, 1, 0) | np.roll(g, -1, 0) | np.roll(g, 1, 1) | np.roll(g, -1, 1)
    lab = np.zeros((H, W), np.int32); n = 0; boxes = []
    for y0 in range(H):
        for x0 in range(W):
            if not g[y0, x0] or lab[y0, x0]: continue
            n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; xs = [x0]; ys = [y0]
            while q:
                y, x = q.popleft()
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < H and 0 <= xx < W and g[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n; q.append((yy, xx)); xs.append(xx); ys.append(yy)
            m = (lab == n) & mask
            if m.sum() > 20:
                yy, xx = np.nonzero(m)
                boxes.append((int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1, int(m.sum())))
    return boxes


def main():
    os.makedirs(OUT, exist_ok=True)
    data = {}
    for key, name in SHEETS.items():
        im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
        a = np.asarray(im)[..., 3] > 20
        bands = runs(a[:, :120].any(1))
        glyphs = []
        for y0, y1 in bands:
            for x0, x1 in runs(a[y0:y1, :(172 if key == 'do' else 206)].any(0)):
                if x1 - x0 > 40: continue
                ys = np.nonzero(a[y0:y1, x0:x1].any(1))[0]
                glyphs.append([x0, y0 + int(ys.min()), x1 - x0, int(ys.max() - ys.min()) + 1])
            if len(glyphs) >= 10: break
        # chữ số dính nhau (vd "89") -> chia đều theo độ rộng trung bình
        med = float(np.median([g[2] for g in glyphs]))
        split = []
        for g in glyphs:
            k = max(1, round(g[2] / med)) if g[2] > med * 1.6 else 1
            for i in range(k):
                split.append([g[0] + round(i * g[2] / k), g[1], round((i + 1) * g[2] / k) - round(i * g[2] / k), g[3]])
        glyphs = split[:10]
        dig_bottom = max(g[1] + g[3] for g in glyphs)
        dig_mask = np.zeros_like(a)
        for y0, y1 in bands[:3]:
            dig_mask[y0:y1, :200] = True
        fx = [b for b in comps(a & ~dig_mask) if (b[2] - b[0]) < 120]
        fx.sort(key=lambda b: -(b[4]))
        hit = list(fx[0][:4]) if fx else None
        if hit: hit = [hit[0], hit[1], hit[2] - hit[0], hit[3] - hit[1]]
        hit = HIT.get(key, hit)
        shutil.copy(os.path.join(SRC, name + '.png'), os.path.join(OUT, key + '.png'))
        data[key] = {'d': glyphs, 'hit': hit}
        print(key, len(glyphs), 'chữ số, cao', max(g[3] for g in glyphs), 'hiệu ứng', hit)
    with open(os.path.join('js', 'critfont.js'), 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// tạo bởi tools/build_fonts.py — vị trí chữ số 0-9 và hình nổ trong assets/fx/<key>.png\nconst CRITFONT = " + json.dumps(data, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    main()
