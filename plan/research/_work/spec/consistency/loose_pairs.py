import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, FILES, rtech, split_fences, base = g['REG'], g['FILES'], g['rtech'], g['split_fences'], g['base']
for f in FILES:
    if base(f) in ('content-registry.md', 'technology.md'): continue
    for n, l, fence in split_fences(open(f).read()):
        # split table rows into cells, prose into clauses
        parts = re.split(r"\|", l) if l.startswith('|') else re.split(r"[;:]|\. ", l)
        for p in parts:
            ts = set(re.findall(r"`(tech\.[a-z0-9_]+)`", p))
            xs = [x for x in re.findall(r"`([a-z]+\.[a-z0-9_]+)`", p) if x in REG and rtech(x) and not x.startswith('tech.')]
            if len(ts) == 1 and xs:
                t = next(iter(ts))
                bad = [x for x in xs if rtech(x) != t]
                if bad and len(bad) == len(xs):
                    print(f"{base(f)}:{n}: {t} with {bad} (registry {[rtech(x) for x in bad]}) :: {p.strip()[:220]}")
