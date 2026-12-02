import math
def cb(d):
    d=max(-100,min(100,d)); return round(3000*math.exp(d/25))
def rhu(a,b): return (2*a+b)//(2*b)
def dmg(d, roll=100): return max(1, rhu(cb(d)*roll, 10000))
def wp(hp,maxhp=100):
    pct=(100*hp)//maxhp; return min(10,(105-pct)//10) if pct<=100 else 0
def power(cs): return round(100*math.exp(cs/12.5))
print("power", {c:power(c) for c in (10,15,20,25,28,30,35,36,40,45,50,55,65,75,85)})
# kill planner example: enemy warrior 30 HP on flat; own archer RS25
print("archer vs warrior30", 25-(20-wp(30)), dmg(25-(20-wp(30))), dmg(25-(20-wp(30)),90))
# siege sim
def sim(army, city, defenders=(), turns=8, coastal_ships_ok=True, verbose=False):
    # army: list of dict(cls, cs, rs, bomb, hp)
    a=[dict(u) for u in army]
    for u in a: u.setdefault('ret',0)
    hp=city['hp']; walls=city['walls']; tier=city['tier']
    lost=0
    for t in range(1,turns+1):
        def ccs():
            base=city['base']+(3*tier if walls>0 else 0)
            return base-wp(hp,200)
        captured=False
        attacked=set()
        # bombard
        for i,u in enumerate(a):
            if u['hp']<=0 or u['ret']>0: continue
            if u['cls']=='siege':
                s=u['bomb']-wp(u['hp']); d=dmg(s-ccs())
                if walls>0: walls=max(0,walls-max(1,rhu(d*100,100)))
                else: hp=max(0,hp-d)
                attacked.add(i)
        for i,u in enumerate(a):
            if u['hp']<=0 or u['ret']>0: continue
            if u['cls']=='ranged':
                s=u['rs']-17-wp(u['hp']); d=dmg(s-ccs())
                if walls>0: walls=max(0,walls-max(1,rhu(d*50,100)))
                else: hp=max(0,hp-d)
                attacked.add(i)
        def capture_possible():
            return any(u['hp']>0 and u['ret']==0 and u['cls'] in('melee','ac','cav') and i not in attacked for i,u in enumerate(a))
        if hp==0 and capture_possible(): captured=True
        if not captured:
            for i,u in enumerate(a):
                if u['hp']<=0 or u['ret']>0 or u['cls'] not in ('melee','ac','cav'): continue
                if walls>0 and not (tier==1 and u['cls'] in ('melee','ac')): continue
                s=u['cs']-wp(u['hp']); c=ccs()
                d=dmg(s-c); r=dmg(c-s)
                if r >= u['hp']-10: continue
                rate = 100 if walls==0 else (50 if (tier==1 and u['cls'] in('melee','ac')) else 15)
                if walls>0: walls=max(0,walls-max(1,rhu(d*rate,100)))
                else: hp=max(0,hp-d)
                u['hp']-=r; attacked.add(i)
                if hp==0 and u['hp']>0: captured=True; break
                if hp==0 and capture_possible(): captured=True; break
        if verbose: print(t,'walls',walls,'hp',hp,[x['hp'] for x in a])
        if captured: return t,lost
        # defender phase
        alive=[u for u in a if u['hp']>0 and u['ret']==0]
        if walls>0 and alive:
            tgt=min(alive,key=lambda u:u['hp'])
            sdef=tgt['cs']+(10 if tgt['cls']=='siege' else 0)-wp(tgt['hp'])
            tgt['hp']-=dmg(city['strike']-sdef)
        for dfn in defenders:
            alive=[u for u in a if u['hp']>0 and u['ret']==0]
            if not alive: break
            tgt=min(alive,key=lambda u:u['hp'])
            tgt['hp']-=dmg(dfn-(tgt['cs']-wp(tgt['hp'])))
        for u in a:
            if u['hp']<=0 and not u.get('dead'): u['dead']=True; lost+=1
        # retreat & heal
        for u in a:
            if u['hp']<=0: continue
            if u['ret']>0:
                u['ret']-=1; u['hp']=min(100,u['hp']+10)
            elif u['hp']<30: u['ret']=2
        mel=sum(1 for u in a if u['hp']>0 and u['ret']==0 and u['cls'] in('melee','ac','cav'))
        if not (mel>=3 and coastal_ships_ok): hp=min(200,hp+20)
    return None,lost
SW=dict(cls='melee',cs=35,hp=100); AR=dict(cls='ranged',cs=15,rs=25,hp=100); CA=dict(cls='siege',cs=25,bomb=35,hp=100)
city=dict(base=37,tier=1,walls=75,hp=200,strike=25)
print("classical", sim([SW,SW,SW,AR,CA,CA],city,verbose=True))
print("classical no siege 4sw2ar", sim([SW,SW,SW,SW,AR,AR],city,verbose=False))
WA=dict(cls='melee',cs=20,hp=100); AR=dict(cls='ranged',cs=15,rs=25,hp=100)
town=dict(base=20,tier=0,walls=0,hp=200,strike=15)  # warrior garrison: max(20-10,20)=20, no walls
print("ancient town", sim([WA,WA,WA,WA,AR,AR],town,verbose=True))
# medieval: 3 MaA + Knight + Crossbow + 2 Treb vs CS 55 (base 49 + 6 walls) walls 150 tier2 strike 40
MA=dict(cls='melee',cs=45,hp=100); KN=dict(cls='cav',cs=50,hp=100); XB=dict(cls='ranged',cs=30,rs=40,hp=100); TR=dict(cls='siege',cs=35,bomb=45,hp=100)
med=dict(base=49,tier=2,walls=150,hp=200,strike=40)
print("medieval 2treb", sim([MA,MA,MA,KN,XB,TR,TR],med,verbose=True))
print("medieval 1treb", sim([MA,MA,MA,KN,XB,XB,TR],med))
