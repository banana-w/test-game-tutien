"""Cắt khung các sheet FX chiêu thức (res/fx/pfx_*.png) vào một atlas.
Ra: assets/fx/skill.webp (chiêu), assets/fx/realm.webp (cảnh giới) + js/skillfx.js
  SKFX = { '<khóa>': { a: atlas (0 chiêu, 1 cảnh giới), w, h, f: [[sx,sy,w,h,dx,dy], ...] } }  (dx,dy: vị trí khung trong ô w×h, ô neo ở giữa)
Lưới mỗi sheet được dò tự động: chia cột/hàng sao cho mọi đường chia rơi vào dải trong suốt.
Chạy: python tools/build_skillfx.py [--check]"""
import sys, os, json
import numpy as np
from PIL import Image
SRC = os.path.join(os.path.dirname(__file__), '../../hinhanh/unpacked/res/fx/')
OUT = os.path.join(os.path.dirname(__file__), '..')
# khóa: (file, số khung tối đa dùng hoặc None, cols, rows) — cols/rows None = tự dò
SHEETS = {  # khóa: (file, cols, rows) — đã soát bằng mắt; 'cc' = biến thể rời, cắt theo cụm điểm ảnh
    # Kim · Kiếm
    'kimlong':  ('pfx_set_kim_long_c', 2, 5),     # kim long uốn lượn
    'kimkhi':   ('pfx_set_kim_khi_l', 1, 6),      # kim khí tóe
    'kimho':    ('pfx_set_kim_ho_c', 13, 1),      # kim hộ (vòng hộ thể)
    'dien':     ('pfx_kiem2_vung_dien_c', 'cc', 0),  # tia sét
    'kiemvung': ('pfx_kiem2_vung_c', 4, 6),       # kiếm trận
    # Hỏa · Đao
    'hoacot':   ('pfx_phuongvu_cot_c', 5, 1),   # cột lửa
    'hoatran':  ('pfx_phuongvu_tran_l', 1, 15),   # trận phượng hoa
    'hoathe':   ('pfx_set_hoa_the_5_c', 1, 20),   # hỏa thể bốc
    # Thủy · Trượng
    'xoay':     ('pfx_kiem2_vung_2_c', 4, 6),     # xoáy nước
    'bangdong': ('pfx_set_bang_dong_c', 18, 1),   # đóng băng
    'bangvo':   ('pfx_set_bang_vo_c', 2, 4),      # băng vỡ
    'bangvu':   ('pfx_set_bang_vu_l', 12, 1),     # mảnh băng (biến thể)
    # Mộc · Cung
    'mamtrung': ('pfx_truong_mam_trung_c', 7, 2), # mầm nổ trúng
    'mamheo':   ('pfx_truong_mam_heo_c', 6, 3),   # cỏ độc héo
    'mammoc':   ('pfx_truong_mam_moc_c', 16, 1),  # dây mầm mọc
    'mamgiot':  ('pfx_truong_mam_giot_c', 1, 10), # giọt linh mộc
    # Thổ · Quyền
    'khoi':     ('pfx_luot_khoi_c', 1, 9),        # bụi lướt
    'vet':      ('pfx_luot_vet_c', 1, 7),         # vệt lướt
    'dat':      ('pfx_aura_nl_dat_c', 1, 24),     # xoáy địa khí
}
# hào quang / cánh theo cảnh giới -> assets/fx/realm.webp; 'keep' giữ ô trống để chỉ số khung = hàng*cột (cánh chia hướng theo hàng)
REALM = {
    'kimdan':   ('ketdan_dan_0_32_c', 32, 1),       # viên kim đan xoay
    'danvong':  ('ketdan_dan_1_l', 32, 1),          # vòng kết đan
    'htvong':   ('aura_han_tinh_vong', 20, 1),      # vương miện hàn tinh
    'htluan':   ('aura_han_tinh_luan', 13, 1),      # luân hàn tinh dưới chân
    'ttrim':    ('aura_tu_tieu_rim', 8, 8, 'keep'), # vòng tử tiêu: hàng 0-1 cung trên, 2-3 cung dưới
    'ttdat':    ('aura_tu_tieu_ground', 6, 2),      # sét tử tiêu bò dưới đất
    'ttpeak':   ('aura_tu_tieu_peak', 8, 3),        # vòng sét bùng
    'thien_b':  ('wings_thien_duc_back', 12, 8, 'keep'),  # cánh: hàng 0-1 xuống, 2-3 / 4-5 hai bên, 6-7 lên
    'thien_f':  ('wings_thien_duc_front', 12, 8, 'keep'),
    'thien_h':  ('wings_thien_duc_halo', 12, 2),
    'loi_b':    ('wings_loi_duc_back', 12, 8, 'keep'),
    'loi_f':    ('wings_loi_duc_front', 12, 8, 'keep'),
    'loi_h':    ('wings_loi_duc_halo', 12, 2),
    'cuuvi_b':  ('wings_cuu_vi_back', 12, 8, 'keep'),
    'cuuvi_f':  ('wings_cuu_vi_front', 12, 8, 'keep'),
}
def alpha(im): return np.array(im)[:, :, 3] > 6
def cuts(empty, n):
    """chia đều n phần; mọi đường chia (±2px) phải có cột trống"""
    L = len(empty)
    for k in range(1, n):
        c = round(k * L / n)
        if not any(empty[max(0, c - 2):min(L, c + 3)]): return False
    return True
def grid(a):
    ec, er = ~a.any(0), ~a.any(1)
    def best(empty, L):
        for n in range(min(60, L // 6), 0, -1):
            if cuts(empty, n): return n
        return 1
    return best(ec, a.shape[1]), best(er, a.shape[0])
def frames(f, cols=None, rows=None, keep=False):
    im = Image.open(SRC + f + '.png').convert('RGBA'); a = alpha(im)
    if cols == 'cc':  # biến thể rời: mỗi cụm (nới 3px) là một khung, ô = chính khung
        sys.path.insert(0, os.path.dirname(__file__)); from island_objects import components
        m = a.copy()
        for _ in range(3): m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
        out = []
        for _, x0, y0, x1, y1 in sorted(components(m, 60)[1], key=lambda t: (t[2] // 20, t[1])):
            out.append((im.crop((x0, y0, x1, y1)), 0, 0, x1 - x0, y1 - y0))
        return out, 0, 0, 'cc', len(out)
    if not cols: cols, rows = grid(a)
    W, H = im.size; cw, ch = W / cols, H / rows; out = []
    for r in range(rows):
        for c in range(cols):
            x0, y0, x1, y1 = round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)
            cell = im.crop((x0, y0, x1, y1)); bb = cell.getbbox()
            if bb and (np.array(cell)[:, :, 3] > 6).sum() > 6: out.append((cell.crop(bb), bb[0], bb[1], x1 - x0, y1 - y0))
            elif keep: out.append(None)
    return out, round(cw), round(ch), cols, rows
def build(sheets, img, ai):
    res = {}
    for k, (f, cols, rows, *kp) in sheets.items():
        fr, cw, ch, c, r = frames(f, cols, rows, bool(kp)); res[k] = (fr, cw, ch)
        print(f'{k:9s} {f:28s} {c}x{r} cell {cw}x{ch} -> {sum(1 for x in fr if x)} khung')
    if '--check' in sys.argv: return {}
    items = [(k, i, t[0]) for k, (fr, cw, ch) in res.items() for i, t in enumerate(fr) if t]
    items.sort(key=lambda t: -t[2].height)
    W = 2048; x = y = rh = 0; pos = {}
    for k, i, im in items:
        if x + im.width > W: x = 0; y += rh + 1; rh = 0
        pos[(k, i)] = (x, y); x += im.width + 1; rh = max(rh, im.height)
    atlas = Image.new('RGBA', (W, y + rh)); data = {}
    for k, (fr, cw, ch) in res.items():
        data[k] = {'a': ai, 'w': cw, 'h': ch, 'f': []}
        for i, t in enumerate(fr):  # dx,dy: lệch so với tâm ô (ô cc = chính khung); ô trống = [0,0,0,0,0,0]
            if not t: data[k]['f'].append([0, 0, 0, 0, 0, 0]); continue
            im, dx, dy, w, h = t; px, py = pos[(k, i)]; atlas.paste(im, (px, py))
            data[k]['f'].append([px, py, im.width, im.height, dx - w // 2, dy - h // 2])
    atlas.save(OUT + '/assets/fx/' + img, lossless=True, method=6)
    print(img, atlas.size, os.path.getsize(OUT + '/assets/fx/' + img))
    return data
data = build(SHEETS, 'skill.webp', 0); data.update(build(REALM, 'realm.webp', 1))
if '--check' not in sys.argv:
    open(OUT + '/js/skillfx.js', 'w').write('const SKFX = ' + json.dumps(data, separators=(',', ':')) + ';' + chr(10))
