def r5(x): return ((2*x + 50)//100)*50  # nearest multiple of 50, halves up
def pct(x,p): return x*p//100
for e in range(6):
    c1 = r5(750*(100+60*e)//100)
    d = r5(pct(c1,60))
    u = r5(pct(c1,50)); ud = r5(pct(d,50))
    print(e, c1//10, d//10, u//10, ud//10)
import math
for m in (10,11):
    print(m, (20+m*3**1.5)*1.15)
