import re,sys
t=open(sys.argv[1]).read()
rows=t.split('\n|-')
for r in rows:
    r=r.strip()
    if not r.startswith('|{{SurePageIcon6'): continue
    if 'SureIcon6|' in r: continue  # unique units
    cells=[c.strip() for c in r.lstrip('|').split('||')]
    name=re.sub(r'\{\{SurePageIcon6\|([^}]*)\}\}',r'\1',cells[0])
    name=re.sub(r'\{\{(GS|R&F|DLC6\|[^}]*)\}\}',r'[\1]',name)
    def clean(c):
        c=re.sub(r'\{\{(\w+?)Icon6\}\}',r'\1',c)
        c=re.sub(r'data-sort-value="\d+" \| ','',c)
        c=re.sub(r'\[\[[^|\]]*\|([^\]]*)\]\]',r'\1',c)
        c=c.replace('<br />',' / ').replace('{{GS}}','GS').replace('{{R&F}}','R&F')
        return c
    cells=[clean(c) for c in cells]
    # columns: name, era, class, '', CS, RS, Range, Bombard, AA, Moves, Sight, Charges, GP, Action, Lifespan, '', Prod, Buy, Res, '', Gold, Res, '', Other
    if len(cells)<22: print('SHORT',cells); continue
    print(' | '.join([name]+[cells[i] for i in (1,2,4,5,6,7,8,9,10,16,18,20,21)]+cells[23:]))
