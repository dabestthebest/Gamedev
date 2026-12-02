import json, sys, subprocess, os
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
out = '/home/dabest/gamedev/plan/research/_work/spec/art-audio/render'
names = sys.argv[1:]
files = []
for n in names:
    body = ic['icons'][n]['body']
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="96" height="96"><rect width="512" height="512" fill="#2a3a4c"/><g fill="#ffffff" color="#ffffff">' + body.replace('currentColor', '#ffffff') + '</g></svg>'
    p = os.path.join(out, n + '.svg'); open(p, 'w').write(svg)
    png = os.path.join(out, n + '.png')
    subprocess.run(['rsvg-convert', '-o', png, p], check=True)
    files.append(png)
print('\n'.join(files))
