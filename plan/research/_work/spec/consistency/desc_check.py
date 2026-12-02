"""Registry description summaries vs owning-table effect cells: '+N <yield>' tokens that the owner does not state."""
import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, ROWS = g['REG'], g['ROWS']
Y = r"(food|production|gold|science|culture|faith|housing|amenit(?:y|ies)|loyalty|combat strength|CS)"
for i in sorted(REG):
    if i.split('.')[0] not in ('bld', 'won', 'dist', 'nw', 'bel', 'res', 'imp', 'cs'): continue
    r = REG[i]['row']
    desc = r.get('Description') or r.get('Effect') or ''
    toks = re.findall(rf"\+(\d+(?:\.\d+)?)%? {Y}", desc)
    if not toks: continue
    for d, rows in ROWS.get(i, {}).items():
        if d != r.get('Owner', '').strip(): continue
        for ln, h, hdr, rr in rows:
            text = " ".join(rr[1:])
            for n, y in toks:
                y0 = y[:5]
                ok = re.search(rf"\+?{re.escape(n)}%? ?(?:\w+ )?{y0}", text, re.I) or re.search(rf"{y0}\w*[^|;]{{0,25}}?\b{re.escape(n)}\b", text, re.I) or re.search(rf"{re.escape(n)} ?[A-Z]\b", text)
                if not ok:
                    print(f"{i}: registry '+{n} {y}' not found in {d}:{ln} [{h[:25]}] :: {text[:230]}")
