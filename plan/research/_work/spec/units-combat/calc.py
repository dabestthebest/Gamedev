"""Scratch numbers for units-combat.md. Run: python3 -I calc.py"""
import math
T = {d: round(3000*math.exp(d/25)) for d in range(-100, 101)}
def rhu(a, b):  # roundHalfUp(a/b)
    return (2*a + b)//(2*b)
def dmg(d, roll=100, hp=10**9):
    d = max(-100, min(100, d))
    return min(hp, max(1, rhu(T[d]*roll, 10000)))
def wound(hp, mx=100):
    p = (100*hp)//mx
    return max(0, min(10, (105-p)//10))
print("anchors d: base_x100 min exp max")
for d in [-40,-36,-33,-30,-28,-25,-20,-18,-17,-15,-13,-12,-10,-8,-7,-5,-3,-2,0,2,3,5,7,8,10,12,13,15,17,18,20,25,28,30,33,36,40]:
    print(d, T[d], dmg(d,90), dmg(d), dmg(d,110))
print("ends", T[-100], T[100], dmg(-100,90))
print("wound", [(h, wound(h)) for h in (100,96,95,90,86,85,50,30,10,1)])
print("city wound", [(h, wound(h,200)) for h in (200,199,191,190,100,50,1)])
# scenarios
print("sword vs fort warrior hills", dmg(35-27), dmg(27-35))
print("archer vs city 26", dmg(25-17-26), rhu(dmg(25-17-26)*50,100))
print("catapult vs city 40", dmg(35-40))
print("sword vs city 40 walls", dmg(35-40), rhu(dmg(35-40)*50,100), dmg(40-35))
print("galley vs embarked 15", dmg(30-15))
print("city strike 25 vs catapult 35", dmg(25-35))
print("barb +5", dmg(25-20), dmg(20-25))
print("flank sword 35+4 vs spear 25 +5 melee vs anticav", dmg(35+5+4-25), dmg(25-44))
print("trebuchet 45 vs city 55", dmg(45-55), dmg(45-49))
print("frigate 55 vs city 58", dmg(55-58), rhu(dmg(55-58)*50,100))
print("artillery 80 vs mod city 81", dmg(80-81))
print("MaA 45 vs med walls 55 ->15%", dmg(45-55), rhu(dmg(45-55)*15,100), dmg(55-45))
print("warrior30hp", dmg((20-7)-20), dmg(20-(20-7)))
print("knight vs pikeman", dmg(50-(45+10)), dmg(55-50))
print("both die test: warrior 10hp vs warrior 12hp", dmg(20-10-(20-9)), wound(10), wound(12))
print("tank vs AT", dmg(85-85-10+10))
print("city vs barb", dmg(23+5-20))
print("musket rolls", dmg(55-45,93), dmg(45-55,107))
# upgrade costs
C = dict(warrior=30, swordsman=70, man_at_arms=130, musketman=190, line_infantry=290, infantry=345,
 spearman=50, pikeman=130, pike_and_shot=200, at_crew=320, archer=50, crossbowman=145, field_cannon=265, machine_gun=345,
 catapult=95, trebuchet=160, bombard=225, artillery=345, horseman=65, courser=160, cavalry=265, heavy_chariot=50, knight=175,
 cuirassier=265, tank=385, galley=50, caravel=190, ironclad=305, destroyer=385, quadrireme=95, frigate=225, battleship=345,
 eagle_warrior=50, legion=90)
lines = [["warrior","swordsman","man_at_arms","musketman","line_infantry","infantry"],["spearman","pikeman","pike_and_shot","at_crew"],
 ["archer","crossbowman","field_cannon","machine_gun"],["catapult","trebuchet","bombard","artillery"],["horseman","courser","cavalry"],
 ["heavy_chariot","knight","cuirassier","tank"],["galley","caravel","ironclad","destroyer"],["quadrireme","frigate","battleship"]]
def up(a,b): 
    g = 10 + 2*(C[b]-C[a]); g = g - g%5; return max(15, g)
for L in lines:
    print(" -> ".join(f"{a}->{b}:{up(a,b)}" for a,b in zip(L,L[1:])))
print("warrior->maa", up("warrior","man_at_arms"), "warrior->musket", up("warrior","musketman"), "eagle->sword", up("eagle_warrior","swordsman"), "legion->maa", up("legion","man_at_arms"), "warrior->legion", up("warrior","legion"))
print("honor -33%:", max(15, (90*67//100)//5*5))
