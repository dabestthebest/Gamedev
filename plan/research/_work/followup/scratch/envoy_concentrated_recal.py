# Re-run of plan/research/_work/spec/city-states/envoy_concentrated.py with
# technology.md section 11's recalibrated era ends (45/67.5/91/112.5/136).
rates=[2,2,3,3,4,4]; cost=40
def timeline(bounds, first_meet_turn=None):
    pts=0; era=0; env=0; hits={}
    for t in range(1,201):
        if first_meet_turn is not None and t==first_meet_turn: env+=1; hits.setdefault(env,t)
        while era<5 and t>=bounds[era]:
            era+=1; env+=1; hits.setdefault(env,t)
        pts+=rates[era]*10
        while pts>=cost*10:
            pts-=cost*10; env+=1; hits.setdefault(env,t)
    return hits
for name,b in (('recal_up',[45,68,91,113,136]),('recal_down',[45,67,91,112,136])):
    for fm in (None,12):
        h=timeline(b,fm)
        print(name,'firstMeet' if fm else 'noFirstMeet','tier2 (3) T%d'%h[3],'tier3 (6) T%d'%h[6])
