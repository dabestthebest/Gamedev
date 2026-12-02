"""Reference arithmetic for TECH test scenarios (integer tenths)."""
CATCHUP=30; OVERFLOW_TURNS=5
def eff(base10,e,n,k): return base10*(100-e)*n//(100*n+CATCHUP*k)
def step(S10,progress,cost,bank=0,bonus=0):
    gain=S10*(100+bonus)//100+bank
    p=progress+gain
    if p>=cost:
        ex=p-cost; return ("done",min(ex,max(OVERFLOW_TURNS*S10,cost)))
    return ("prog",p)
print("T1 currency n4 k2:",eff(750,0,4,2))
print("T2 writing e30 n2 k1:",eff(400,30,2,1))
print("T2b writing e30 n2 k0:",eff(400,30,2,0))
print("T3:",step(125,330,eff(400,0,2,0)))
print("T4:",step(200,0,eff(400,0,2,0),bank=2000))
print("T5 math eureka n3:",eff(750,30,3,0), 600-eff(750,30,3,0))
print("T6 FI 40%:",eff(750,40,2,0))
print("T14 bonus:",step(100,0,10**6,bonus=10))
print("future:",[11100*(100+10*r)//100 for r in range(4)])
print("catchup max 2civ:",eff(1000,0,2,1),"4civ:",eff(1000,0,4,3))
print("fallback 30% of 1800:",1800*30//100)
print("medieval eureka+catchup n4 k3 e30:",eff(1800,30,4,3))
