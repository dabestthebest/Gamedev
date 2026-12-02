import sys,re
t=open(sys.argv[1]).read()
t=re.sub(r'\[\[(?:File|Category|Image)[^\]]*\]\]','',t)
t=re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]',r'\1',t)
t=re.sub(r'\[\[([^\]]*)\]\]',r'\1',t)
t=re.sub(r'\{\{Icon\|[^}]*\}\}','',t, flags=re.I)
t=re.sub(r"'''?",'',t)
a=int(sys.argv[2]) if len(sys.argv)>2 else 0
b=int(sys.argv[3]) if len(sys.argv)>3 else len(t)
print(t[a:b])
