"""Đảo 2220: nền có sẵn (c_*.png / _maps/2220_full.png), đồ vật nằm rời trong o_0.png.
Tìm vị trí từng đồ vật bằng cách dò khớp với ảnh mẫu dp-van-khe@2x.webp rồi dựng lại lớp đồ vật."""
import os
from collections import deque

import numpy as np
from PIL import Image


def components(alpha, min_px=30):
    H, W = alpha.shape
    lab = np.zeros((H, W), np.int32)
    out, n = [], 0
    for y0 in range(H):
        for x0 in range(W):
            if not alpha[y0, x0] or lab[y0, x0]:
                continue
            n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; pts = []
            while q:
                y, x = q.popleft(); pts.append((y, x))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        yy, xx = y + dy, x + dx
                        if 0 <= yy < H and 0 <= xx < W and alpha[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = n; q.append((yy, xx))
            if len(pts) >= min_px:
                ys, xs = zip(*pts)
                out.append((n, min(xs), min(ys), max(xs) + 1, max(ys) + 1))
    return lab, out


def corr(a, b, shape):
    """tương quan chéo hợp lệ: out[u,v] = sum a[u+i, v+j] * b[i, j]"""
    fa = np.fft.rfft2(a, shape)
    fb = np.fft.rfft2(b[::-1, ::-1], shape)
    return np.fft.irfft2(fa * fb, shape)


def build(src):
    ground = Image.open(os.path.join(src, '_maps', '2220_full.png')).convert('RGBA')
    ref = np.asarray(Image.open(os.path.join(src, '..', 'dp-van-khe@2x.webp')).convert('RGB'), np.float64)
    atlas = Image.open(os.path.join(src, '2220', 'o_0.png')).convert('RGBA')
    A = np.asarray(atlas)
    lab, comps = components(A[..., 3] > 8)
    H, W = ref.shape[:2]
    shape = (H + 300, W + 300)
    I2 = (ref ** 2).sum(2)
    fI = [np.fft.rfft2(ref[..., c], shape) for c in range(3)]
    fI2 = np.fft.rfft2(I2, shape)
    cands = []
    for n, x0, y0, x1, y1 in comps:
        m = (lab[y0:y1, x0:x1] == n).astype(np.float64)
        T = A[y0:y1, x0:x1, :3].astype(np.float64)
        h, w = m.shape
        area = m.sum()
        mf = np.fft.rfft2(m[::-1, ::-1], shape)
        s1 = np.fft.irfft2(fI2 * mf, shape)
        s2 = sum(np.fft.irfft2(fI[c] * np.fft.rfft2((m * T[..., c])[::-1, ::-1], shape), shape) for c in range(3))
        s3 = (m[..., None] * T ** 2).sum()
        ssd = (s1 - 2 * s2 + s3) / area / 3
        # chỉ số hợp lệ: góc trên-trái tại (v - h + 1, u - w + 1)
        valid = ssd[h - 1:H, w - 1:W]
        thr = 260 if area > 400 else 180
        flat = valid.ravel()
        idx = np.argpartition(flat, min(400, flat.size - 1))[:400]
        for i in idx:
            v = flat[i]
            if v < thr:
                yy, xx = divmod(int(i), valid.shape[1])
                cands.append((v / (1 + area / 2000), v, n, xx, yy, w, h, area))
    cands.sort()
    taken = []
    occ = np.zeros((H, W), bool)
    for _, v, n, x, y, w, h, area in cands:
        m = lab_mask(lab, comps, n)
        reg = occ[y:y + h, x:x + w]
        if (reg & m).sum() > 0.25 * m.sum():
            continue
        occ[y:y + h, x:x + w] |= m
        taken.append((n, x, y))
    top = Image.new('RGBA', ground.size, (0, 0, 0, 0))
    for n, x, y in sorted(taken, key=lambda t: t[2] + comp_box(comps, t[0])[3] - comp_box(comps, t[0])[1]):
        bx0, by0, bx1, by1 = comp_box(comps, n)
        piece = atlas.crop((bx0, by0, bx1, by1))
        pm = (lab[by0:by1, bx0:bx1] == n)
        arr = np.asarray(piece).copy(); arr[..., 3] = np.where(pm, arr[..., 3], 0)
        top.alpha_composite(Image.fromarray(arr, 'RGBA'), (x, y))
    print(f'đảo: {len(comps)} mẫu đồ vật, đặt {len(taken)} cái')
    return ground, top


def comp_box(comps, n):
    for c in comps:
        if c[0] == n:
            return c[1:]


def lab_mask(lab, comps, n):
    x0, y0, x1, y1 = comp_box(comps, n)
    return lab[y0:y1, x0:x1] == n


def outside(ground, TS=16):
    """ô ngoài mặt đảo: trời, mây, vách đá — loang từ mép bản đồ qua các ô có màu như vậy."""
    g = np.asarray(ground.convert('RGB')).astype(int)
    r, gg, b = g[..., 0], g[..., 1], g[..., 2]
    sky = (b > r + 25)
    cloud = (r > 200) & (b >= r - 4) & (gg >= r - 8)
    cliff = (r - b > 38) & (gg < r - 8)
    cand = sky | cloud | cliff
    H, W = g.shape[0] // TS, g.shape[1] // TS
    tile = cand[:H * TS, :W * TS].reshape(H, TS, W, TS).mean((1, 3)) > 0.45
    out = np.zeros((H, W), np.uint8)
    q = deque([(y, x) for y in range(H) for x in range(W) if (y in (0, H - 1) or x in (0, W - 1)) and tile[y, x]])
    for y, x in q:
        out[y, x] = 1
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and tile[yy, xx] and not out[yy, xx]:
                out[yy, xx] = 1; q.append((yy, xx))
    return out
