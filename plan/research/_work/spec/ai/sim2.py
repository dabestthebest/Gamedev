# Revised table 3.15 simulateSiege (ai.md revision 2), exact integer rules.
import math, sys
def cb(d):
    d=max(-100,min(100,d)); return round(3000*math.exp(d/25))
def rhu(a,b): return (2*a+b)//(2*b)
def D(d): return max(1, rhu(cb(d)*100, 10000))
def wp(hp,maxhp=100):
    pct=(100*hp)//maxhp; return min(10,(105-pct)//10)
MELEE=('melee','ac')
CAPT=('melee','ac','cav')
def sim(army, city, defenders=(), turns=8, steel=False, ships_ok=True, verbose=False):
    a=[dict(u, id=i, ret=0, dead=False) for i,u in enumerate(army)]
    hp=city['hp']; walls=city['walls']; tier=city['tier']
    has_siege=any(u['cls']=='siege' for u in a)
    lost=0
    def standing(): return walls>0 and hp>0
    def ccs():
        wall=(3*tier if (standing() and not steel) else 0)
        return city['base']+wall-wp(hp,200)
    def active(u): return u['hp']>0 and u['ret']==0
    for t in range(1,turns+1):
        attacked=set(); bombarded=False
        for u in a:
            if active(u) and u['cls']=='siege':
                d=D(u['bomb']-wp(u['hp'])-ccs())
                if standing(): walls=max(0,walls-max(1,rhu(d*100,100)))
                else: hp=max(0,hp-d)
                attacked.add(u['id']); bombarded=True
        for u in a:
            if active(u) and u['cls']=='ranged':
                d=D(u['rs']-17-wp(u['hp'])-ccs())
                if standing(): walls=max(0,walls-max(1,rhu(d*50,100)))
                else: hp=max(0,hp-d)
                attacked.add(u['id'])
        def cap_possible():
            return any(active(u) and u['cls'] in CAPT and u['id'] not in attacked for u in a)
        captured = hp==0 and cap_possible()
        if not captured:
            for u in a:
                if not active(u) or u['cls'] not in CAPT: continue
                if standing():
                    if u['cls'] not in MELEE or tier!=1: continue
                    if has_siege and not bombarded: continue
                S=u['cs']-wp(u['hp']); c=ccs()
                d=D(S-c); r=D(c-S)
                if r >= u['hp']-10: continue
                if standing(): walls=max(0,walls-max(1,rhu(d*50,100)))
                else: hp=max(0,hp-d)
                u['hp']-=r; attacked.add(u['id'])
                if hp==0:
                    if u['hp']>0 or cap_possible(): captured=True; break
        if verbose: print(' t',t,'walls',walls,'hp',hp,[x['hp'] for x in a], 'ret',[x['ret'] for x in a])
        if captured: return t,lost
        # step 5 defence
        if standing():
            al=[u for u in a if active(u)]
            if al:
                tgt=min(al,key=lambda u:(u['hp'],u['id']))
                sdef=u_def=tgt['cs']+(10 if tgt['cls']=='siege' else 0)-wp(tgt['hp'])
                tgt['hp']-=min(tgt['hp'],D(city['strike']-sdef))
        for s in defenders:
            al=[u for u in a if active(u)]
            if not al: break
            tgt=min(al,key=lambda u:(u['hp'],u['id']))
            tgt['hp']-=min(tgt['hp'],D(s - (tgt['cs']-wp(tgt['hp']))))
        # step 6
        for u in a:
            if u['hp']<=0 and not u['dead']: u['dead']=True; lost+=1
        for u in a:
            if u['hp']<=0: continue
            if u['ret']>0: u['ret']-=1; u['hp']=min(100,u['hp']+10)
            elif u['hp']<30: u['ret']=2
        # step 7
        mel=sum(1 for u in a if active(u) and u['cls'] in CAPT)
        if not (mel>=3 and ships_ok): hp=min(200,hp+20)
        if verbose: print('  end',t,'walls',walls,'hp',hp,[x['hp'] for x in a],'ret',[x['ret'] for x in a])
    return None,lost
SW=dict(cls='melee',cs=35); AR=dict(cls='ranged',cs=15,rs=25); CA=dict(cls='siege',cs=25,bomb=35)
WA=dict(cls='melee',cs=20)
for u in (SW,AR,CA,WA): u['hp']=100
print('scenario 4:', sim([SW,SW,SW,AR,CA,CA], dict(base=37,tier=1,walls=75,hp=200,strike=25), verbose=True))
print('scenario 5:', sim([WA,WA,WA,WA,AR,AR], dict(base=31,tier=1,walls=75,hp=200,strike=25), verbose=True))
