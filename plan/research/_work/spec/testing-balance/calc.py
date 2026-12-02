import math
# Poisson-binomial upper tail
def pb(ps):
    d=[1.0]
    for p in ps:
        n=[0.0]*(len(d)+1)
        for k,v in enumerate(d):
            n[k]+=v*(1-p); n[k+1]+=v*p
        d=n
    return d
d=pb([0.25]*120+[0.5]*40)
print("E", 120*.25+40*.5, "P(X>=80)", sum(d[80:]), "P(X>=70)", sum(d[70:]), "P(X>=75)",sum(d[75:]))
# example ratio 1.4 -> 70 wins
# KM median example
def km(times, events):
    # times sorted with event flag (1=milestone, 0=censored)
    data=sorted(zip(times,events))
    n=len(data); S=1.0; i=0
    while i<n:
        t=data[i][0]; d=0; c=0
        while i<n and data[i][0]==t:
            if data[i][1]: d+=1
            else: c+=1
            i+=1
        at_risk = n - (i - d - c)
        if d:
            S*= (1 - d/at_risk)
            print(t, at_risk, d, round(S,4))
            if S<=0.5: return t
    return None
print("KM", km([152,158,160,161,165,165,170,172],[1,1,1,0,1,0,1,0]))
# round1
def rhu(a,b): return (2*a+b)//(2*b)
print("warrior", rhu(10*300,55)/10)
print("medieval", 180*23/28)
print("space", 500*17/30)
print("wonder", rhu(10*1700, 98)/10)
