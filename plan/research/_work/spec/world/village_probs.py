from fractions import Fraction as F
W = [("gold",20),("faith",10),("culture",10),("eureka",15),("map",10),("population",8),("builder",7),("trader",5),("scout",5),("experience",10)]
def probs(items):
    tot = sum(w for _,w in items)
    out = {}
    for n,w in items:
        p = F(w,tot)
        for m,v in items:
            if m==n: continue
            p += F(v,tot)*F(w,tot-v)
        out[n]=p
    return out
p = probs(W)
for n,w in W:
    print(n, w, f"{float(p[n])*100:.1f}")
print("sum", float(sum(p.values())))
# early Ancient, turn ~5: no trader (no wheel) -> eligible 9
W2=[x for x in W if x[0]!="trader"]
p2=probs(W2)
print("no trader:")
for n,w in W2: print(n,w,f"{float(p2[n])*100:.1f}")
# expected villages per civ
for land in (500, 691, 900):
    print(land, round(land*0.02))
