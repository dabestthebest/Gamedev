"""Prose scan: statements that tie a content item to a tech (by ID or display name) and disagree with the registry."""
import re, sys
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, T, FILES, rtech, rname, split_fences, base = g['REG'], g['T'], g['FILES'], g['rtech'], g['rname'], g['split_fences'], g['base']
TECH_ERA = g['TECH_ERA']
tech_by_name = {d['name']: t for t, d in T.items()}
tech_names_re = "|".join(sorted(map(re.escape, tech_by_name), key=len, reverse=True))
hits = []
for f in FILES:
    if f.endswith('content-registry.md'): continue
    for n, l, fence in split_fences(open(f).read()):
        if f.endswith('technology.md') and l.startswith('| `tech.'): continue
        # ID-based: X ... tech.Y within 80 chars, with an unlock-ish connector
        for m in re.finditer(r"`([a-z]+\.[a-z0-9_]+)`", l):
            x = m.group(1)
            if x not in REG or x.startswith('tech.'): continue
            rt = rtech(x)
            tail = l[m.end():m.end() + 90]
            mm = re.match(r"^[^`;.|]{0,40}?(?:unlocked by|unlocks? at|at|from|with|needs|requires|after|\()\s*`(tech\.[a-z0-9_]+)`", tail)
            if mm:
                y = mm.group(1)
                if y != rt or "--all" in sys.argv:
                    hits.append(f"{base(f)}:{n}: {x} ~ {y} (registry {rt}) :: {l[max(0,m.start()-30):m.end()+90].strip()}")
            head = l[max(0, m.start() - 90):m.start()]
            mm = re.search(r"`(tech\.[a-z0-9_]+)`\s*(?:\([^)]*\)\s*)?(?:unlocks?|gives|grants|enables|reveals)\s[^.;|]{0,60}$", head)
            if mm and mm.group(1) != rt and not x.startswith('res.'):
                hits.append(f"{base(f)}:{n}: {mm.group(1)} unlocks {x} (registry {rt}) :: {l[max(0,m.start()-90):m.end()+20].strip()}")
        # name-based: "<Content name> ... (unlocked by|at) <Tech Name>"
for h in hits: print(h)
