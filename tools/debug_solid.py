import sys, json, base64, re, numpy as np
from PIL import Image, ImageDraw
key, out = sys.argv[1], sys.argv[2]
txt = open(f'assets/maps/{key}.js', encoding='utf-8').read()
d = json.loads(txt[txt.index('] = ') + 4:].rstrip().rstrip(';'))
W, H = d['W'], d['H']
sol = np.unpackbits(np.frombuffer(base64.b64decode(d['solid']), np.uint8))[:W*H].reshape(H, W)
g = Image.open(f'assets/maps/{key}/ground.png').convert('RGBA')
o = Image.open(f'assets/maps/{key}/obj.png').convert('RGBA')
for sx, sy, w, h, dx, dy, b in sorted(d['pieces'], key=lambda p: p[6]):
    g.alpha_composite(o.crop((sx, sy, sx + w, sy + h)), (dx, dy))
ov = Image.new('RGBA', g.size, (0, 0, 0, 0)); dr = ImageDraw.Draw(ov)
for y in range(H):
    for x in range(W):
        if sol[y, x]: dr.rectangle([x*16, y*16, x*16+15, y*16+15], fill=(255, 0, 0, 70))
for x in range(0, W, 10): dr.line([x*16, 0, x*16, H*16], fill=(255, 255, 0, 160)); dr.text((x*16+2, 2), str(x), fill='yellow')
for y in range(0, H, 10): dr.line([0, y*16, W*16, y*16], fill=(255, 255, 0, 160)); dr.text((2, y*16+2), str(y), fill='yellow')
g.alpha_composite(ov)
sc = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
g = g.resize((int(g.width*sc), int(g.height*sc)), Image.NEAREST)
g.convert('RGB').save(out)
