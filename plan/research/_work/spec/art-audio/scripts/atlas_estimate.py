# Estimate whether the icon atlas frames fit one 2048x2048 page (ART-560, ART-570).
import json, re, sys, subprocess, zlib, struct, os, tempfile
import numpy as np
doc = open(sys.argv[1]).read()
raster = int(sys.argv[2]) if len(sys.argv) > 2 else 96
sec = doc[doc.index('### 3.6 Glyphs'):doc.index('### 3.7 Animation')]
keys = []
for line in sec.splitlines():
    if line.startswith('|') and '`' in line:
        cells = [c.strip() for c in line.strip('|').split('|')]
        for i in range(0, len(cells) - 1, 2):
            k, g = cells[i].strip('`'), cells[i+1]
            if k: keys.append((k, g))
names = sorted({g for _, g in keys})
outl = sorted({g for k, g in keys if k.split('/')[0] in ('yield', 'stat', 'map')})
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
def png_alpha(path):
    data = open(path, 'rb').read(); pos = 8; idat = b''; w = h = 0
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos+4])[0]; typ = data[pos+4:pos+8]; body = data[pos+8:pos+8+ln]
        if typ == b'IHDR': w, h, bd, ct = struct.unpack('>IIBB', body[:10]); assert bd == 8 and ct == 6
        if typ == b'IDAT': idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat); bpp = 4; stride = w * bpp
    out = np.zeros((h, stride), dtype=np.uint8); prev = np.zeros(stride, dtype=np.int32)
    for y in range(h):
        f = raw[y*(stride+1)]; line = np.frombuffer(raw[y*(stride+1)+1:(y+1)*(stride+1)], dtype=np.uint8).astype(np.int32)
        cur = np.zeros(stride, dtype=np.int32)
        for x in range(stride):
            a = cur[x-bpp] if x >= bpp else 0; b = prev[x]; c = prev[x-bpp] if x >= bpp else 0
            if f == 0: v = line[x]
            elif f == 1: v = line[x] + a
            elif f == 2: v = line[x] + b
            elif f == 3: v = line[x] + (a + b) // 2
            else:
                p = a + b - c; pa, pb, pc = abs(p-a), abs(p-b), abs(p-c)
                v = line[x] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))
            cur[x] = v & 255
        out[y] = cur; prev = cur
    return out.reshape(h, w, 4)[:, :, 3]
def bbox(name, size, outline):
    body = ic['icons'][name]['body'].replace('currentColor', '#fff')
    pad = 3 if outline else 0
    tot = size + 2 * pad
    sc = size / 512
    extra = f' stroke="#000" stroke-width="{2*pad/sc}" paint-order="stroke"' if outline else ''
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{tot}" height="{tot}"><g transform="translate({pad},{pad}) scale({sc})" fill="#fff"{extra}>{body}</g></svg>'
    d = tempfile.mkdtemp(); p = os.path.join(d, 'g.svg'); open(p, 'w').write(svg)
    subprocess.run(['rsvg-convert', '-o', p + '.png', p], check=True)
    a = png_alpha(p + '.png'); ys, xs = np.nonzero(a)
    return (xs.max() - xs.min() + 1, ys.max() - ys.min() + 1)
rects = [bbox(n, raster, False) for n in names] + [bbox(n, raster, True) for n in outl]
shapes = [(144,166)]*2 + [(128,128)]*2 + [(96,96)]*2 + [(88,88)]*2 + [(80,80)]*2 + [(48,48)] + [(112,129)]*2 + [(128,148)]*2 + [(144,166)]*2
rects += shapes
P = 2 + 2  # padding 2 plus 1 px extrusion on each side
area = sum((w+P)*(h+P) for w, h in rects)
print('raster', raster, 'frames', len(rects), 'glyph names', len(names), 'outlined', len(outl), 'shapes', len(shapes))
print('padded area', area, 'page', 2048*2048, 'ratio %.3f' % (area / 2048**2))
# shelf pack (sorted by height desc), a pessimistic stand-in for maxrects
rs = sorted(((w+P, h+P) for w, h in rects), key=lambda r: -r[1])
pages = 1; x = y = 0; shelf = 0
for w, h in rs:
    if x + w > 2048: y += shelf; x = 0; shelf = 0
    if y + h > 2048: pages += 1; x = y = 0; shelf = 0
    x += w; shelf = max(shelf, h)
print('shelf-packed pages', pages, 'last page height used', y + shelf)
