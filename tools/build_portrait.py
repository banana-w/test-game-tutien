"""Gom bộ ghép chân dung (res/portrait, ảnh 160x205 cùng khung) vào một atlas.
Ra: assets/portrait.webp + js/portraitdata.js
  PORTRAIT = { W:160, H:205, p: { '<tên>': [sx,sy,w,h,dx,dy] } }
Chạy: python tools/build_portrait.py"""
from PIL import Image
import json, os
import numpy as np
SRC = os.path.join(os.path.dirname(__file__), '../../hinhanh/unpacked/res/portrait/')
TIERS = ['pham', 'linh', 'tien']; ELS = ['kim', 'moc', 'thuy', 'hoa', 'tho']; WEPS = ['kiem', 'dao', 'truong', 'cung', 'quyen']
names = []
for g in 'mf':
    names += [f'{g}_hair_{i}' for i in range(10, 21)]
    names += [f'{g}_outfit_robe_{t}_{e}' for t in TIERS for e in ELS] + [f'{g}_outfit_rag_robe']
    names += [f'{g}_hat_quan_{t}_{e}' for t in TIERS for e in ELS]
    names += [f'{g}_weapon_{w}_{t}' for w in WEPS for t in TIERS]
parts = []
for n in names:
    im = Image.open(SRC + n + '.png').convert('RGBA'); bb = im.getbbox()
    parts.append((n, im.crop(bb), bb[0], bb[1]))
# xếp kệ, rộng 1024
order = sorted(parts, key=lambda p: -p[1].height); W = 1024; x = y = rowh = 0; pos = {}
for n, im, dx, dy in order:
    if x + im.width > W: x = 0; y += rowh + 1; rowh = 0
    pos[n] = (x, y, im.width, im.height, dx, dy); x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh))
for n, im, dx, dy in parts: atlas.paste(im, pos[n][:2])
out = os.path.join(os.path.dirname(__file__), '..')
atlas.save(out + '/assets/portrait.webp', lossless=True, method=6)
# màu chủ đạo mỗi bộ phận (để tô nhân vật trên bản đồ khớp chân dung)
def dom(im, lo=45):
    a = np.array(im).reshape(-1, 4); a = a[a[:, 3] > 200][:, :3].astype(int)
    lum = a @ [299, 587, 114] // 1000; a = a[(lum > lo) & (lum < 235)]
    if not len(a): return '#808080'
    q = a // 24; key = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]; keys, cnt = np.unique(key, return_counts=True)
    return '#%02x%02x%02x' % tuple(a[key == keys[cnt.argmax()]].mean(0).astype(int))
col = {n: dom(im, 20 if '_hair_' in n else 45) for n, im, dx, dy in parts}
col.update({'m_hair_20': '#e8b23a', 'f_hair_20': '#e8b23a'})  # tóc vàng: cụm tối nhất lấn át màu vàng
open(out + '/js/portraitdata.js', 'w').write('const PORTRAIT = ' + json.dumps({'W': 160, 'H': 205, 'p': pos, 'c': col}, separators=(',', ':')) + ';\n')
print(len(parts), atlas.size, os.path.getsize(out + '/assets/portrait.webp'))
