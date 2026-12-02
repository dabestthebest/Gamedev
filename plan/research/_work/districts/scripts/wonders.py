import sys, re
t = open(sys.argv[1], encoding='utf-8').read()
def clean(s):
    s = re.sub(r'<ref[^>]*>.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'<br\s*/?>', ' ', s)
    s = re.sub(r'\{\{(?:Link6|SurePageIcon6|SurePageIconLineBreak6|PageIcon6)\|([^}|]*)[^}]*\}\}', r'\1', s)
    s = re.sub(r'\{\{([A-Za-z&]+?)(?:Icon)?6\}\}', r'[\1]', s)
    s = re.sub(r'\{\{(R&F|GS)\}\}', r'(\1)', s)
    s = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[\[([^\]]*)\]\]', r'\1', s)
    s = re.sub(r"'''?", '', s)
    return ' '.join(s.split())
body = t.split('{| class="article-table sortable"',1)[1].split('|}',1)[0]
rows = body.split('\n|-')[1:]
for r in rows:
    cells = re.split(r'\n\|', '\n' + r.strip())
    cells = [c for c in cells if c.strip()]
    cells = [re.sub(r'^\s*(style|data-sort-value)[^|]*\|', '', c) for c in cells]
    cells = [re.sub(r'^\s*data-sort-value="[^"]*"\s*\|', '', c) for c in cells]
    print(' || '.join(clean(c) for c in cells))
