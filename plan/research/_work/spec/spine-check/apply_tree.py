"""Scratch: apply the tree changes of the spine check to technology.md and content-registry.md in place.
Regenerates, from table 3.2 plus MODS: table 3.1, table 3.2, the ASCII grid, the mermaid chart, the row order
of table 3.4, and the registry's section 3.11 tech rows. Idempotent: running it twice changes nothing more.
Run: python3 -I apply_tree.py"""
import re

PLAN = "/home/dabest/gamedev/plan"
TECH_MD = f"{PLAN}/repo/docs/design/technology.md"
REG_MD = f"{PLAN}/repo/docs/design/content-registry.md"
COLUMNS = {1: ("ancient", 16), 2: ("ancient", 40), 3: ("classical", 75), 4: ("classical", 75),
           5: ("medieval", 180), 6: ("medieval", 180), 7: ("renaissance", 340), 8: ("renaissance", 340),
           9: ("industrial", 600), 10: ("industrial", 600), 11: ("modern", 925), 12: ("modern", 925),
           13: ("modern", 925)}

# tech -> changed fields (prerequisites and unlocks as full lists, in display order)
MODS = {
    "tech.drama_poetry": {"unlocks": ["dist.theater_square", "bld.amphitheater", "dist.acropolis", "bld.temple", "won.oracle"]},
    "tech.iron_working": {"unlocks": ["unit.swordsman", "unit.legion", "imp.lumber_mill", "won.terracotta_army"]},
    "tech.theology": {"unlocks": ["won.angkor_wat"]},
    "tech.apprenticeship": {"pre": ["tech.mathematics", "tech.iron_working"]},
    "tech.machinery": {"pre": ["tech.iron_working"],
                       "unlocks": ["unit.crossbowman", "unit.trebuchet", "bld.armory", "imp.fort", "res.niter"]},
    "tech.banking": {"unlocks": ["bld.bank"]},
    "tech.rifling": {"col": 10, "row": 4, "pre": ["tech.gunpowder", "tech.industrialization"]},
    "tech.steam_power": {"unlocks": ["unit.ironclad", "bld.stock_exchange", "won.big_ben", "abl.embark_move_4"]},
    "tech.electricity": {"unlocks": ["bld.power_plant", "bld.broadcast_center", "bld.seaport", "won.broadway"]},
    "tech.steel": {"pre": ["tech.rifling", "tech.ballistics"]},
    "tech.replaceable_parts": {"row": 6, "pre": ["tech.military_science"]},
    "tech.combustion": {"unlocks": ["unit.tank", "unit.destroyer", "imp.offshore_platform"]},
}
EUREKA_ROW = {
    "tech.combustion": "| `tech.combustion` | Own an Oil Well, or own 2 Battleships. | `own_improvement{imp.oil_well,1} \\| own_units{unit.battleship,2}` | ImprovementBuilt, UnitCreated |",
}
EVENT_RENAMES = [("| CivMet |", "| CivsMet, CityStateMet |"), ("| TileRevealed, DistrictCompleted |", "| TilesRevealed, DistrictCompleted |"),
                 ("| AllianceFormed, DefensivePactSigned |", "| TreatySigned |")]

def cells(line): return [c.strip() for c in line.strip().strip("|").split("|")]
def ids(s): return re.findall(r"`([a-z]+\.[a-z0-9_]+)`", s)

text = open(TECH_MD).read()
# ---- parse table 3.2
m = re.search(r"(\| ID \| Name \| Era \| Col \| Row \| Prerequisites \| Cost \| Unlocks \|\n\|[-|]+\|\n)((?:\|.*\|\n)+)", text)
T = {}
for line in m.group(2).splitlines():
    c = cells(line)
    t = ids(c[0])[0]
    T[t] = dict(name=c[1], col=int(c[3]), row=int(c[4]), pre=ids(c[5]), unlocks=ids(c[7]))
for t, mod in MODS.items():
    T[t].update(mod)
order = sorted(T, key=lambda t: (T[t]["col"], T[t]["row"]))
def era(t): return COLUMNS[T[t]["col"]][0].capitalize()
def cost(t): return COLUMNS[T[t]["col"]][1]
rows = []
for t in order:
    d = T[t]
    pre = ", ".join(f"`{p}`" for p in d["pre"]) or "none"
    rows.append(f"| `{t}` | {d['name']} | {era(t)} | {d['col']} | {d['row']} | {pre} | {cost(t)} | " + ", ".join(f"`{x}`" for x in d["unlocks"]) + " |")
text = text.replace(m.group(2), "\n".join(rows) + "\n")

# ---- table 3.1
m31 = re.search(r"(\| Column \| Era \| Techs \| Base cost \(science\) \| Science in column \|\n\|[-|]+\|\n)((?:\|.*\|\n)+)", text)
r31 = []
for c in sorted(COLUMNS):
    n = sum(1 for d in T.values() if d["col"] == c)
    r31.append(f"| {c} | {COLUMNS[c][0].capitalize()} | {n} | {COLUMNS[c][1]} | {n * COLUMNS[c][1]:,} |")
text = text.replace(m31.group(2), "\n".join(r31) + "\n")

# ---- ASCII grid
mg = re.search(r"```text\n(Row \|.*?)```", text, re.S)
W = 19
hdr = "Row |" + "|".join(f"{('c' + str(c) + ' ' + COLUMNS[c][0].capitalize() + ' ' + str(COLUMNS[c][1])):^{W}}" for c in sorted(COLUMNS)) + "|"
G = [hdr, "-" * len(hdr)]
cellmap = {(d["col"], d["row"]): d["name"] for d in T.values()}
for r in range(1, 8):
    line = f" {r}  |" + "".join(f"{cellmap.get((c, r), ''):^{W}}|" for c in sorted(COLUMNS))
    G.append(line)
text = text.replace(mg.group(1), "\n".join(G) + "\n")

# ---- mermaid
mm = re.search(r"```mermaid\n(.*?)```", text, re.S)
M = ["flowchart LR"]
for c in sorted(COLUMNS):
    M.append(f'  subgraph col{c}["Column {c}: {COLUMNS[c][0].capitalize()}, {COLUMNS[c][1]}"]')
    M.append("    direction TB")
    for t in order:
        if T[t]["col"] == c: M.append(f'    {t.split(".")[1]}["{T[t]["name"]}"]')
    M.append("  end")
for t in order:
    for p in T[t]["pre"]:
        M.append(f"  {p.split('.')[1]} --> {t.split('.')[1]}")
text = text.replace(mm.group(1), "\n".join(M) + "\n")

# ---- table 3.4 order and changed rows
m34 = re.search(r"(\| Tech \| Eureka trigger \(TECH-430 counting rules apply\) \| Hook \| Evaluated after \|\n\|[-|]+\|\n)((?:\|.*\|\n)+)", text)
er = {}
for line in m34.group(2).splitlines():
    t = ids(cells(line)[0])[0]
    er[t] = EUREKA_ROW.get(t, line)
    for a, b in EVENT_RENAMES:
        er[t] = er[t].replace(a, b)
text = text.replace(m34.group(2), "\n".join(er[t] for t in order) + "\n")
open(TECH_MD, "w").write(text)

# ---- registry 3.11
reg = open(REG_MD).read()
mr = re.search(r"(### 3\.11 Technologies \(`tech`\)\n\n.*?\n\| ID \| Name \| Era \| Unlocked by \(prerequisites\) \| Owner \| Description \|\n\|[-|]+\|\n)((?:\|[^\n]*\|\n)+)", reg, re.S)
old = {ids(cells(l)[0])[0]: l for l in mr.group(2).splitlines()}
R = []
for t in order:
    d = T[t]
    pre = ", ".join(f"`{p}`" for p in d["pre"]) or "start (no prerequisite)"
    R.append(f"| `{t}` | {d['name']} | {era(t)} | {pre} | technology.md | {cost(t)} science; column {d['col']}, row {d['row']} |")
R.append(old["tech.future_tech"])
reg = reg.replace(mr.group(2), "\n".join(R) + "\n")
open(REG_MD, "w").write(reg)
print("applied", len(MODS), "tech changes")
