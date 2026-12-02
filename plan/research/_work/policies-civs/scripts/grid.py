import policysim as ps
ps.PROFILES['unfocused']=(2.0,45.0,1.6,[(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)])
ps.PROFILES['balanced']=(2.5,75.0,1.65,[(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)])
res=[]
for B in (10,15,20,25,30,40):
  for A in (2,3,4,5,6,8,10,12,15,20,25,30):
    for E in (0.9,1.0,1.1,1.2,1.3,1.4,1.5,1.6,1.7):
      M=0.05
      f=ps.run('focused',B,A,E,M); u=ps.run('unfocused',B,A,E,M)
      if len(f)<20: continue
      f20=f[19]; f1=f[0]; f5=f[4]
      u165=sum(1 for x in u if x<=f20)
      u200=sum(1 for x in u if x<=200)
      if 155<=f20<=172 and f1<=10 and f5<=45:
        res.append((abs(u165-10),u165,u200,B,A,E,f1,f5,f[9],f[14],f20))
res.sort()
for r in res[:25]: print(r)
