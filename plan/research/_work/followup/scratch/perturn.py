import re, os
D='/home/dabest/gamedev/plan/repo/docs/design'
skip={'ui-ux.md','art-audio.md','testing-balance.md','ai.md','content-registry.md'}
pt=re.compile(r'(each turn|every turn|per turn|start of (each|every|its|the) turn|end of (each|every|its|the) turn|each round|every round|at turn start|on each new turn|turns? later|for \d+ turns|after \d+ turns|decays?|expires?|expiry|countdown)', re.I)
for f in sorted(os.listdir(D)):
    if not f.endswith('.md') or f=='README.md' or f in skip: continue
    L=open(os.path.join(D,f)).read().split('\n')
    s=next(i for i,l in enumerate(L) if l.startswith('## 2.'))
    e=next(i for i,l in enumerate(L) if l.startswith('## 3.'))
    for i in range(s,e):
        l=L[i]
        m=re.match(r'- \*\*([A-Z]+-\d+)\*\*',l.strip())
        if not m: continue
        if pt.search(l) and not re.search(r'(step \d|steps? `|round step|Table 3\.11|`[a-zA-Z]+` step|step \(|reaction|\bstep\b)', l):
            print(f, i+1, m.group(1), '|', l[:260])
