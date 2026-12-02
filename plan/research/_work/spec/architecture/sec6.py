import sys,re,glob
for f in sorted(glob.glob('*.md')):
    lines=open(f).read().split('\n')
    # find section 6
    start=None;end=None
    for i,l in enumerate(lines):
        if re.match(r'^## 6\.',l): start=i
        elif start is not None and re.match(r'^## 7\.',l): end=i;break
    if start is None: continue
    for l in lines[start:end]:
        if 'architecture' in l.lower() or 'ARCH' in l:
            print('=== ',f); print(l); print()
