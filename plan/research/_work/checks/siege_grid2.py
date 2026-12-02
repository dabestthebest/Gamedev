"""Second grid: walls defend with the city's base CS (no garrison term) and siege-gap options. Run: python3 -I siege_grid2.py"""
import sys, random, statistics, io, contextlib
sys.path.insert(0, __file__.rsplit("/", 1)[0])
with contextlib.redirect_stdout(io.StringIO()):
    import combat_check as cc
U = cc.U
SIEGE = ("Catapult", "Trebuchet", "Bombard", "Artillery")
base = {k: (U[k]["rs"], U[k]["cs"]) for k in SIEGE}
U["Bombard corps"] = dict(U["Bombard"], name="Bombard corps", rs=65, cs=55)

def mc(city_cs, wall_cs, wall, tier, rs, army, n=300):
    rng = random.Random(11)
    res = [cc.siege(city_cs, wall, tier, rs, army, True, rng, wall_cs=wall_cs) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    return 100 * len(caps) / n, (statistics.median(caps) if caps else None), statistics.mean(r["lost"] for r in res), statistics.mean(r["attacks"] for r in res)

# label, B-10, garrison, wall bonus, districts, wall HP, tier, RS, 2-siege army, 1-siege army, 0-siege army
ERA = [
 ("Ancient (hills capital, Spearman)", 15+6, 25+6, 3, 0, 75, 1, 25, None, None, ["Warrior"]*4+["Archer"]*2),
 ("Ancient (town, Warrior)", 15, 20, 3, 0, 75, 1, 25, None, None, ["Warrior"]*4+["Archer"]*2),
 ("Classical", 25, 35, 3, 1, 75, 1, 25, ["Swordsman"]*3+["Archer"]+["Catapult"]*2, ["Swordsman"]*3+["Archer"]*2+["Catapult"], ["Swordsman"]*4+["Archer"]*2),
 ("Medieval", 35, 45, 6, 2, 150, 2, 40, ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, ["Man-at-Arms"]*3+["Pikeman"]+["Crossbowman"]*2+["Trebuchet"], ["Man-at-Arms"]*3+["Knight"]*2+["Crossbowman"]*2),
 ("Renaissance", 45, 55, 9, 2, 225, 2, 40, ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2, ["Musketman"]*4+["Crossbowman"]*2+["Bombard"], ["Musketman"]*4+["Knight"]+["Crossbowman"]*2),
 ("Industrial", 55, 65, 9, 3, 225, 2, 60, ["Line Infantry"]*4+["Field Cannon"]+["Bombard"]*2+["Cuirassier"], ["Line Infantry"]*4+["Field Cannon"]*2+["Bombard"]+["Cuirassier"], ["Line Infantry"]*4+["Field Cannon"]*2+["Cuirassier"]*2),
 ("Modern", 65, 75, 9, 3, 300, 2, 75, ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"], ["Infantry"]*4+["Machine Gun"]*2+["Artillery"]+["Tank"], ["Infantry"]*4+["Machine Gun"]*2+["Tank"]*2),
]
PKG = {
 "Q0 baseline (combat.md)": dict(),
 "Q1 walls defend at base CS (no garrison term)": dict(nogar=True),
 "Q2 Q1 + siege +10 defending vs city strikes": dict(nogar=True, sdef=10),
 "Q3 Q2 + Industrial army brings Artillery (Artillery moved to an Industrial tech)": dict(nogar=True, sdef=10, art_ind=True),
 "Q4 Q2 + Industrial army uses 2 Bombard corps (+10)": dict(nogar=True, sdef=10, corps=True),
 "Q5 Q2 + siege +5 bombard vs walls": dict(nogar=True, sdef=10, satt=5),
}
rows = []
for name, p in PKG.items():
    for k in SIEGE:
        U[k]["rs"] = base[k][0] + p.get("satt", 0); U[k]["cs"] = base[k][1] + p.get("sdef", 0)
    U["Bombard corps"]["rs"] = 65 + p.get("satt", 0); U["Bombard corps"]["cs"] = 55 + p.get("sdef", 0)
    for lab, b10, gar, wb, nd, wall, tier, rs, s2, s1, s0 in ERA:
        city = max(b10, gar) + wb + 2 * nd
        wcs = (b10 + wb + 2 * nd) if p.get("nogar") else city
        for kind, army in (("2 siege", s2), ("1 siege", s1), ("no siege", s0)):
            if army is None: continue
            a = list(army)
            if lab == "Industrial" and p.get("art_ind"): a = [("Artillery" if x == "Bombard" else x) for x in a]
            if lab == "Industrial" and p.get("corps") and kind == "2 siege": a = [("Bombard corps" if x == "Bombard" else x) for x in a]
            pct, med, lost, att = mc(city, wcs, wall, tier, rs, a)
            rows.append((name, lab, kind, city, wcs, f"{pct:.0f}%", med if med else "-", f"{lost:.1f}", f"{att:.0f}"))
print("| Package | Era | Army | City CS | Wall CS | Captured in 15 turns | Median turn | Units lost | Attacks |")
print("|---|---|---|---|---|---|---|---|---|")
for r in rows: print("| " + " | ".join(str(x) for x in r) + " |")
