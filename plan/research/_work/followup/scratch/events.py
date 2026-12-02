import re, os
D='/home/dabest/gamedev/plan/repo/docs/design'
A=open('/home/dabest/gamedev/plan/repo/docs/architecture.md').read()
ev_sec=A[A.index('### 3.10 Event catalogue'):A.index('### 3.11 Round order')]
cmd_sec=A[A.index('### 3.9 Command catalogue'):A.index('### 3.10 Event catalogue')]
events=set(re.findall(r'^\| `([A-Z][A-Za-z]+)` \|', ev_sec, re.M))
cmds=set(re.findall(r'^\| `([A-Z][A-Za-z]+)` \|', cmd_sec, re.M))
archall=set(re.findall(r'\b([A-Z][A-Za-z0-9]+)\b', A))
print('events',len(events),'cmds',len(cmds))
used={}
for f in sorted(os.listdir(D)):
    if not f.endswith('.md') or f=='README.md': continue
    t=open(os.path.join(D,f)).read()
    for m in re.finditer(r'`([A-Z][a-z]+(?:[A-Z][a-z0-9]*)+)(?:\s*\{[^`]*)?`', t):
        used.setdefault(m.group(1),set()).add(f)
known_types=archall
missing={n:fs for n,fs in used.items() if n not in events and n not in cmds and n not in archall}
for n in sorted(missing): print('NOT IN ARCH', n, sorted(missing[n]))
# events owned but never mentioned by any design doc
for e in sorted(events):
    if e not in used: print('ARCH EVENT UNUSED BY DOCS', e)
for c in sorted(cmds):
    if c not in used: print('ARCH CMD UNUSED BY DOCS', c)
