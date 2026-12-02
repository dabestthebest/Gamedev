import math
def cb(d):
    d=max(-100,min(100,d)); return round(3000*math.exp(d/25))
def rhu(a,b): return (2*a+b)//(2*b)
def dmg(d,roll): return max(1, rhu(cb(d)*roll, 10000))
def wp(hp,maxhp=100):
    pct=(100*hp)//maxhp; return min(10,(105-pct)//10)
# AI-560 strike scenario: strike 25
for name,cs,hp,adj,siege in [('W1',20,100,True,False),('C',25,100,False,True),('W2',20,20,False,False),('W2_49',20,49,False,False)]:
    sdef=cs+(10 if siege else 0)-wp(hp)
    d=25-sdef
    r90,r100,r110=dmg(d,90),dmg(d,100),dmg(d,110)
    certain = r90>=hp
    score = 1000 if certain else r100 + (30 if siege else 0) + (20 if adj else 0) + (10 if hp<50 else 0)
    print(name,'wp',wp(hp),'sdef',sdef,'d',d,'r90/100/110',r90,r100,r110,'certain',certain,'score',score)
# AI-880 Free City strike: just lowest HP
# Upgrade cost
print('upgrade archer->xbow', max(15, ((10+2*(145-50))//5)*5))
# Monument price
print('monument price', (4*math.ceil(500/10)*100)//100)
print('warrior price', (4*math.ceil(300/10)*100)//100)
# Patronage
missing=max(1, math.ceil((250-150)/10)); price=80+15*missing
print('missing',missing,'price',price, 'gold515 ok', price <= 0.5*(515-55), 'gold514 ok', price <= 0.5*(514-55))
# Pantheon values (domination: food 1.5 prod 1.5)
fert=1.5*0.1*4 + 40*4/20
sea=1.5*2
cpg=1.5*0.3*0.25*6
forge=1.5*0.25*0.2*6
print('fert',fert,'sea',sea,'cpg',cpg,'forge',forge)
# levy
print('levy', max(30, (30+50)*100//100))
# trade
print('switch threshold', 9.25*1.25)
