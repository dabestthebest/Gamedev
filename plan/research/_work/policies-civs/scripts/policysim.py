# Policy pacing model for our 200-turn game.
# cost(k,n) = round5( (B + A*k**E) * (1 + M*(n-1)) ), k = policies already adopted (paid or free), n = cities
import sys, math
def curve(t, c0, c1, ex, T=200):  # culture per turn
    return c0 + (c1-c0)*(min(t,T)/T)**ex
PROFILES = {
  # name: (c0, c1, exponent, city schedule [(turn, cities)])
  'focused':    (3.0, 130.0, 1.7, [(0,1),(12,2),(25,3),(35,4),(45,5),(60,6)]),
  'balanced':   (2.5, 75.0, 1.7, [(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)]),
  'unfocused':  (2.0, 52.0, 1.7, [(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)]),
  'wide-war':   (2.0, 60.0, 1.7, [(0,1),(10,2),(20,3),(28,4),(36,5),(45,6),(60,7),(80,9),(100,11),(130,13)]),
  'tall4':      (3.0, 105.0, 1.7, [(0,1),(12,2),(25,3),(35,4)]),
}
def cities(sched,t):
    n=1
    for tt,c in sched:
        if t>=tt: n=c
    return n
def cost(k,n,B,A,E,M):
    c=(B + A*k**E)*(1+M*(n-1))
    return int(5*round(c/5)) if c>=10 else int(round(c))
def run(prof,B,A,E,M,turns=220,repr_turn=None):
    c0,c1,ex,sched=PROFILES[prof]
    store=0.0; k=0; times=[]
    for t in range(1,turns+1):
        store+=curve(t,c0,c1,ex)
        n=cities(sched,t)
        m=M*(0.5 if (repr_turn is not None and t>=repr_turn) else 1)
        while store>=cost(k,n,B,A,E,m):
            store-=cost(k,n,B,A,E,m); k+=1; times.append(t)
    return times
def report(B,A,E,M):
    print(f'B={B} A={A} E={E} M={M}')
    print('  costs @6 cities:',[cost(k,6,B,A,E,M) for k in (0,1,2,4,9,14,19,24,29)], ' (k=0,1,2,4,9,14,19,24,29)')
    print('  sum of first 20 @6 cities:',sum(cost(k,6,B,A,E,M) for k in range(20)))
    for p in PROFILES:
        ts=run(p,B,A,E,M)
        def at(i): return ts[i-1] if len(ts)>=i else '-'
        cnt=lambda T: sum(1 for x in ts if x<=T)
        print(f'  {p:10s} policy#1 T{at(1)}, #5 T{at(5)}, #10 T{at(10)}, #15 T{at(15)}, #20 T{at(20)}, #25 T{at(25)} | count@100 {cnt(100)} @150 {cnt(150)} @165 {cnt(165)} @180 {cnt(180)} @200 {cnt(200)}')
if __name__=='__main__':
    args=[float(x) for x in sys.argv[1:]]
    report(*args)
