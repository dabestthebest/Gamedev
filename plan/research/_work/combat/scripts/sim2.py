import importlib.util,sys
spec=importlib.util.spec_from_file_location("s","/home/dabest/gamedev/plan/research/_work/combat/scripts/sim.py")
import io,contextlib
buf=io.StringIO()
with contextlib.redirect_stdout(buf):
    s=importlib.util.module_from_spec(spec); spec.loader.exec_module(s)
for m in (0.5,0.33,0.25):
    s.WALLMULT['m'][1]=m; s.WALLMULT['a'][1]=m
    print("== melee vs Ancient Walls multiplier",m)
    # warrior garrison, capital: base max(15,20)=20 +3 walls +3 capital = 26
    print(s.siege(" A3 walled capital CS26 vs 4 Warrior+2 Archer",26,1,75,25,['Warrior']*4+['Archer']*2))
    print(s.siege(" A5 walled capital CS26 vs 5 Warrior+2 Archer, besieged",26,1,75,25,['Warrior']*5+['Archer']*2,besieged=True))
    # ancient-era city with walls, archer garrison: base max(15,15)=15+3 = 18 (non-capital)
    print(s.siege(" A6 walled town CS18 (archer garrison) vs 3 Warrior+1 Archer",18,1,75,25,['Warrior']*3+['Archer']))
    # classical: walled city garrisoned by spearman: base max(25,25)=25+3+2=30
    print(s.siege(" C4 walled city CS30 vs 3 Sword+2 Archer",30,1,75,25,['Swordsman']*3+['Archer']*2))
    # garrisoned by swordsman: 35+3+2 = 40
    print(s.siege(" C5 walled city CS40 (sword garrison) vs 3 Sword+2 Archer",40,1,75,25,['Swordsman']*3+['Archer']*2))
    print(s.siege(" C6 walled city CS40 (sword garrison) vs 3 Sword+2 Catapult",40,1,75,25,['Swordsman']*3+['Catapult']*2))
    print(s.siege(" C7 walled city CS40 (sword garrison) vs 4 Sword+3 Catapult",40,1,75,25,['Swordsman']*4+['Catapult']*3))
