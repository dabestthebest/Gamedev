import re, sys, os, json
D = '/home/dabest/gamedev/plan/repo/docs/design'
files = sorted(f for f in os.listdir(D) if f.endswith('.md') and f != 'README.md')
pats = [
 r'contract (addition|change|request|work package|package|WP)',
 r'(architecture\.md|\bARCH\b)[^.]{0,80}\b(must|should|needs?|to) (add|carry|list|define|gain|include|hold|have|expose|export|accept|record|name)',
 r'(add|adds|added) (it |them |this |these )?to (architecture\.md|ARCH)',
 r'not (yet )?in (architecture\.md|ARCH)',
 r'(missing|absent) (from|in) (architecture\.md|ARCH)',
 r'ARCH (Table|table) 3\.\d+b?',
 r'Table 3\.1b',
 r'(ARCH|architecture\.md) (does not|lacks|has no)',
 r'requests? (from|of|to) (ARCH|architecture)',
 r'NEEDS HUMAN',
]
rx = re.compile('|'.join('(?:%s)'%p for p in pats), re.I)
out = {}
for f in files:
    lines = open(os.path.join(D,f)).read().split('\n')
    hits=[]
    for i,l in enumerate(lines):
        if rx.search(l):
            hits.append((i+1, l.strip()[:400]))
    out[f]=hits
for f,h in out.items():
    print('=====',f,len(h))
    for n,l in h:
        print(f'{n}: {l}')
