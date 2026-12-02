"""Display-name prose scan: 'Item (Tech)', 'Item at/from/with Tech', 'Tech unlocks Item' claims vs the registry."""
import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, T, FILES, rtech, rname, split_fences, base, TECH_ERA = (g[k] for k in
    ('REG', 'T', 'FILES', 'rtech', 'rname', 'split_fences', 'base', 'TECH_ERA'))
tech_by_name = {d['name']: t for t, d in T.items()}
items = {}
for i in REG:
    if i.startswith('tech.') or not rtech(i): continue
    n = rname(i)
    if n and len(n) > 3: items.setdefault(n, set()).add(i)
iname = "|".join(sorted(map(re.escape, items), key=len, reverse=True))
tname = "|".join(sorted(map(re.escape, tech_by_name), key=len, reverse=True))
pats = [re.compile(rf"\b(?P<i>{iname})s?\s*\((?:[^()]*?;\s*)?(?:unlocked by |at |from )?(?P<t>{tname})\b"),
        re.compile(rf"\b(?P<i>{iname})s? (?:at|from|with|unlocked by|after|needs|requires) (?P<t>{tname})\b"),
        re.compile(rf"\b(?P<t>{tname}) (?:unlocks|gives|grants|brings|enables|adds)(?: the| a| an)? (?P<i>{iname})\b")]
seen = set()
for f in FILES:
    if f.endswith('content-registry.md'): continue
    for n, l, fence in split_fences(open(f).read()):
        for p in pats:
            for m in p.finditer(l):
                ids = items[m.group('i')]; t = tech_by_name[m.group('t')]
                if any(rtech(x) == t for x in ids): continue
                key = (base(f), n, m.group(0))
                if key in seen: continue
                seen.add(key)
                print(f"{base(f)}:{n}: '{m.group(0)}' -> registry {[(x, rtech(x)) for x in ids]} :: {l[max(0, m.start()-60):m.end()+60]}")
