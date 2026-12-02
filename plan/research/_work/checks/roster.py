"""Canonical merged unit roster (combat.md 3.8 + late-units-naval.md 3.2/3.3) and roster checks.

Run: python3 -I roster.py  -> prints markdown tables used in _check-military-ai-map.md
All values are design data; Civ VI GS costs are the franchise basis (both reports, flagged V there).
"""
import math, json, sys

ERAS = ["A", "C", "M", "R", "I", "Mo"]
ERA_NAME = dict(A="Ancient", C="Classical", M="Medieval", R="Renaissance", I="Industrial", Mo="Modern")

# Canonical tech names. status: tree = already in tech-pacing.md 35-tech tree with this unlock;
# rename = tree has the slot under another name/unlock; move = tree has it in the wrong era; add = missing.
TECH_STATUS = {
    "start": "start", "Archery": "tree", "Bronze Working": "tree", "The Wheel": "tree (add unlock)",
    "Sailing": "tree", "Horseback Riding": "tree", "Iron Working": "tree", "Mathematics": "tree",
    "Shipbuilding": "add (Classical sea tech; Civ VI Shipbuilding)", "Machinery": "tree (add Trebuchet)",
    "Castles": "rename (tree's Medieval 'Steel')", "Apprenticeship": "add (also Industrial Zone, mine +1)",
    "Chivalry": "tree (add Courser)", "Gunpowder": "tree", "Metallurgy": "tree (Bombard, Pike and Shot; Civ VI Metal Casting)",
    "Navigation": "tree (add Caravel; Civ VI Cartography + Square Rigging)", "Rifling": "tree (Rifleman -> Line Infantry)",
    "Military Science": "tree", "Ballistics": "move (tree col 7 -> Industrial)", "Steam Power": "move (tree col 7 -> Industrial)",
    "Replaceable Parts": "tree (add Machine Gun)", "Chemistry": "add", "Steel": "add (Modern; tree's Medieval Steel renamed)",
    "Combustion": "add",
}

# name, class, era, tech, CS, RS/bombard, range, move, sight, CivVI GS cost, resource, upgrades to, note
R = [
 # ---- Ancient
 ("Warrior","melee","A","start",20,0,0,2,2,40,"","Swordsman",""),
 ("Scout","recon","A","start",10,0,0,3,3,30,"","Ranger (if kept)","discovery XP; sight 3 (mapgen)"),
 ("Archer","ranged","A","Archery",15,25,2,2,2,60,"","Crossbowman",""),
 ("Spearman","anti-cav","A","Bronze Working",25,0,0,2,2,65,"","Pikeman",""),
 ("Heavy Chariot","heavy cav","A","The Wheel",28,0,0,2,2,65,"","Knight","+1 move if turn starts on flat open land"),
 ("Galley","naval melee","A","Sailing",30,0,0,3,2,65,"","Caravel","coast only until Navigation"),
 # ---- Classical
 ("Horseman","light cav","C","Horseback Riding",36,0,0,4,2,80,"Horses","Courser","moves after attacking"),
 ("Swordsman","melee","C","Iron Working",35,0,0,2,2,90,"Iron","Man-at-Arms",""),
 ("Catapult","siege","C","Mathematics",25,35,2,2,2,120,"","Trebuchet","cannot move and attack"),
 ("Quadrireme","naval ranged","C","Shipbuilding",20,25,1,3,2,120,"","Frigate","coast only until Navigation"),
 # ---- Medieval
 ("Crossbowman","ranged","M","Machinery",30,40,2,2,2,180,"","Field Cannon",""),
 ("Trebuchet","siege","M","Machinery",35,45,2,2,2,200,"","Bombard","Civ VI Military Engineering merged into Machinery"),
 ("Pikeman","anti-cav","M","Castles",45,0,0,2,2,160,"","Pike and Shot","priced like Man-at-Arms (Civ VI 180)"),
 ("Man-at-Arms","melee","M","Apprenticeship",45,0,0,2,2,160,"Iron","Musketman",""),
 ("Knight","heavy cav","M","Chivalry",50,0,0,4,2,220,"Iron","Cuirassier",""),
 ("Courser","light cav","M","Chivalry",46,0,0,5,2,200,"Horses","Cavalry","moves after attacking"),
 # ---- Renaissance
 ("Musketman","melee","R","Gunpowder",55,0,0,2,2,240,"Niter","Line Infantry",""),
 ("Pike and Shot","anti-cav","R","Metallurgy",55,0,0,2,2,250,"","AT Crew",""),
 ("Bombard","siege","R","Metallurgy",45,55,2,2,2,280,"Niter","Artillery",""),
 ("Caravel","naval melee","R","Navigation",55,0,0,4,3,240,"","Ironclad",""),
 ("Frigate","naval ranged","R","Navigation",45,55,2,4,2,280,"","Battleship",""),
 # ---- Industrial
 ("Line Infantry","melee","I","Rifling",65,0,0,2,2,360,"Niter","Infantry",""),
 ("Cavalry","light cav","I","Military Science",62,0,0,5,2,330,"Horses","-","line ends (Helicopter cut)"),
 ("Cuirassier","heavy cav","I","Military Science",64,0,0,4,2,330,"Iron","Tank","Civ VI Ballistics; moved so Ballistics carries Field Cannon + Artillery"),
 ("Field Cannon","ranged","I","Ballistics",50,60,2,2,2,330,"","Machine Gun",""),
 ("Ranger (optional)","recon","I","Rifling",45,60,1,3,2,380,"","-","optional"),
 ("Ironclad","naval melee","I","Steam Power",70,0,0,5,3,380,"Coal","Destroyer",""),
 # ---- Modern
 ("Infantry","melee","Mo","Replaceable Parts",75,0,0,2,2,430,"","-",""),
 ("Machine Gun","ranged","Mo","Replaceable Parts",65,75,2,2,2,430,"","-","pulled from Atomic (Civ VI 70/85)"),
 ("AT Crew","anti-cav","Mo","Chemistry",75,0,0,2,2,400,"","-",""),
 ("Artillery","siege","I","Ballistics",60,80,2,2,2,430,"","-","canonical: Industrial (Civ V placement); late-units had Steel, Modern"),
 ("Tank","heavy cav","Mo","Combustion",85,0,0,4,2,480,"Oil","-",""),
 ("Battleship","naval ranged","Mo","Steel",65,75,3,5,2,430,"Coal","-","BBG 65/75 (Civ VI 60/70)"),
 ("Destroyer","naval melee","Mo","Combustion",80,0,0,6,3,480,"Oil","-","pulled from Atomic (Civ VI 85, move 4)"),
]
UNIQUE = [
 ("Eagle Warrior (Aztec)","melee","A","start",28,0,0,2,2,65,"","Swordsman","replaces Warrior; Civ VI 28 CS, 65 cost"),
 ("Legion (Rome)","melee","C","Iron Working",40,0,0,2,2,110,"Iron","Man-at-Arms","replaces Swordsman; Civ VI 40 CS, 110 cost; 1 build charge"),
]

def round5(x):
    return int(5 * math.floor(x / 5 + 0.5))

def floor5(x):
    return int(5 * math.floor(x / 5))

SCALE_OLD = 0.8        # combat.md / late-units-naval.md UNIT_COST_SCALE
SCALE_NEW = 2 / 3      # districts.md BUILD_SCALE; proposed single production scale

def cost(vi, scale):
    return round5(vi * scale)

def upgrade_gold(old, new):
    return max(15, floor5(10 + 2 * (new - old)))

# ---- reference production per city at each era midpoint (derivation in the report) ----
# era midpoint turns from tech-pacing.md 35/T200 columns (A 0-52, C 52-78, M 78-103, R 103-128, I 128-154, Mo 154-180)
MID = dict(A=26, C=65, M=90, R=115, I=141, Mo=167)
POP_TYPICAL = dict(A=2, C=4.5, M=5.5, R=6.5, I=8, Mo=9)       # non-capital, economy.md growth at P=2 minus ~2
TILE_P = dict(A=0.9, C=1.0, M=1.2, R=1.3, I=1.4, Mo=1.5)      # avg production per worked tile (mines +1 at Apprenticeship)
IZ_FLAT = dict(A=0, C=0, M=1.5, R=3, I=6, Mo=10)               # Workshop +3 (half the cities in M), Factory +3, Power Plant +4 (districts.md)
ENC_FLAT = dict(A=0, C=2, M=2, R=5, I=9, Mo=9)                 # Barracks +2, Armory +3, Military Academy +4 (districts.md, BBG)

def prod_typical(e):
    return 1 + POP_TYPICAL[e] * TILE_P[e] + IZ_FLAT[e]

def prod_military(e):
    """Best production city: the capital with the Encampment (Palace +2, about 2 more pop)."""
    return 1 + 2 + (POP_TYPICAL[e] + 2) * TILE_P[e] + IZ_FLAT[e] + ENC_FLAT[e]

def main():
    rows = R + UNIQUE
    byname = {r[0]: r for r in rows}
    out = []
    out.append("## Production model (per city, era midpoint)\n")
    out.append("| Era | Mid turn | Typical city P/turn | Capital with Encampment P/turn |")
    out.append("|---|---|---|---|")
    for e in ERAS:
        out.append(f"| {ERA_NAME[e]} | {MID[e]} | {prod_typical(e):.1f} | {prod_military(e):.1f} |")

    out.append("\n## Merged roster\n")
    out.append("| Unit | Class | Era | Tech (canonical) | Tech vs tech-pacing tree | CS | RS/Bombard / range | Move | Sight | Civ VI cost | Cost x0.8 (reports) | **Cost x2/3 (canonical)** | Turns typical city / capital with Encampment | Resource | Upgrades to | Upgrade gold (x2/3) | Notes |")
    out.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        n, c, e, t, cs, rs, rg, mv, sg, vi, res, up, note = r
        c8, c23 = cost(vi, SCALE_OLD), cost(vi, SCALE_NEW)
        ug = ""
        tgt = up.replace(" (if kept)", "")
        tgt = "Ranger (optional)" if tgt == "Ranger" else tgt
        if tgt in byname:
            ug = str(upgrade_gold(c23, cost(byname[tgt][9], SCALE_NEW)))
        rsx = f"{'B ' if c=='siege' else ''}{rs} / {rg}" if rs else "-"
        tt = f"{c23/prod_typical(e):.1f} / {c23/prod_military(e):.1f}" if c not in ("naval melee", "naval ranged") else f"{c23/prod_typical(e):.1f} (Harbor city)"
        out.append(f"| {n} | {c} | {ERA_NAME[e]} | {t} | {TECH_STATUS.get(t,'')} | {cs} | {rsx} | {mv} | {sg} | {vi} | {c8} | **{c23}** | {tt} | {res or '-'} | {up} | {ug or '-'} | {note} |")

    # ---- class coverage and strength progression
    out.append("\n## Class coverage and strength progression (newest unit available in each era; * = carried over)\n")
    classes = ["melee","anti-cav","ranged","siege","light cav","heavy cav","recon","naval melee","naval ranged"]
    out.append("| Class | " + " | ".join(ERA_NAME[e] for e in ERAS) + " | Steps (per era of change) |")
    out.append("|---|" + "---|" * len(ERAS) + "---|")
    for cl in classes:
        cells, last, steps, last_era = [], None, [], None
        for i, e in enumerate(ERAS):
            new = [r for r in R if r[1] == cl and r[2] == e and "optional" not in r[0]]
            if new:
                best = max(new, key=lambda r: (r[5] if cl in ("ranged","siege","naval ranged") else r[4]))
                val = best[5] if cl in ("ranged","siege","naval ranged") else best[4]
                if last is not None:
                    span = i - last_era
                    steps.append(f"+{val-last}/{span}")
                last, last_era = val, i
                cells.append(f"{best[0]} {val}")
            else:
                cells.append(f"*{last}" if last is not None else "-")
        out.append(f"| {cl} | " + " | ".join(cells) + " | " + ", ".join(steps) + " |")

    # front line per era
    out.append("\n| Era | Best melee CS | Best ranged RS | RS - same-era melee CS | Ranged shot dmg vs same-era melee (x1.0) | Best bombard | Best front-line CS (any land) |")
    out.append("|---|---|---|---|---|---|---|")
    def best_upto(cls, i, key):
        c = [r for r in R if r[1] in cls and ERAS.index(r[2]) <= i and "optional" not in r[0]]
        return max(c, key=lambda r: r[key]) if c else None
    for i, e in enumerate(ERAS):
        m = best_upto(("melee",), i, 4); rg = best_upto(("ranged",), i, 5); s = best_upto(("siege",), i, 5)
        fl = best_upto(("melee","anti-cav","heavy cav","light cav"), i, 4)
        d = rg[5] - m[4]
        out.append(f"| {ERA_NAME[e]} | {m[0]} {m[4]} | {rg[0]} {rg[5]} | {d:+d} | {30*math.exp(d/25):.0f} | {s[0]+' '+str(s[5]) if s else '-'} | {fl[0]} {fl[4]} |")

    print("\n".join(out))
    json.dump({"roster": R, "unique": UNIQUE}, open(sys.argv[1], "w"), indent=0) if len(sys.argv) > 1 else None

if __name__ == "__main__":
    main()
