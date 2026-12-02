import math
def contrib(pop,d,pct=100): return (pop*(7-d)*pct)//10
def tdiv(a,b): q=abs(a)//abs(b); return q if (a>=0)==(b>0) else -q
def P(D,F,cap=10):
    raw=tdiv(10*(D-F),min(D,F)+5); return raw,max(-cap,min(cap,raw))
def turns(v,d): return math.ceil(v/-d) if d<0 else None
# 1
D=contrib(1,0);F=contrib(6,4)+contrib(8,5);print("s1",D,F,P(D,F),turns(100,-10),turns(100,-7))
# 2
F=contrib(10,4)
for name,pct in [("N",100),("D",50),("G",150)]:
    D=contrib(4,0,pct)+contrib(8,4,pct);print("s2",name,D,F,P(D,F))
# 3
D=contrib(6,0);F=contrib(12,4)+contrib(9,4)+contrib(13,5);r,p=P(D,F);print("s3",D,F,r,p,"ung",p-5,turns(60,p-5),"gar",p+3,turns(60,p+3))
DG=contrib(6,0,150);print("s3 golden",DG,P(DG,F),P(DG,F)[1]+3)
# honor
print("s17/21 honor gar",p+3+3,"ung",p+3,turns(60,p+3)); print("s21 repr gar",p+3+2,"ung",p-5+2,turns(60,p-5+2))
# 4
s=-10-6-5-3-4;print("s4",s)
# 6
D=contrib(4,0);FA=contrib(12,4)+contrib(10,5);FB=contrib(6,5,150);print("s6",D,FA,FB,P(D,FA),5+P(D,FA)[1],P(D,FB),5+P(D,FB)[1])
# 13
print("s13",P(70,180))
# 16
print("s16",P(70,contrib(5,5)),P(70,contrib(6,5)))
# settler
print("tooltip",P(70,140))
# 15
print("s15",turns(20,-10),turns(40,-10))
# 20
print("s20",min(100,30+50),turns(80,-10),min(100,50+25),min(100,90+25))
