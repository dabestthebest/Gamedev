"""Third grid: keep Civ VI's garrison term; test siege survivability, siege bonus and Artillery in the Industrial era.
Run: python3 -I siege_grid3.py"""
import sys, random, statistics, io, contextlib
sys.path.insert(0, __file__.rsplit("/", 1)[0])
with contextlib.redirect_stdout(io.StringIO()):
    import combat_check as cc
U = cc.U
SIEGE = ("Catapult", "Trebuchet", "Bombard", "Artillery")
base = {k: (U[k]["rs"], U[k]["cs"]) for k in SIEGE}

def mc(city_cs, wall, tier, rs, army, n=300, besiege=True):
    rng = random.Random(11)
    res = [cc.siege(city_cs, wall, tier, rs, army, besiege, rng) for _ in range(n)]
    caps = [r["captured"] for r in res if r["captured"]]
    return f"{100*len(caps)/n:.0f}% / {statistics.median(caps) if caps else '-'} / {statistics.mean(r['lost'] for r in res):.1f}"

def armies(lab, artind):
    s = "Artillery" if (lab == "Industrial" and artind) else None
    A = {
     "Ancient town": (23, 75, 1, 25, {"rush 4W+2A": ["Warrior"]*4+["Archer"]*2}),
     "Ancient hills capital": (34, 75, 1, 25, {"rush 4W+2A": ["Warrior"]*4+["Archer"]*2, "Classical 3Sw+1A+2Cat": ["Swordsman"]*3+["Archer"]+["Catapult"]*2}),
     "Classical": (40, 75, 1, 25, {"2 siege": ["Swordsman"]*3+["Archer"]+["Catapult"]*2, "1 siege": ["Swordsman"]*3+["Archer"]*2+["Catapult"], "0 siege": ["Swordsman"]*4+["Archer"]*2}),
     "Medieval": (55, 150, 2, 40, {"2 siege": ["Man-at-Arms"]*3+["Knight"]+["Crossbowman"]+["Trebuchet"]*2, "1 siege": ["Man-at-Arms"]*3+["Pikeman"]+["Crossbowman"]*2+["Trebuchet"], "0 siege": ["Man-at-Arms"]*3+["Knight"]*2+["Crossbowman"]*2}),
     "Renaissance": (68, 225, 2, 40, {"2 siege": ["Musketman"]*3+["Knight"]+["Crossbowman"]+["Bombard"]*2, "1 siege": ["Musketman"]*4+["Crossbowman"]*2+["Bombard"], "3 siege": ["Musketman"]*3+["Crossbowman"]+["Bombard"]*3}),
     "Industrial": (80, 225, 2, 60, {"2 siege": ["Line Infantry"]*4+["Field Cannon"]+[s or "Bombard"]*2+["Cuirassier"], "1 siege": ["Line Infantry"]*4+["Field Cannon"]*2+[s or "Bombard"]+["Cuirassier"], "3 siege": ["Line Infantry"]*4+[s or "Bombard"]*3+["Cuirassier"]}),
     "Modern": (90, 300, 2, 75, {"2 siege": ["Infantry"]*4+["Machine Gun"]+["Artillery"]*2+["Tank"], "1 siege": ["Infantry"]*4+["Machine Gun"]*2+["Artillery"]+["Tank"], "3 siege": ["Infantry"]*3+["Artillery"]*3+["Tank"]*2}),
     "Modern city vs Industrial army (Bombards)": (90, 300, 2, 75, {"3 siege": ["Line Infantry"]*4+["Bombard"]*3+["Cuirassier"]}),
    }
    return A[lab]

PKG = {
 "baseline": dict(),
 "S1 siege +10 def vs strikes": dict(sdef=10),
 "S2 S1 + Artillery at Industrial": dict(sdef=10, artind=True),
 "S3 S2 + siege +5 vs walls/cities": dict(sdef=10, satt=5, artind=True),
 "S4 S2 + siege +10 vs walls/cities": dict(sdef=10, satt=10, artind=True),
}
labels = ["Ancient town","Ancient hills capital","Classical","Medieval","Renaissance","Industrial","Modern","Modern city vs Industrial army (Bombards)"]
print("| Era / army | " + " | ".join(PKG) + " |")
print("|---|" + "---|" * len(PKG))
rows = {}
for name, p in PKG.items():
    for k in SIEGE:
        U[k]["rs"] = base[k][0] + p.get("satt", 0); U[k]["cs"] = base[k][1] + p.get("sdef", 0)
    for lab in labels:
        ccs, wall, tier, rs, arm = armies(lab, p.get("artind"))
        for kind, a in arm.items():
            rows.setdefault((lab, kind), []).append(mc(ccs, wall, tier, rs, a))
for (lab, kind), cells in rows.items():
    print(f"| {lab}: {kind} | " + " | ".join(cells) + " |")
print("\nCell = captured within 15 turns / median capture turn / mean units lost (300 runs). City CS / walls / RS as in combat_out.md section 4.")
