import policysim as ps
ps.PROFILES.clear()
ps.PROFILES.update({
  'focused6':  (3.0,130.0,1.7,[(0,1),(12,2),(25,3),(35,4),(45,5),(60,6)]),
  'focused-tall4': (3.0,105.0,1.7,[(0,1),(12,2),(25,3),(35,4)]),
  'focused-wide9': (3.0,165.0,1.7,[(0,1),(12,2),(22,3),(30,4),(38,5),(48,6),(60,7),(75,8),(90,9)]),
  'balanced7': (2.5,75.0,1.65,[(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)]),
  'unfocused7':(2.0,42.0,1.5,[(0,1),(12,2),(22,3),(32,4),(42,5),(55,6),(70,7)]),
  'conqueror13':(2.0,60.0,1.6,[(0,1),(10,2),(20,3),(28,4),(36,5),(45,6),(60,7),(80,9),(100,11),(130,13)]),
})
import sys
for p in sys.argv[1:]:
    B,A,E,M=[float(x) for x in p.split(',')]
    ps.report(B,A,E,M)
    # culture per turn table
print('culture/turn by turn:')
for name,(c0,c1,ex,s) in ps.PROFILES.items():
    print(f'  {name:14s}', [round(ps.curve(t,c0,c1,ex),1) for t in (10,25,50,75,100,125,150,175,200)])
