import json, sys
ic = json.load(open('/home/dabest/gamedev/plan/research/_work/engine-art/dl/iconify/icons.json'))
names = sorted(set(ic['icons'].keys()))
for kw in sys.argv[1:]:
    print(kw, ':', ' '.join(n for n in names if kw in n))
