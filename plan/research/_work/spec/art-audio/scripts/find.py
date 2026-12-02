import json, sys
tree = json.load(open('/home/dabest/gamedev/plan/research/_work/spec/art-audio/dl/gameicons_tree.json'))
auth = {}
for i in tree['tree']:
    p = i['path']
    if p.endswith('.svg') and p.count('/') == 1:
        a, n = p.split('/'); auth.setdefault(n[:-4], []).append(a)
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
names = set(ic['icons'].keys())
for kw in sys.argv[1:]:
    hits = sorted(n for n in names if kw in n)
    out = []
    for n in hits:
        a = auth.get(n, [])
        out.append(n + ('' if len(a) == 1 else '(X%d)' % len(a)) + '[' + (a[0] if len(a)==1 else '') + ']')
    print(kw, ':', ' '.join(out))
