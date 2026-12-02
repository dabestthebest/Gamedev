import math
from fractions import Fraction as F
def pow15(k): # POW15_X1000 approximates floor(k^1.5*1000)? use exact rounding check
    return int(math.floor((k**1.5)*1000 + 1e-9))
def round_half_up(num, den):
    # returns round(num/den) halves up, for positive
    return (2*num + den)//(2*den)
def cost(k, n, m=50):
    base = 20*10000 + 10*10*pow15(k)
    return 5*10*round_half_up(base*(1000 + m*(n-1)), 5*10*1000000)
for n in (1,4,6,8,12):
    row=[cost(k,n)//10 for k in (0,1,2,4,9,14,19,24,29)]
    tot=sum(cost(k,n) for k in range(20))//10
    print(n,row,tot)
for n in (6,8,12):
    print('rep',n,sum(cost(k,n,25) for k in range(20))//10)
# breakdown k=9 n=6
k,n,m=9,6,50
b=200; a=10*pow15(k)//100; c=(b+a)*m*(n-1)//1000
print('k9n6',cost(k,n),b,a,c,cost(k,n)-b-a-c)
k,n,m=9,8,25
a=10*pow15(k)//100; c=(b+a)*m*(n-1)//1000
print('rep k9n8',cost(k,n,m),b,a,c,cost(k,n,m)-b-a-c, 'norep',cost(k,n))
print('k1 n1..3',[cost(1,n) for n in (1,2,3)])
print('k2 n2',cost(2,2))
print('k4n6',cost(4,6))
print('k15 n1', cost(15,1), 'k2n1', cost(2,1), 'k1n3', cost(1,3), 'k1n2', cost(1,2))
