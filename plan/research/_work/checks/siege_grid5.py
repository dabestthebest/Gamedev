"""Fifth grid: candidate final package. Run: python3 -I siege_grid5.py"""
import sys, random, statistics, io, contextlib
sys.path.insert(0, __file__.rsplit("/", 1)[0])
with contextlib.redirect_stdout(io.StringIO()):
    import combat_check as cc
from roster import R as _R
U = cc.U
SIEGE = ("Catapult", "Trebuchet", "Bombard", "Artillery")
base = {r[0]: (r[5], r[4]) for r in _R if r[0] in SIEGE}

def mc(city_cs, wall_cs, wall, tier, rs, army, wb, enc=False, n=400, besiege=True):
    rng = random.Random(5)
    res = [cc.siege(city_cs, wall, tier, rs, army, besiege, rng, wall_cs=wall_cs, wall_bonus=wb, encampment=enc) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    return f"{100*len(caps)/n:.0f}% / {statistics.median(caps) if caps else '-'} / {statistics.mean(r['lost'] for r in res):.1f} / {statistics.mean(r['attacks'] for r in res):.0f}"

def scen(p):
    art = "Artillery" if p.get("artind") else "Bombard"
    urban_cs = 0 if p.get("u0") else 9
    # label, garrison-based CS without walls, wall bonus, wall HP, tier, RS, army, besiegeable, encampment
    return [
     ("Ancient town (Warrior), 4 Warrior + 2 Archer", 20, 3, 75, 1, 25, ["Warrior"]*4+["Archer"]*2, True, False),
     ("Ancient hills capital (Spearman), 4 Warrior + 2 Archer", 31, 3, 75, 1, 25, ["Warrior"]*4+["Archer"]*2, True, False),
     ("Ancient hills capital, Classical 3 Sword + Archer + 2 Catapult", 31, 3, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, True, False),
     ("Classical, 3 Sword + Archer + 2 Catapult", 37, 3, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, True, False),
     ("Classical, coastal (no blockade), same army", 37, 3, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, False, False),
     ("Classical, 4 Sword + 2 Archer (no siege)", 37, 3, 75, 1, 25, ["Swordsman"]*4+["Archer"]*2, True, False),
     ("Medieval, 3 MaA + Knight + Crossbow + 2 Trebuchet", 49, 6, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, True, False),
     ("Medieval, ai.md mix (1 Trebuchet)", 49, 6, 150, 2, 40, ["Man-at-Arms"]*3+["Pikeman"]+["Crossbowman"]*2+["Trebuchet"], True, False),
     ("Medieval with Encampment, 2 Trebuchet army", 49, 6, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, True, True),
     ("Medieval, no siege (3 MaA + 2 Knight + 2 Crossbow)", 49, 6, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]*2+["Crossbowman"]*2, True, False),
     ("Renaissance, 3 Musket + Knight + Crossbow + 2 Bombard", 59, 9, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2, True, False),
     ("Renaissance, 3 Musket + Crossbow + 3 Bombard", 59, 9, 225, 2, 40, ["Musketman"]*3+["Crossbowman"]+["Bombard"]*3, True, False),
     ("Renaissance, ai.md mix (1 Bombard)", 59, 9, 225, 2, 40, ["Musketman"]*4+["Crossbowman"]*2+["Bombard"], True, False),
     (f"Industrial, 4 Line + Field Cannon + 2 {art} + Cuirassier", 71, 9, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+[art]*2+["Cuirassier"], True, False),
     (f"Industrial, 4 Line + 3 {art} + Cuirassier", 71, 9, 225, 2, 60, ["Line Infantry"]*4+[art]*3+["Cuirassier"], True, False),
     (f"Industrial, ai.md mix (1 {art})", 71, 9, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]*2+[art]+["Cuirassier"], True, False),
     ("Modern, 4 Infantry + MG + 2 Artillery + Tank", 81, urban_cs, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"], True, False),
     ("Modern, 3 Infantry + 3 Artillery + 2 Tank", 81, urban_cs, 300, 2, 75, ["Infantry"]*3+["Artillery"]*3+["Tank"]*2, True, False),
     ("Modern, ai.md mix (1 Artillery)", 81, urban_cs, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]*2+["Artillery"]+["Tank"], True, False),
     ("Modern, coastal (no blockade), 3 Artillery army", 81, urban_cs, 300, 2, 75, ["Infantry"]*3+["Artillery"]*3+["Tank"]*2, False, False),
     ("Modern city vs Industrial army (4 Line + 3 siege + Cuirassier)", 81, urban_cs, 300, 2, 75, ["Line Infantry"]*4+[art]*3+["Cuirassier"], True, False),
     ("Era-ahead: Renaissance army (2 Bombard) vs Medieval city", 49, 6, 150, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2, True, False),
    ]
PKG = {
 "B0 combat.md as written": dict(),
 "F1 = C1 + U0": dict(c1=True, u0=True),
 "F2 = C1 + U0 + Artillery at Ballistics (Industrial)": dict(c1=True, u0=True, artind=True),
 "F3 = F2 + siege +10 defending vs city strikes": dict(c1=True, u0=True, artind=True, sdef=10),
}
rows = {}
for name, p in PKG.items():
    for k in SIEGE:
        U[k]["rs"] = base[k][0]; U[k]["cs"] = base[k][1] + p.get("sdef", 0)
    for lab, cs0, wb, wall, tier, rs, army, bes, enc in scen(p):
        city = cs0 + wb
        key = lab.replace("Artillery + Cuirassier", "siege + Cuirassier").replace("Bombard + Cuirassier", "siege + Cuirassier").replace("3 Artillery + Cuirassier", "3 siege + Cuirassier").replace("3 Bombard + Cuirassier", "3 siege + Cuirassier").replace("(1 Artillery)", "(1 siege)").replace("(1 Bombard)", "(1 siege)") if "Industrial" in lab else lab
        rows.setdefault(key, []).append(mc(city, city, wall, tier, rs, army, wb if p.get("c1") else 0, enc, besiege=bes) + f" (CS {city})")
print("| Scenario | " + " | ".join(PKG) + " |")
print("|---|" + "---|" * len(PKG))
for k, cells in rows.items():
    print(f"| {k} | " + " | ".join(cells) + " |")
print("\nCell = captured within 15 turns / median capture turn / mean units lost / mean attacks (400 Monte Carlo runs, +-10% roll); CS = city CS with walls standing.")
print("C1 = the +3-per-tier wall CS applies only while wall HP > 0 (Civ VI). U0 = Urban Defenses give 300 wall HP but no CS bonus (Civ VI gives the +9 only to cities that had built earlier walls).")
