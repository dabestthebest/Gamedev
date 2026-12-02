"""Grid of candidate city-combat fixes; reuses combat_check.siege(). Run: python3 -I siege_grid.py"""
import sys, random, statistics, io, contextlib
sys.path.insert(0, __file__.rsplit("/", 1)[0])
with contextlib.redirect_stdout(io.StringIO()):
    import combat_check as cc
U = cc.U
SIEGE = ("Catapult", "Trebuchet", "Bombard", "Artillery")
base_rs = {k: U[k]["rs"] for k in SIEGE}; base_cs = {k: U[k]["cs"] for k in SIEGE}

def mc(city_cs, wall, tier, rs, army, n=300, besiege=True):
    rng = random.Random(11)
    res = [cc.siege(city_cs, wall, tier, rs, army, besiege, rng) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    lost = statistics.mean(r["lost"] for r in res)
    return (100 * len(caps) / n, statistics.median(caps) if caps else None, lost)

ERA = [  # label, garrisonCS, wallBonus, districts, wall HP, tier, city RS, siege-mix army, ai-mix army
 ("Classical", 35, 3, 1, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, ["Swordsman"]*3+["Archer"]*2+["Catapult"]),
 ("Medieval", 45, 6, 2, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, ["Man-at-Arms"]*3+["Pikeman"]+["Crossbowman"]*2+["Trebuchet"]),
 ("Renaissance", 55, 9, 2, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2, ["Musketman"]*4+["Crossbowman"]*2+["Bombard"]),
 ("Industrial", 65, 9, 3, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+["Bombard"]*2+["Cuirassier"], ["Line Infantry"]*4+["Field Cannon"]*2+["Bombard"]+["Cuirassier"]),
 ("Modern", 75, 9, 3, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"], ["Infantry"]*4+["Machine Gun"]*2+["Artillery"]+["Tank"]),
]
PKG = {
 "P0 baseline (combat.md)": dict(),
 "P1 siege +10 defending vs city strikes": dict(sdef=10),
 "P2 siege +10 bombard vs cities/walls": dict(satt=10),
 "P3 P1 + P2": dict(sdef=10, satt=10),
 "P4 P1 + siege +5 vs cities": dict(sdef=10, satt=5),
 "P5 P1 + garrison term -5": dict(sdef=10, gar=-5),
 "P6 P1 + wall CS bonus flat +3 (not +3/tier)": dict(sdef=10, flatwall=True),
 "P7 P1 + city RS = max(15, B-15)": dict(sdef=10, rsmode="B-15"),
}
BEST_MELEE = dict(Classical=35, Medieval=45, Renaissance=55, Industrial=65, Modern=75)
print("| Package | " + " | ".join(f"{e[0]} 2-siege | {e[0]} 1-siege" for e in ERA) + " | Ancient: hills capital vs 4W+2A | Ancient: walled town vs 4W+2A |")
print("|---|" + "---|---|" * len(ERA) + "---|---|")
for name, p in PKG.items():
    for k in SIEGE:
        U[k]["rs"] = base_rs[k] + p.get("satt", 0); U[k]["cs"] = base_cs[k] + p.get("sdef", 0)
    cells = []
    for lab, g, wb, nd, wall, tier, rs, sm, am in ERA:
        wb2 = 3 if p.get("flatwall") else wb
        ccs = g + p.get("gar", 0) + wb2 + 2 * nd
        if p.get("rsmode") == "B-15": rs = max(15, BEST_MELEE[lab] - 15)
        for army in (sm, am):
            pct, med, lost = mc(ccs, wall, tier, rs, army)
            cells.append(f"{pct:.0f}% / {med if med else '-'} / {lost:.1f}")
    # ancient checks (siege bonus irrelevant: no siege)
    a1 = mc(34 + p.get("gar", 0), 75, 1, 25, ["Warrior"]*4+["Archer"]*2)
    a2 = mc(23 + p.get("gar", 0) if p.get("gar") is None else 23, 75, 1, 25, ["Warrior"]*4+["Archer"]*2)
    cells.append(f"{a1[0]:.0f}% / {a1[1] if a1[1] else '-'}"); cells.append(f"{a2[0]:.0f}% / {a2[1] if a2[1] else '-'}")
    print(f"| {name} | " + " | ".join(cells) + " |")
print("\nCell = share captured within 15 turns / median capture turn / mean units lost (300 Monte Carlo runs each).")
