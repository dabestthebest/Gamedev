import re, glob, os
D = '/home/dabest/gamedev/plan/repo/docs/design/'
files = glob.glob(D + '*.md') + ['/home/dabest/gamedev/plan/repo/docs/architecture.md']
defined = {}
for f in files:
    t = open(f).read()
    for m in re.finditer(r'\*\*([A-Z]+-\d{3})\*\*', t):
        defined.setdefault(m.group(1), os.path.basename(f))
gp = open(D + 'great-people.md').read()
refs = sorted(set(re.findall(r'\b([A-Z]{2,5}-\d{3})\b', gp)))
for r in refs:
    if r not in defined:
        print('undefined:', r)
# withdrawn status of cited rules
for r in refs:
    f = defined.get(r)
    if not f: continue
    t = open(D + f if f != 'architecture.md' else '/home/dabest/gamedev/plan/repo/docs/architecture.md').read()
    m = re.search(r'\*\*' + r + r'\*\*([^\n]{0,80})', t)
    if m and 'withdrawn' in m.group(1):
        print('withdrawn cited:', r, f, m.group(1))
