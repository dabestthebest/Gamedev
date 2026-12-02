import re, sys
t = open(sys.argv[1]).read()
want = sys.argv[2].split(',')
rows = t.split('\n|-')
for r in rows:
    m = re.search(r'SurePageIcon6\|([^}]+)\}\}', r)
    if not m: continue
    name = m.group(1)
    if name not in want: continue
    cells = [c.strip() for c in r.replace('\n','').split('||')]
    # wikitable rows use newline-| separators; normalise
    parts = re.split(r'\n\|', r)
    print(name, '|', ' | '.join(p.strip().replace('\n',' ') for p in parts[1:]))
