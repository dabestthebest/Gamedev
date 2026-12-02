def price(d,t,e):
    x=(20*(d-1)+5*t)*(100+10*e)
    return 5*((x+250)//500)
for e in range(6):
    print(e,[price(d,t,e) for d in (2,3,4) for t in (0,6,12)])
print('d2t1 classical',price(2,1,1))
print('classical t6 d3',price(3,6,1),'ancient d4',price(4,0,0),'d2',price(2,0,0),'ren t10 d2',price(2,10,3))
import math
def ftg(n):
    return round(0.8*(15+8*(n-1)+(n-1)**1.5))
print([ftg(n) for n in range(1,11)])
for N in range(1,13): print(N, (N*(N-1)*10)//2, end='; ')
