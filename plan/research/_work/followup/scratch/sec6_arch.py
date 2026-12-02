import re, os, sys
D = '/home/dabest/gamedev/plan/repo/docs/design'
for f in sys.argv[1:]:
    L = open(os.path.join(D,f)).read().split('\n')
    s = next(i for i,l in enumerate(L) if l.startswith('## 6.'))
    e = next(i for i,l in enumerate(L) if l.startswith('## 7.'))
    print('==========', f)
    i = s
    while i < e:
        l = L[i]
        if re.match(r'^(- \*\*architecture|\| *architecture|- \*\*ARCH|\| *ARCH|- \*\*Contract|\*\*Contract)', l, re.I):
            print(f'{i+1}: {l}')
            j = i+1
            while j < e and (L[j].startswith('  ') or L[j].startswith('    ')):
                print(f'{j+1}: {L[j]}'); j += 1
            i = j; continue
        i += 1
