# Reproduce CS-060 for test scenario 1 with a scripted draw sequence.
types=['scientific','cultural','religious','trade','militaristic','industrial']
roster=[('cs.geneva','scientific'),('cs.antananarivo','cultural'),('cs.jerusalem','religious'),('cs.zanzibar','trade'),('cs.mogadishu','trade'),('cs.kabul','militaristic'),('cs.brussels','industrial'),('cs.auckland','industrial')]
draws=iter([2,4,0,1,0, 0,1,0,0,0,0, 0])
t=types[:]
for i in range(5,0,-1):
    j=next(draws); t[i],t[j]=t[j],t[i]
print('shuffled',t)
picks=[]
for ty in t:
    rows=[r for r,x in roster if x==ty]; picks.append(rows[next(draws)])
rest=[r for r,_ in roster if r not in picks]
for i in range(len(rest)-1,0,-1):
    j=next(draws); rest[i],rest[j]=rest[j],rest[i]
print('picks',picks); print('rest',rest)
for k in (3,5,6,7,8): print(k,(picks+rest)[:k])
