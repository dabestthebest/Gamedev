import sys, re, os
def clean(s):
    s = re.sub(r'<ref[^>]*>.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'<br\s*/?>', ' | ', s)
    s = re.sub(r'\{\{(?:Link6|SurePageIcon6)\|([^}|]*)[^}]*\}\}', r'\1', s)
    s = re.sub(r'\{\{([A-Za-z&]+?)6\}\}', r'[\1]', s)
    s = re.sub(r'\{\{(R&F|GS)\}\}', r'(\1)', s)
    s = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[\[([^\]]*)\]\]', r'\1', s)
    return ' '.join(s.split())
d = sys.argv[1]
keys = sys.argv[2].split(',')
for fn in sorted(os.listdir(d)):
    if not fn.endswith('.txt'): continue
    t = open(os.path.join(d, fn), encoding='utf-8').read()
    m = re.search(r'^\{\{(?:Building|District)[ _]\(Civ6\)(.*?)^\}\}', t, flags=re.S|re.M)
    if not m:
        print('NOINFOBOX', fn); continue
    body = m.group(1)
    fields = {}
    cur = None
    for line in body.split('\n'):
        mm = re.match(r'^\|\s*([A-Za-z_()]+)\s*=\s*(.*)$', line)
        if mm:
            cur = mm.group(1).strip(); fields[cur] = mm.group(2)
        elif cur:
            fields[cur] += ' ' + line
    print('=== ' + fn[:-4] + ' :: ' + ' ;; '.join(k + '=' + clean(fields.get(k, '')) for k in keys if fields.get(k, '').strip()))
