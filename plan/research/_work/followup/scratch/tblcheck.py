import re,sys
p=sys.argv[1]
lines=open(p,encoding='utf-8').read().split('\n')
def cells(l):
    s=l.strip()
    s=re.sub(r'\\\|','',s)
    # remove code spans containing pipes
    s=re.sub(r'`[^`]*`',lambda m:m.group(0).replace('|',''),s)
    return s.count('|')-1
cur=None
for i,l in enumerate(lines,1):
    if l.strip().startswith('|'):
        n=cells(l)
        if cur is None: cur=n; hdr=i
        elif n!=cur: print(f'line {i}: {n} cells, header at {hdr} has {cur}')
    else:
        cur=None
