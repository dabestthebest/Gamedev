import json,sys
from layout import seg_cross
def check(tree,P,verbose=True):
    E=[(p,t) for t,c,ps in tree for p in ps]
    segs=[(tuple(P[p]),tuple(P[t]),p,t) for p,t in E]
    bad=[]
    for i,(a,b,p1,t1) in enumerate(segs):
        if a[0]>=b[0]: bad.append(("BACKWARD",p1,t1))
        for n,(x,y) in P.items():
            if n in (p1,t1): continue
            if a[0]<x<b[0]:
                yy=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
                if abs(yy-y)<0.45: bad.append(("THROUGH",p1,t1,n))
        for (c,d,p2,t2) in segs[i+1:]:
            if len({p1,t1,p2,t2})<4: continue
            if seg_cross(a,b,c,d): bad.append(("CROSS",p1,t1,p2,t2))
    occ={}
    for n,(c,r) in P.items():
        if (c,r) in occ: bad.append(("SAMECELL",n,occ[(c,r)]))
        occ[(c,r)]=n
    if verbose:
        for b in bad: print(*b)
        print("violations:",len(bad))
    return bad
if __name__=="__main__":
    tree=json.load(open(sys.argv[1])); P=json.load(open(sys.argv[2]))
    check(tree,P)
