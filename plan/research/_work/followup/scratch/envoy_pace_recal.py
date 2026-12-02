# Re-run of plan/research/_work/spec/city-states/envoy_pace.py with technology.md
# section 11's recalibrated era ends (fuller model medians 45/67.5/91/112.5/136).
rates=[2,2,3,3,4,4]; cost=40
def run(bounds, pct=0):
    pts=0; env=0; era=0; out={}; era_env=0; era_turns=[]
    for t in range(1,201):
        while era<5 and t>=bounds[era]:
            era+=1; era_env+=1; era_turns.append(t)
        r=rates[era]*10
        r=r+(r*pct)//100
        pts+=r
        while pts>=cost*10:
            pts-=cost*10; env+=1; out.setdefault(env,t)
    return [out[k] for k in sorted(out)], era_turns
for name,b in (('old',[43,66,87,110,133]),('recal_up',[45,68,91,113,136]),('recal_down',[45,67,91,112,136]),('unmod_sim',[45,67,90,112,133])):
    o,e=run(b); print(name,'influence envoys',o,len(o),'era envoys at',e)
