import json, sys
tree = json.load(open('/home/dabest/gamedev/plan/research/_work/spec/art-audio/dl/gameicons_tree.json'))
auth = {}
for i in tree['tree']:
    p = i['path']
    if p.endswith('.svg') and p.count('/') == 1:
        a, n = p.split('/')
        auth.setdefault(n[:-4], []).append(a)
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
names = set(ic['icons'].keys()) | set(ic.get('aliases', {}).keys())
q = sys.argv[1:] if len(sys.argv) > 1 else [l.strip() for l in sys.stdin if l.strip()]
for g in q:
    print(g, '|', ','.join(auth.get(g, ['MISSING'])), '|', 'iconify' if g in names else 'NOT-IN-ICONIFY')
