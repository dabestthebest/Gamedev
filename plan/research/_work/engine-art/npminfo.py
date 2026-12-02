import sys,json
d=json.load(sys.stdin)
name=d.get('name')
dt=d['dist-tags']; l=dt.get('latest'); t=d.get('time',{})
vers=list(d.get('versions',{}).keys())
majors={}
for v in vers:
    if '-' in v: continue
    m=v.split('.')[0]
    majors[m]=v
print(name,'latest',l,t.get(l,'')[:10],'stable majors last:',{k:majors[k] for k in sorted(majors,key=lambda x:int(x) if x.isdigit() else 0)[-3:]})
lv=d['versions'][l]
print('  peerDeps',lv.get('peerDependencies'),'engines',lv.get('engines'))
print('  deps',list((lv.get('dependencies') or {}).items())[:12])
