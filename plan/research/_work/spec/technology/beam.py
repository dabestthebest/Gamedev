"""Beam search for crossing-free rows. Usage: python3 beam.py <treefile.json> <rows> <beam>"""
import itertools, json, sys
from layout import seg_cross
def run(tree, rows, beam, fixed=None):
    cols={}
    for t,c,ps in tree: cols.setdefault(c,[]).append((t,ps))
    states=[(dict(fixed or {}),0)]
    for c in sorted(cols):
        if fixed and all(t in fixed for t,_ in cols[c]): continue
        nodes=cols[c]
        new=[]
        for pos,L in states:
            # existing edges (ending in earlier columns)
            old=[(pos[p],pos[t],p,t) for t,cc,ps in tree if t in pos for p in ps]
            for perm in itertools.permutations(range(1,rows+1),len(nodes)):
                ok=True; P=dict(pos); add=0
                for (t,ps),r in zip(nodes,perm): P[t]=(c,r)
                segs=[]
                for (t,ps),r in zip(nodes,perm):
                    for p in ps:
                        a=P[p]; b=(c,r); add+=abs(a[1]-r)+ (2*(c-a[0]-1))
                        # pass-through
                        for n,(x,y) in P.items():
                            if n in (p,t): continue
                            if a[0]<x<b[0]:
                                yy=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
                                if abs(yy-y)<0.45: ok=False;break
                        if not ok: break
                        segs.append((a,b,p,t))
                    if not ok: break
                if not ok: continue
                for i,(a,b,p1,t1) in enumerate(segs):
                    for (cc,d,p2,t2) in old+segs[i+1:]:
                        if len({p1,t1,p2,t2})<4: continue
                        if seg_cross(a,b,cc,d): ok=False;break
                    if not ok: break
                if ok: new.append((P,L+add))
        new.sort(key=lambda s:s[1])
        # dedupe
        seen=set(); states=[]
        for P,L in new:
            k=tuple(sorted(P.items()))
            if k in seen: continue
            seen.add(k); states.append((P,L))
            if len(states)>=beam: break
        if not states:
            print("FAIL at column",c); return None
    return states[0]
if __name__=="__main__":
    tree=json.load(open(sys.argv[1]))
    fixed={k:tuple(v) for k,v in json.load(open(sys.argv[4])).items()} if len(sys.argv)>4 else None
    res=run(tree,int(sys.argv[2]),int(sys.argv[3]),fixed)
    if res:
        P,L=res; print("OK length",L)
        cols={}
        for t,(c,r) in P.items(): cols.setdefault(c,[]).append((r,t))
        for c in sorted(cols): print(c,sorted(cols[c]))
        json.dump(P,open(sys.argv[1].replace(".json","_pos.json"),"w"))
