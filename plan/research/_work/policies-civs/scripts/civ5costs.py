# Civ V policy cost tables, standard speed, Prince+ difficulty
import math
def vanilla(k,n):   # release Sep 2010 (Mathematics of Civ V wiki): (25+(6k)^1.7)*(1+0.3(n-1)), round to 5
    c=(25+(6*k)**1.7)*(1+0.3*(n-1)); return int(5*round(c/5))
def patched(k,n,m=0.15): # June 2011 patch on (Dethrin CFC 446603): (25+(3k)^2.01)*(1+0.15(n-1)), floor to 5
    c=(25+(3*k)**2.01)*(1+m*(n-1)); return int(c-(c%5))
for name,f in [('vanilla 30%/city',vanilla),('2011-G&K 15%/city',patched),('BNW 10%/city',lambda k,n:patched(k,n,0.10))]:
    print(name)
    for n in (1,2,4,6,8,12):
        costs=[f(k,n) for k in range(30)]
        print('  cities',n,'| 1st',costs[0],'10th',costs[9],'20th',costs[19],'30th',costs[29],'| sum20',sum(costs[:20]),'sum30',sum(costs))
