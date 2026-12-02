import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, FILES, rname, split_fences, base = g['REG'], g['FILES'], g['rname'], g['split_fences'], g['base']
ERAS = ["Ancient", "Classical", "Medieval", "Renaissance", "Industrial", "Modern"]
items = {}
for i in REG:
    era = REG[i]['row'].get('Era')
    n = rname(i)
    if era and n and len(n) > 3 and i.split('.')[0] in ('unit','bld','dist','won','imp','res','proj','abl'):
        items.setdefault(n, set()).add((i, era))
iname = "|".join(sorted(map(re.escape, items), key=len, reverse=True))
er = "|".join(ERAS)
pats = [re.compile(rf"\b(?P<i>{iname})s?\s*\((?P<e>{er})\b"),
        re.compile(rf"\b(?P<e>{er})(?:-era| era)? (?P<i>{iname})\b"),
        re.compile(rf"`(?P<id>[a-z]+\.[a-z0-9_]+)`\s*\((?P<e>{er})\b")]
for f in FILES:
    if base(f) == 'content-registry.md': continue
    for n, l, fence in split_fences(open(f).read()):
        for p in pats:
            for m in p.finditer(l):
                e = m.group('e')
                if 'id' in m.groupdict() and m.groupdict().get('id'):
                    i = m.group('id')
                    if i in REG and REG[i]['row'].get('Era') and REG[i]['row']['Era'] != e and not i.startswith(('tech.', 'person.')):
                        print(f"{base(f)}:{n}: {i} written {e}, registry {REG[i]['row']['Era']} :: {l[max(0,m.start()-60):m.end()+60]}")
                    continue
                its = items[m.group('i')]
                if all(era != e for _, era in its):
                    print(f"{base(f)}:{n}: '{m.group(0)}' registry {sorted(its)} :: {l[max(0,m.start()-60):m.end()+60]}")
