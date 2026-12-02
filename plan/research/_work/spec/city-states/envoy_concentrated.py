# Tier timing when every envoy goes to one city-state (review fix, CS derivation).
rates=[2,2,3,3,4,4]; cost=40
def timeline(bounds, first_meet_turn=None):
    pts=0; era=0; env=0; hits={}
    if first_meet_turn is not None: pass
    for t in range(1,201):
        if first_meet_turn is not None and t==first_meet_turn: env+=1; hits.setdefault(env,t)
        while era<5 and t>=bounds[era]:
            era+=1; env+=1; hits.setdefault(env,t)
        pts+=rates[era]*10
        while pts>=cost*10:
            pts-=cost*10; env+=1; hits.setdefault(env,t)
    return hits
for name,b in (('science',[43,66,87,110,133]),('balanced',[43,67,93,119,145])):
    for fm in (None,12):
        h=timeline(b,fm)
        print(name,'firstMeet' if fm else 'noFirstMeet','tier2 (3) T%d'%h[3],'tier3 (6) T%d'%h[6])
