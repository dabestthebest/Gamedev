import sys,re
t=open(sys.argv[1]).read()
eu=t.split('== Inspirations ==')[0]
rows=eu.split('\n|-')
def cl(s):
    s=re.sub(r'\{\{Link6\|([^}|]*)\}\}',r'\1',s)
    s=re.sub(r'\{\{SurePageIconLineBreak6\|([^}|]*)\}\}',r'\1',s)
    s=re.sub(r'\{\{(GS|R&F)\}\}',r'[\1]',s)
    s=re.sub(r'\{\{[^}]*\}\}','',s)
    s=re.sub(r'style="[^"]*"\s*\|','',s)
    return ' '.join(s.split())
for r in rows[1:]:
    cells=[c for c in re.split(r'\n\|',r) if c.strip()]
    if len(cells)>=3:
        print(cl(cells[-1]),' :: ',cl(cells[0]))
