"""Search drawing rows for the 40-tech tree so that no prerequisite line crosses another
and no line passes through a node. Straight segments between (column,row) centres."""
import itertools, random, sys, json
TREE = [
 # id, column, prereqs
 ("pottery",1,[]),("animal_husbandry",1,[]),("mining",1,[]),("sailing",1,[]),("astrology",1,[]),
 ("writing",2,["pottery"]),("archery",2,["animal_husbandry"]),("masonry",2,["mining"]),
 ("bronze_working",2,["mining"]),("the_wheel",2,["animal_husbandry"]),
 ("currency",3,["writing","sailing"]),("drama_poetry",3,["writing","astrology"]),
 ("mathematics",3,["writing","masonry"]),("iron_working",3,["bronze_working"]),
 ("horseback_riding",3,["the_wheel","archery"]),
 ("shipbuilding",4,["currency","mathematics"]),
 ("apprenticeship",5,["currency","iron_working"]),("machinery",5,["mathematics","iron_working"]),
 ("theology",5,["drama_poetry"]),("chivalry",5,["horseback_riding","iron_working"]),
 ("education",6,["apprenticeship","theology"]),("castles",6,["machinery","chivalry"]),
 ("navigation",7,["shipbuilding","education"]),("printing_press",7,["education","theology"]),
 ("banking",7,["education","apprenticeship"]),("gunpowder",7,["machinery","castles"]),
 ("metallurgy",7,["castles","chivalry"]),
 ("mass_production",8,["navigation","banking"]),
 ("industrialization",9,["mass_production","banking"]),("scientific_theory",9,["printing_press","banking"]),
 ("rifling",9,["gunpowder","metallurgy"]),("military_science",9,["metallurgy"]),
 ("ballistics",9,["gunpowder","metallurgy"]),
 ("steam_power",10,["industrialization","scientific_theory"]),
 ("steel",11,["steam_power","ballistics"]),("electricity",11,["steam_power","scientific_theory"]),
 ("replaceable_parts",11,["rifling","military_science"]),
 ("combustion",12,["steel","replaceable_parts"]),("chemistry",12,["electricity"]),
 ("rocketry",13,["combustion","chemistry"]),
]
def edges_of(tree):
    return [(p,t) for t,c,ps in tree for p in ps]
def seg_cross(a,b,c,d):
    def orient(p,q,r):
        v=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
        return (v>0)-(v<0)
    o1,o2,o3,o4=orient(a,b,c),orient(a,b,d),orient(c,d,a),orient(c,d,b)
    if o1!=o2 and o3!=o4 and 0 not in (o1,o2,o3,o4): return True
    return False
def score(pos, tree, E):
    bad=0
    segs=[(pos[p],pos[t],p,t) for p,t in E]
    for i in range(len(segs)):
        a,b,p1,t1=segs[i]
        # pass-through node check
        for n,(x,y) in pos.items():
            if n in (p1,t1): continue
            if a[0]<x<b[0]:
                yy=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
                if abs(yy-y)<0.45: bad+=1
        for j in range(i+1,len(segs)):
            c,d,p2,t2=segs[j]
            if len({p1,t1,p2,t2})<4: continue
            if seg_cross(a,b,c,d): bad+=1
    length=sum(abs(pos[p][1]-pos[t][1]) for p,t in E)
    return bad, length
def solve(tree, rows, iters=40000, seed=1):
    rnd=random.Random(seed)
    cols={}
    for t,c,ps in tree: cols.setdefault(c,[]).append(t)
    pos={}
    for c,ts in cols.items():
        slots=rnd.sample(range(1,rows+1),len(ts))
        for t,s in zip(ts,slots): pos[t]=(c,s)
    E=edges_of(tree)
    best=score(pos,tree,E); cur=best; bestpos=dict(pos)
    T=2.0
    for k in range(iters):
        c=rnd.choice(list(cols)); ts=cols[c]
        t=rnd.choice(ts); new=rnd.randint(1,rows)
        other=[u for u in ts if pos[u][1]==new]
        old=pos[t][1]
        pos[t]=(c,new)
        if other: pos[other[0]]=(c,old)
        s=score(pos,tree,E)
        val=lambda s: s[0]*100+s[1]
        if val(s)<=val(cur) or rnd.random()<pow(2.718,-(val(s)-val(cur))/T):
            cur=s
            if val(s)<val(best): best=s; bestpos=dict(pos)
        else:
            pos[t]=(c,old)
            if other: pos[other[0]]=(c,new)
        T=max(0.05,T*0.9998)
    return best,bestpos
if __name__=="__main__":
    rows=int(sys.argv[1]) if len(sys.argv)>1 else 6
    res=[]
    for seed in range(int(sys.argv[2]) if len(sys.argv)>2 else 6):
        b,p=solve(TREE,rows,seed=seed)
        res.append((b,seed,p))
        print(seed,b,flush=True)
    res.sort(key=lambda r:(r[0][0],r[0][1]))
    b,seed,p=res[0]
    print("BEST",b)
    cols={}
    for t,(c,r) in p.items(): cols.setdefault(c,[]).append((r,t))
    for c in sorted(cols): print(c, sorted(cols[c]))
    json.dump(p,open("/home/dabest/gamedev/plan/research/_work/spec/technology/layout_best.json","w"),indent=0)
