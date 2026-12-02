import re, sys, json
doc = open(sys.argv[1]).read()
sec = doc[doc.index('### 3.6 Glyphs'):doc.index('### 3.7 Animation')]
rows = {}
sub = None
for line in sec.splitlines():
    m = re.match(r'\*\*(3\.6\.\d+)', line)
    if m: sub = m.group(1); continue
    if line.startswith('|') and '`' in line:
        cells = [c.strip() for c in line.strip('|').split('|')]
        for i in range(0, len(cells) - 1, 2):
            k, g = cells[i].strip('`'), cells[i+1]
            if k: rows.setdefault(sub, []).append((k, g))
allk = [(s, k, g) for s, l in rows.items() for k, g in l]
names = sorted({g for _, _, g in allk})
print('keys', len(allk), 'distinct glyph names', len(names))
for s, l in rows.items():
    gs = [g for _, g in l]
    d = {g for g in gs if gs.count(g) > 1}
    print(s, len(l), 'dups:', d or '-')
outl = [g for s, k, g in allk if k.split('/')[0] in ('yield', 'stat', 'map')]
print('outlined keys', len(outl), 'distinct', len(set(outl)))
# author check
tree = json.load(open('/home/dabest/gamedev/plan/research/_work/spec/art-audio/dl/gameicons_tree.json'))
auth = {}
for i in tree['tree']:
    p = i['path']
    if p.endswith('.svg') and p.count('/') == 1:
        a, n = p.split('/'); auth.setdefault(n[:-4], []).append(a)
bad = [(g, auth.get(g)) for g in names if len(auth.get(g, [])) != 1]
print('non-unique or missing:', bad)
folders = sorted({auth[g][0] for g in names if len(auth.get(g, [])) == 1})
print('folders', folders)
