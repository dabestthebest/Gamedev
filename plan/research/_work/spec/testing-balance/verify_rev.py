import math
def pb(ps):
    d=[1.0]
    for p in ps:
        n=[0.0]*(len(d)+1)
        for k,v in enumerate(d):
            n[k]+=v*(1-p); n[k+1]+=v*p
        d=n
    return d
d=pb([0.25]*120+[0.5]*40)
print("S5 E", 120*.25+40*.5, "P(X>=80)=%.2e"%sum(d[80:]), "P(X>=70)=%.3f"%sum(d[70:]))
# KM with tie rule: censored at same turn still at risk
def km(data, censored_at_risk=True):
    data=sorted(data); n=len(data); S=1.0; out=[]
    i=0; removed=0
    while i<n:
        t=data[i][0]; ev=sum(1 for x in data if x[0]==t and x[1]); ce=sum(1 for x in data if x[0]==t and not x[1])
        at_risk=n-removed if censored_at_risk else n-removed-ce
        if ev: S*=1-ev/at_risk; out.append((t,round(S,3)))
        removed+=ev+ce; i+=ev+ce
    return out
D=[(152,1),(158,1),(160,1),(161,0),(165,1),(165,0),(170,1),(172,0)]
print("S3 KM tie-at-risk", km(D,True))
print("S3 KM tie-removed", km(D,False))
def rhu(a,b): return (2*a+b)//(2*b)
print("S6 P1", rhu(3000,55)/10, "P4", rhu(41500,240)/10)
def round5(x): return 5*math.floor(x/5+0.5)
def round25(x): return 25*math.floor(x/25+0.5)
def limit(v, old, pct, grid):
    lo=old*(100-pct)/100; hi=old*(100+pct)/100
    if v<lo: v=grid*math.ceil(lo/grid - 1e-12)
    if v>hi: v=grid*math.floor(hi/grid + 1e-12)
    return v
raw=180*23/28; v=round5(raw); print("S7 raw %.1f round5 %d limited %d"%(raw,v,limit(v,180,30,5)))
print("S8 raw 13 limited", limit(13,10,30,1), "clamp", min(max(13,6),12))
raw=500*17/30; v=round25(raw); print("S9 raw %.1f round25 %d limited %d"%(raw,v,limit(v,500,30,25)))
raw=450*11/7; v=round25(raw); print("S14 raw %.1f round25 %d limited %d"%(raw,v,limit(v,450,30,25)))
print("126 case", limit(round5(126),180,30,5))
print("S11 row", 37%20, "shard", 37%8+1, "foci", [["science","culture","domination"][(37+i)%3] for i in range(4)])
print("smoke", 10*180, "rounds", 180/(10*180/4)*1000, "ms per round per core")
