# Envoy timeline from influence alone, plus era envoys, for the CS draft.
import sys
rates=[2,2,3,3,4,4]; cost=40
def run(bounds, pct=0, consulates_from=None):
    pts=0; env=0; era=0; out={}; era_env=0
    for t in range(1,201):
        while era<5 and t>=bounds[era]:
            era+=1; era_env+=1
        r=rates[era]*10
        p=pct + (50 if consulates_from and t>=consulates_from else 0)
        r=r+ (r*p)//100
        pts+=r
        while pts>=cost*10:
            pts-=cost*10; env+=1; out.setdefault(env,t)
    return out, era_env
sci=[43,66,87,110,133]   # civ enters Classical at T43, etc.
bal=[43,67,93,119,145]
for name,b in (('science',sci),('balanced',bal)):
    o,e=run(b); print(name,'influence envoys at turns',[o[k] for k in sorted(o)],'era envoys',e)
o,e=run(bal,consulates_from=80); print('balanced+Consulates T80',len(o),[o[k] for k in sorted(o)])
