import re, os
D = '/home/dabest/gamedev/plan/repo/docs/design'
A = open('/home/dabest/gamedev/plan/repo/docs/architecture.md').read()
# Table 3.1b text
t = A[A.index('**Table 3.1b'):A.index('### 3.2 Lanes')]
archnames = set(re.findall(r'`([a-zA-Z][a-zA-Z0-9]*)', A))
t31b = set(re.findall(r'`([a-zA-Z][a-zA-Z0-9]*)', t))
rx = re.compile(r"(?:export(?:s|ed)?|exported (?:function|selector)s?|selectors?|the export|engine export|function)\W{0,3}(?:[a-z ]{0,40})?`([a-z][a-zA-Z0-9]+)(?:\(|`)", re.I)
res = {}
for f in sorted(os.listdir(D)):
    if not f.endswith('.md') or f=='README.md': continue
    txt = open(os.path.join(D,f)).read()
    for m in re.finditer(r'export[a-z]*[^`]{0,60}`([a-z][a-zA-Z0-9]+)\(?', txt):
        n = m.group(1)
        res.setdefault(n, set()).add(f)
for n in sorted(res):
    flag = 'IN31b' if n in t31b else ('inARCH' if n in archnames else 'MISSING')
    print(f'{flag:8} {n:32} {sorted(res[n])}')
