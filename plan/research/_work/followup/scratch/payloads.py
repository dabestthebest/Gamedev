import re, os
D='/home/dabest/gamedev/plan/repo/docs/design'
A=open('/home/dabest/gamedev/plan/repo/docs/architecture.md').read()
def table_payloads(sec):
    out={}
    for m in re.finditer(r'^\| `([A-Z][A-Za-z]+)` \| ([^|]+) \| (.+)$', sec, re.M):
        name=m.group(1); rest=m.group(3)
        # payload is the next column
        cols=[c.strip() for c in ('| '+m.group(3)).split(' | ')]
        payload=cols[0].lstrip('| ').strip()
        # strip parenthetical notes
        p=re.sub(r'\([^()]*\)','',payload)
        p=re.sub(r'\([^()]*\)','',p)
        fields=set(re.findall(r'(?:^|[`,]\s*|\s)([a-z][A-Za-z]*)(?=[:,`]|\s*$|\s)', p))
        out[name]=(fields,payload)
    return out
ev=table_payloads(A[A.index('### 3.10 Event catalogue'):A.index('### 3.11 Round order')])
cm=table_payloads(A[A.index('### 3.9 Command catalogue'):A.index('### 3.10 Event catalogue')])
allp={**cm,**ev}
base={'type','seq','turn','seenBy','civ'}
for f in sorted(os.listdir(D)):
    if not f.endswith('.md') or f=='README.md': continue
    t=open(os.path.join(D,f)).read()
    for m in re.finditer(r'`([A-Z][A-Za-z]+) ?\{([^`{}]*(?:\{[^`{}]*\}[^`{}]*)*)\}`', t):
        n=m.group(1)
        if n not in allp: continue
        body=re.sub(r'\{[^{}]*\}','',m.group(2))
        keys=set(k for k in re.findall(r'(?:^|,)\s*([a-z][A-Za-z]*)\s*(?::|,|$)', body))
        extra=keys-allp[n][0]-base
        if extra:
            print(f, n, sorted(extra), '| doc:', m.group(0)[:160], '| ARCH:', allp[n][1][:160])
