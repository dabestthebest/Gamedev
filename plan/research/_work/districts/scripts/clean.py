import sys, re
# usage: clean.py file [start] [length]
t = open(sys.argv[1], encoding='utf-8').read()
t = re.sub(r'<ref[^>]*>.*?</ref>', '', t, flags=re.S)
t = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', '', t)
t = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', t)
t = re.sub(r'\[\[([^\]]*)\]\]', r'\1', t)
t = re.sub(r'\{\{(?:Icon|icon)\|([^}|]*)[^}]*\}\}', r'[\1]', t)
s = int(sys.argv[2]) if len(sys.argv) > 2 else 0
n = int(sys.argv[3]) if len(sys.argv) > 3 else len(t)
print(t[s:s+n])
