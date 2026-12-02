"""Fourth grid: Civ VI rule that the +3/tier wall CS is lost once walls are down (combat.md omits it), plus fixes.
Run: python3 -I siege_grid4.py"""
import sys, random, statistics, io, contextlib
sys.path.insert(0, __file__.rsplit("/", 1)[0])
with contextlib.redirect_stdout(io.StringIO()):
    import combat_check as cc
    import siege_grid3 as g3
U = cc.U
SIEGE = ("Catapult", "Trebuchet", "Bombard", "Artillery")
from roster import R as _R
base = {r[0]: (r[5], r[4]) for r in _R if r[0] in SIEGE}   # from the roster, not from U (siege_grid3 leaves U modified)
WB = {"Ancient town": 3, "Ancient hills capital": 3, "Classical": 3, "Medieval": 6, "Renaissance": 9, "Industrial": 9, "Modern": 9,
      "Modern city vs Industrial army (Bombards)": 9}

def mc(city_cs, wall, tier, rs, army, wb, enc=False, n=300):
    rng = random.Random(11)
    res = [cc.siege(city_cs, wall, tier, rs, army, True, rng, wall_bonus=wb, encampment=enc) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    return f"{100*len(caps)/n:.0f}% / {statistics.median(caps) if caps else '-'} / {statistics.mean(r['lost'] for r in res):.1f} / {statistics.mean(r['attacks'] for r in res):.0f}"

PKG = {
 "B0 combat.md as written": dict(),
 "C1 wall CS lost on breach (Civ VI)": dict(c1=True),
 "C1 + siege +10 def vs strikes": dict(c1=True, sdef=10),
 "C1 + S +10 def + Artillery at Industrial": dict(c1=True, sdef=10, artind=True),
 "C1 + S +10 def + Art. Ind + siege +5 vs walls/cities": dict(c1=True, sdef=10, satt=5, artind=True),
}
rows = {}
for name, p in PKG.items():
    for k in SIEGE:
        U[k]["rs"] = base[k][0] + p.get("satt", 0); U[k]["cs"] = base[k][1] + p.get("sdef", 0)
    for lab in g3.labels:
        ccs, wall, tier, rs, arm = g3.armies(lab, p.get("artind"))
        for kind, a in arm.items():
            rows.setdefault((lab, kind), []).append(mc(ccs, wall, tier, rs, a, WB[lab] if p.get("c1") else 0))
    # Encampment variant (Medieval, 2 siege)
    ccs, wall, tier, rs, arm = g3.armies("Medieval", False)
    rows.setdefault(("Medieval with Encampment", "2 siege"), []).append(mc(ccs, wall, tier, rs, arm["2 siege"], 6 if p.get("c1") else 0, enc=True))
    ccs, wall, tier, rs, arm = g3.armies("Medieval", False)
    rows.setdefault(("Medieval with Encampment", "3 siege"), []).append(mc(ccs, wall, tier, rs, ["Man-at-Arms"]*3+["Knight"]+["Trebuchet"]*3, 6 if p.get("c1") else 0, enc=True))
print("| Era / army | " + " | ".join(PKG) + " |")
print("|---|" + "---|" * len(PKG))
for (lab, kind), cells in rows.items():
    print(f"| {lab}: {kind} | " + " | ".join(cells) + " |")
print("\nCell = captured within 15 turns / median capture turn / mean units lost / mean attacks made (300 Monte Carlo runs).")
