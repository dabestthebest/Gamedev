import layout, json, sys
from layout import *
rows=int(sys.argv[1]); n=int(sys.argv[2]); it=int(sys.argv[3])
best=None
for seed in range(n):
    b,p=solve(TREE,rows,iters=it,seed=seed)
    print(seed,b,flush=True)
    if best is None or (b[0],b[1])<(best[0][0],best[0][1]): best=(b,p)
b,p=best
E=edges_of(TREE)
segs=[(p[a],p[t],a,t) for a,t in E]
for i in range(len(segs)):
    a,bb,p1,t1=segs[i]
    for nn,(x,y) in p.items():
        if nn in (p1,t1): continue
        if a[0]<x<bb[0]:
            yy=a[1]+(bb[1]-a[1])*(x-a[0])/(bb[0]-a[0])
            if abs(yy-y)<0.45: print("THROUGH",p1,t1,nn)
    for j in range(i+1,len(segs)):
        c,d,p2,t2=segs[j]
        if len({p1,t1,p2,t2})<4: continue
        if seg_cross(a,bb,c,d): print("CROSS",p1,t1,"x",p2,t2)
cols={}
for t,(c,r) in p.items(): cols.setdefault(c,[]).append((r,t))
for c in sorted(cols): print(c, sorted(cols[c]))
json.dump(p,open("layout_best.json","w"))
