import json, sys, subprocess
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
out = sys.argv[1]; names = sys.argv[2:]
cols = 8; cw, chh = 130, 150
rows = (len(names) + cols - 1) // cols
parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*cw}" height="{rows*chh}"><rect width="100%" height="100%" fill="#2a3a4c"/>']
for i, n in enumerate(names):
    x, y = (i % cols) * cw, (i // cols) * chh
    body = ic['icons'][n]['body'].replace('currentColor', '#ffffff')
    parts.append(f'<g transform="translate({x+17},{y+8}) scale({96/512})" fill="#ffffff">{body}</g>')
    parts.append(f'<text x="{x+cw/2}" y="{y+128}" font-size="12" fill="#e8eef2" text-anchor="middle" font-family="sans-serif">{n}</text>')
parts.append('</svg>')
open(out + '.svg', 'w').write(''.join(parts))
subprocess.run(['rsvg-convert', '-o', out + '.png', out + '.svg'], check=True)
print(out + '.png')
