# Crude passive-pressure model for the proposed rules. Indicative only.
import math
B=8; RANGE=10
def followers(press, pop):
    tot=sum(press.values())
    raw={k:pop*v/tot for k,v in press.items()}
    f={k:int(math.floor(x)) for k,x in raw.items()}
    rem=pop-sum(f.values())
    for k in sorted(raw,key=lambda k:raw[k]-f[k],reverse=True)[:rem]: f[k]+=1
    return f
def majority(press,pop):
    f=followers(press,pop)
    k=max(f,key=f.get)
    return k if k!='none' and f[k]*2>pop else None
class City:
    def __init__(s,name,pos,pop,founded,owner,holysite=False):
        s.name,s.pos,s.pop,s.founded,s.owner,s.hs=name,pos,pop,founded,owner,holysite
        s.press={'none':100*pop}; s.holy=None; s.grow_t=0; s.maj=None
def dist(a,b): return abs(a[0]-b[0])+abs(a[1]-b[1])  # stand-in for hex distance
def out_pressure(c):
    if c.maj is None: return 0
    p=B*(2 if c.hs else 1)*(2 if c.holy==c.maj else 1)
    return p
def run(cities, events, routes, T=120, scripture=set()):
    log={}
    for t in range(1,T+1):
        for ev in events.get(t,[]): ev(cities)
        live=[c for c in cities if c.founded<=t]
        add={c.name:{} for c in live}
        for c in live:
            if c.holy: add[c.name][c.holy]=add[c.name].get(c.holy,0)+5*B
            for o in live:
                if o is c or o.maj is None: continue
                if dist(o.pos,c.pos)<=RANGE:
                    v=out_pressure(o)*(1.5 if o.maj in scripture else 1)
                    add[c.name][o.maj]=add[c.name].get(o.maj,0)+v
        for (a,b) in routes:
            A=[c for c in live if c.name==a]; Bc=[c for c in live if c.name==b]
            if A and Bc:
                A,Bc=A[0],Bc[0]
                if A.maj: add[Bc.name][A.maj]=add[Bc.name].get(A.maj,0)+B
                if Bc.maj: add[A.name][Bc.maj]=add[A.name].get(Bc.maj,0)+B
        for c in live:
            for k,v in add[c.name].items(): c.press[k]=c.press.get(k,0)+v
            c.grow_t+=1
            if c.grow_t>=4+c.pop and c.pop<14:
                c.pop+=1; c.grow_t=0
                key=c.maj or 'none'; c.press[key]=c.press.get(key,0)+100
            new=majority(c.press,c.pop)
            if new!=c.maj:
                log.setdefault(c.name,[]).append((t,new,c.pop)); c.maj=new
    return log
def found(cname,rel):
    def f(cs):
        c=[x for x in cs if x.name==cname][0]
        c.holy=rel
        tot=sum(c.press.values()); c.press[rel]=c.press.get(rel,0)+tot  # founding: religion gets pressure equal to all existing (instant majority)
    return f
def missionary(cname,rel,amount=400,erode=0.25):
    def f(cs):
        c=[x for x in cs if x.name==cname][0]
        for k in list(c.press):
            if k!=rel and k!='none': c.press[k]*=(1-erode)
        c.press[rel]=c.press.get(rel,0)+amount
    return f
if __name__=='__main__':
    def mk():
        return [City('H',(0,0),4,1,'A',True),City('A2',(5,0),2,12,'A'),City('A3',(0,8),1,24,'A'),
                City('A4',(9,3),1,40,'A'),City('X1',(9,0),3,1,'B',True),City('X2',(14,2),2,15,'B'),
                City('Y1',(-12,0),3,1,'C',True),City('Y2',(-6,5),2,18,'C')]
    print('Scenario 1: A founds R1 at T35 in H; C founds R2 at T50 in Y1; no missionaries, no routes')
    cs=mk(); log=run(cs,{35:[found('H','R1')],50:[found('Y1','R2')]},[])
    for k,v in log.items(): print(' ',k,v)
    print('Scenario 2: same + trade route H<->X2 from T40 + R2 missionary (2 charges) on A2 at T70,T71')
    cs=mk(); log=run(cs,{35:[found('H','R1')],50:[found('Y1','R2')],70:[missionary('A2','R2')],71:[missionary('A2','R2')]},[('H','X2')])
    for k,v in log.items(): print(' ',k,v)
    print('Scenario 3: as 1 but A has Scripture (+50%) from T60')
    cs=mk(); log=run(cs,{35:[found('H','R1')],50:[found('Y1','R2')]},[],scripture={'R1'})
    for k,v in log.items(): print(' ',k,v)
    # pressure in a typical established city at T100
    print('Final pressures scenario 3:')
    for c in cs: print('  ',c.name,c.pop,{k:int(v) for k,v in c.press.items()})
