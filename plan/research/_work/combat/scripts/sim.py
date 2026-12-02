import math
def dmg(diff, r=1.0):
    return max(1, min(100, round(30*math.exp(0.04*diff)*r)))
def wound(hp):
    return max(0, min(10, (100-hp+5)//10))
print("diff -> dmg (r=0.9 / 1.0 / 1.1):")
for d in (-30,-25,-20,-17,-15,-10,-7,-5,-3,0,3,5,7,10,15,17,20,25,30):
    print(f"  {d:+d}: {dmg(d,0.9)}/{dmg(d)}/{dmg(d,1.1)}")
print("wound penalty:", {h: wound(h) for h in (100,99,95,90,75,50,30,10,1)})

# class: m=melee a=anticav r=ranged s=siege lc=light cav hc=heavy cav rc=recon
U = {
 'Warrior':('m',20,0),'Scout':('rc',10,0),'Archer':('r',15,25),'Spearman':('a',25,0),
 'HvChariot':('hc',28,0),'Horseman':('lc',36,0),'Swordsman':('m',35,0),'Catapult':('s',25,35),
 'Crossbow':('r',30,40),'Knight':('hc',50,0),'Pikeman':('a',45,0),'ManAtArms':('m',45,0),
 'Courser':('lc',46,0),'Trebuchet':('s',35,45),
}
def cls_bonus(a,d):
    ca,cd=U[a][0],U[d][0]; b=0
    if ca=='m' and cd=='a': b+=5
    if ca=='a' and cd in('lc','hc'): b+=10
    return b
def strike(a,d,def_mod=0):
    ca,cs,rs=U[a]; cd,dcs,_=U[d]
    if ca in('r','s'):
        s=rs-(17 if ca=='s' else 0)
        return dmg(s-(dcs+def_mod)),0
    aS=cs+cls_bonus(a,d); dS=dcs+cls_bonus(d,a)+def_mod
    return dmg(aS-dS), dmg(dS-aS)
names=list(U)
for title,mod in (("OPEN TERRAIN, full HP",0),("DEFENDER FORTIFIED (+4) ON HILLS (+3)",7)):
    print(f"\n{title}: attacker(row) vs defender(col) = damage dealt/taken")
    print("%-10s"%""+"".join("%-9s"%n[:8] for n in names))
    for a in names:
        print("%-10s"%a+"".join("%-9s"%("%d/%d"%strike(a,d,mod)) for d in names))

# ---------------- city siege model (expected values, r=1) ----------------
WALLMULT={'m':{1:0.5,2:0.15,3:0.15},'a':{1:0.5,2:0.15,3:0.15},'lc':{1:.15,2:.15,3:.15},'hc':{1:.15,2:.15,3:.15},
          'r':{1:.5,2:.5,3:.5},'s':{1:1,2:1,3:1}}
def siege(label, cityCS, wallTier, wallHP, cityRS, attackers, besieged=False, maxturns=8):
    units=[[n,100] for n in attackers]; walls=wallHP; hp=200
    for t in range(1,maxturns+1):
        # siege first, then ranged, then melee
        order=sorted(units,key=lambda u:{'s':0,'r':1}.get(U[u[0]][0],2))
        for u in order:
            if u[1]<=0: continue
            n=u[0]; c,cs,rs=U[n]
            cpen=wound(round(100*hp/200)) if True else 0   # damaged city penalty
            dCS=cityCS-cpen
            if c in('r','s'):
                s=rs-(17 if c=='r' else 0)-wound(u[1])
                d=dmg(s-dCS)
                if walls>0: walls=max(0,walls-round(d*WALLMULT[c][wallTier]))
                else: hp=max(0,hp-d)
            else:
                if walls>0 and WALLMULT[c][wallTier]<0.5:  # melee won't bother vs strong walls
                    continue
                s=cs-wound(u[1]); 
                d=dmg(s-dCS); ret=dmg(dCS-s)
                if hp==0 and walls==0:
                    return f"{label}: CAPTURED turn {t}; survivors {[(x[0],x[1]) for x in units if x[1]>0]}"
                if walls>0: walls=max(0,walls-round(d*WALLMULT[c][wallTier]))
                else: hp=max(0,hp-d)
                u[1]-=ret
                if hp==0 and u[1]>0:
                    return f"{label}: CAPTURED turn {t}; survivors {[(x[0],x[1]) for x in units if x[1]>0]}"
        # city strike (needs walls) at weakest-CS live unit, prefer siege
        live=[u for u in units if u[1]>0]
        if not live: return f"{label}: attack FAILED turn {t} (all attackers dead)"
        if walls>0 and cityRS:
            tgt=sorted(live,key=lambda u:(U[u[0]][0]!='s',U[u[0]][1]))[0]
            tgt[1]-=dmg(cityRS-(U[tgt[0]][1]-wound(tgt[1])))
        if not besieged: hp=min(200,hp+20)
    return f"{label}: not captured after {maxturns} turns; walls {walls} hp {hp}; survivors {[(x[0],x[1]) for x in units if x[1]>0]}"

print()
# Ancient: defender knows Bronze Working (spearman 25 -> base 15) but garrisons a Warrior (20); capital +3
print(siege("A1 unwalled capital CS23, garrison warrior vs 3 Warrior+1 Archer",23,1,0,0,['Warrior']*3+['Archer']))
print(siege("A2 unwalled capital CS23 vs 3 Warrior+2 Archer",23,1,0,0,['Warrior']*3+['Archer']*2))
print(siege("A3 walled capital CS26 W75 RS25 vs 4 Warrior+2 Archer",26,1,75,25,['Warrior']*4+['Archer']*2))
print(siege("A4 walled capital CS26 W75 RS25 vs 3 HvChariot+2 Archer",26,1,75,25,['HvChariot']*3+['Archer']*2))
# Classical: defender knows Iron Working (sword 35 -> base 25); walls +3; 1 district +2 => 30; capital+3 => 33
print(siege("C1 walled city CS30 W75 RS25 vs 3 Sword+2 Catapult",30,1,75,25,['Swordsman']*3+['Catapult']*2))
print(siege("C2 walled capital CS33 W75 RS25 vs 3 Sword+2 Catapult",33,1,75,25,['Swordsman']*3+['Catapult']*2))
print(siege("C3 walled city CS30 W75 RS25 vs 4 Horseman (no siege)",30,1,75,25,['Horseman']*4))
print(siege("C4 walled city CS30 W75 RS25 vs 3 Sword+2 Archer (no siege)",30,1,75,25,['Swordsman']*3+['Archer']*2))
# Medieval: base 35 (MAA/Pike), walls 2 tiers +6, 2 districts +4 => 45; walls 150; RS 40
print(siege("M1 med-walled city CS45 W150 RS40 vs 3 MAA+2 Trebuchet",45,2,150,40,['ManAtArms']*3+['Trebuchet']*2))
print(siege("M2 med-walled city CS45 W150 RS40 vs 3 Knight+2 Crossbow (no siege)",45,2,150,40,['Knight']*3+['Crossbow']*2))
print(siege("M3 med-walled city CS45 W150 RS40 vs 3 Knight+3 Trebuchet",45,2,150,40,['Knight']*3+['Trebuchet']*3))
# Tech gap: medieval army vs classical walled city (CS30 W75 RS25)
print(siege("G1 classical walled CS30 W75 RS25 vs 3 MAA+1 Trebuchet",30,1,75,25,['ManAtArms']*3+['Trebuchet']))
print(siege("G2 classical walled CS30 W75 RS25 vs 3 Knight (no siege)",30,1,75,25,['Knight']*3))

# XP: Civ VI formula, thresholds
def xp(own,enemy,kill,melee,attacker): 
    return min(8, round((enemy/own)*(2 if kill else 1)+(2 if melee else 1)+(1 if attacker else 0)))
print("\nXP examples: warrior attacks+kills warrior", xp(20,20,True,True,True), "; warrior attacks warrior no kill", xp(20,20,False,True,True),
      "; archer shoots warrior", xp(15,20,False,False,True), "; defender survives melee", xp(20,20,False,True,False))
