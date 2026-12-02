"""Checks the technology tree and the registry data, then renders markdown fragments.
Run: python3 -I gen.py   (writes fragments/*.md and prints the check report)"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tech_data import TECHS, EUREKAS, COLUMNS, ERAS, ERA_NAMES
import reg_data as R
from validate import check as layout_check

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fragments")
os.makedirs(OUT, exist_ok=True)
errors = []
def err(m): errors.append(m)

tid = {t[0]: t for t in TECHS}
# ---------- tree checks ----------
assert len(TECHS) == 40, len(TECHS)
if len(tid) != 40: err("duplicate tech ids")
era_of = {t: COLUMNS[c][0] for t, n, c, r, ps, u, m in TECHS}
cost_of = {t: COLUMNS[c][1] for t, n, c, r, ps, u, m in TECHS}
per_era = {e: [t for t in tid if era_of[t] == e] for e in ERAS}
expect_counts = {"ancient": 10, "classical": 6, "medieval": 6, "renaissance": 6, "industrial": 6, "modern": 6}
for e in ERAS:
    if len(per_era[e]) != expect_counts[e]: err(f"era {e} has {len(per_era[e])} techs")
anc16 = [t for t in per_era["ancient"] if cost_of[t] == 16]
anc40 = [t for t in per_era["ancient"] if cost_of[t] == 40]
if len(anc16) != 5 or len(anc40) != 5: err("ancient split is not 5 + 5")
era_totals = {e: sum(cost_of[t] for t in per_era[e]) for e in ERAS}
total = sum(era_totals.values())
if total != 13000: err(f"total {total} != 13000")
for t, n, c, r, ps, u, m in TECHS:
    if len(ps) > 2: err(f"{t} has more than two prerequisites")
    if c > 1 and not ps: err(f"{t} has no prerequisite")
    if c == 1 and ps: err(f"{t} is in column 1 but has prerequisites")
    for p in ps:
        if p not in tid: err(f"{t}: unknown prereq {p}")
        elif tid[p][2] >= c: err(f"{t}: prereq {p} not in an earlier column")
    if not u: err(f"{t} unlocks nothing")
# acyclic + reachable (Kahn)
indeg = {t: len(tid[t][4]) for t in tid}
order = [t for t in tid if indeg[t] == 0]
seen = []
children = {t: [] for t in tid}
for t in tid:
    for p in tid[t][4]: children[p].append(t)
q = list(order)
while q:
    x = q.pop(0); seen.append(x)
    for ch in children[x]:
        indeg[ch] -= 1
        if indeg[ch] == 0: q.append(ch)
if len(seen) != 40: err("prerequisite graph has a cycle or unreachable techs")
leaves = [t for t in tid if not children[t]]
# columns consistent: era bands contiguous, cost by column
cols = sorted(COLUMNS)
for i in range(1, len(cols)):
    if ERAS.index(COLUMNS[cols[i]][0]) < ERAS.index(COLUMNS[cols[i - 1]][0]): err("era bands not monotone")
# rows unique per column
cells = {}
for t, n, c, r, ps, u, m in TECHS:
    if (c, r) in cells: err(f"cell {(c, r)} used twice")
    cells[(c, r)] = t
tree = [[t, c, ps] for t, n, c, r, ps, u, m in TECHS]
pos = {t: (c, r) for t, n, c, r, ps, u, m in TECHS}
crossings = layout_check(tree, pos, verbose=False)
if crossings: err(f"layout violations: {crossings}")
# depth (minimum number of techs needed, including itself)
def ancestors(t):
    s = set()
    st = list(tid[t][4])
    while st:
        x = st.pop()
        if x not in s:
            s.add(x); st.extend(tid[x][4])
    return s
min_cost = {t: sum(cost_of[a] for a in ancestors(t)) + cost_of[t] for t in tid}
min_count = {t: len(ancestors(t)) + 1 for t in tid}
# eurekas
for t in tid:
    if t not in EUREKAS: err(f"no eureka entry for {t}")
no_eureka = [t for t in tid if EUREKAS.get(t) is None]
if sorted(no_eureka) != sorted(["pottery", "mining", "animal_husbandry"]): err(f"no-eureka set {no_eureka}")

# ---------- registry cross-check ----------
reg_ids = {}
def add(cat, rows, idx=0):
    for row in rows:
        i = row[idx]
        if i in reg_ids: err(f"duplicate registry id {i}")
        reg_ids[i] = (cat, row)
for cat in ["TERRAINS", "FEATURES", "RESOURCES", "IMPROVEMENTS", "UNITS", "DISTRICTS", "BUILDINGS", "WONDERS",
            "PROJECTS", "POLICY_TREES", "GP_CLASSES", "CIVS", "CITY_STATES", "NATURAL_WONDERS", "UCLASSES",
            "ABILITIES", "BELIEFS", "DEDICATIONS", "FACTIONS"]:
    add(cat, getattr(R, cat))
unlocked_by = {}
for t, n, c, r, ps, u, m in TECHS:
    for x in u:
        if x not in reg_ids: err(f"{t} unlocks unknown id {x}")
        if x in unlocked_by: err(f"{x} unlocked by two techs: {unlocked_by[x]} and {t}")
        unlocked_by[x] = t
# every registry row with 'T' must be unlocked by exactly one tech; wonders are all tech-unlocked
def ub_field(cat, row):
    if cat == "RESOURCES": return row[4]
    if cat == "IMPROVEMENTS": return row[2]
    if cat == "UNITS": return row[4]
    if cat == "DISTRICTS": return row[2]
    if cat == "BUILDINGS": return row[3]
    if cat == "ABILITIES": return row[2]
    if cat == "WONDERS": return "T"
    if cat == "PROJECTS": return row[2]
    return None
for i, (cat, row) in reg_ids.items():
    f = ub_field(cat, row)
    if f is not None and str(f).startswith("T"):
        if i not in unlocked_by: err(f"{i} marked tech-unlocked but no tech lists it")
    elif i in unlocked_by:
        err(f"{i} is listed by {unlocked_by[i]} but registry says '{f}'")
counts = {cat: len(getattr(R, cat)) for cat in ["TERRAINS", "FEATURES", "RESOURCES", "IMPROVEMENTS", "UNITS",
          "DISTRICTS", "BUILDINGS", "WONDERS", "PROJECTS", "POLICY_TREES", "GP_CLASSES", "CIVS", "CITY_STATES",
          "NATURAL_WONDERS", "UCLASSES", "ABILITIES", "BELIEFS", "DEDICATIONS", "FACTIONS"]}
if counts["WONDERS"] != 18: err("wonders != 18")
if counts["CIVS"] != 6: err("civs != 6")

# ---------- report ----------
rep = []
rep.append("Technology tree check")
rep.append(f"techs: {len(TECHS)}; per era: " + ", ".join(f"{ERA_NAMES[e]} {len(per_era[e])}" for e in ERAS))
rep.append("science per era: " + ", ".join(f"{ERA_NAMES[e]} {era_totals[e]}" for e in ERAS) + f"; total {total}")
rep.append(f"ancient split: {len(anc16)} at 16, {len(anc40)} at 40")
rep.append("column sizes: " + ", ".join(f"c{c}={sum(1 for t in TECHS if t[2]==c)}" for c in cols))
rep.append(f"acyclic and all reachable: {len(seen) == 40}; topological order length {len(seen)}")
rep.append(f"leaves (no dependants): {leaves}")
rep.append(f"layout violations (crossings, lines through nodes, shared cells): {len(crossings)}")
rep.append(f"techs without eureka: {no_eureka}")
rep.append(f"minimum techs to research Rocketry: {min_count['rocketry']} (science {min_cost['rocketry']})")
rep.append("registry rows per category: " + ", ".join(f"{k} {v}" for k, v in counts.items()))
rep.append(f"tech-unlocked registry ids: {len(unlocked_by)}")
rep.append("ERRORS: " + ("none" if not errors else "\n  " + "\n  ".join(errors)))
open(os.path.join(OUT, "check_report.txt"), "w").write("\n".join(rep) + "\n")
open(os.path.join(OUT, "check_report.md"), "w").write("```text\n" + "\n".join(rep) + "\n```\n")
print("\n".join(rep))

# ---------- fragments ----------
def link(t): return f"`tech.{t}`"
def w(name, text): open(os.path.join(OUT, name), "w").write(text)
order_rows = sorted(TECHS, key=lambda x: (x[2], x[3]))
L = ["| ID | Name | Era | Col | Row | Prerequisites | Cost | Unlocks |", "|---|---|---|---|---|---|---|---|"]
for t, n, c, r, ps, u, m in order_rows:
    pre = ", ".join(link(p) for p in ps) or "none"
    L.append(f"| `tech.{t}` | {n} | {ERA_NAMES[era_of[t]]} | {c} | {r} | {pre} | {cost_of[t]} | " + ", ".join(f"`{x}`" for x in u) + " |")
w("tech_table.md", "\n".join(L) + "\n")
L = ["| Tech | Eureka trigger (TECH-430 counting rules apply) | Hook | Evaluated after |", "|---|---|---|---|"]
for t, n, c, r, ps, u, m in order_rows:
    e = EUREKAS[t]
    if e is None:
        L.append(f"| `tech.{t}` | none (first-column tech without a eureka, as Civ VI) | none | none |")
    else:
        L.append(f"| `tech.{t}` | {e[0]} | `{e[1]}` | {e[2]} |")
w("eureka_table.md", "\n".join(L) + "\n")
L = ["| Tech | Absorbs (franchise tech or civic) |", "|---|---|"]
for t, n, c, r, ps, u, m in order_rows:
    if m: L.append(f"| `tech.{t}` | {m} |")
w("merge_table.md", "\n".join(L) + "\n")
# mermaid
M = ["```mermaid", "flowchart LR"]
for c in cols:
    M.append(f'  subgraph col{c}["Column {c}: {ERA_NAMES[COLUMNS[c][0]]}, {COLUMNS[c][1]}"]')
    M.append("    direction TB")
    for t, n, cc, r, ps, u, m in order_rows:
        if cc == c: M.append(f'    {t}["{n}"]')
    M.append("  end")
for t, n, c, r, ps, u, m in order_rows:
    for p in ps: M.append(f"  {p} --> {t}")
M.append("```")
w("mermaid.md", "\n".join(M) + "\n")
# ascii grid
ABBR = {t: n for t, n, *_ in TECHS}
width = 19
rows = sorted({r for *_, in [(0,)]} | {t[3] for t in TECHS})
G = []
hdr = "Row |" + "|".join(f"{('c'+str(c)+' '+ERA_NAMES[COLUMNS[c][0]]+' '+str(COLUMNS[c][1])):^{width}}" for c in cols) + "|"
G.append(hdr); G.append("-" * len(hdr))
for rr in range(1, 8):
    line = f" {rr}  |"
    for c in cols:
        t = cells.get((c, rr))
        line += f"{(ABBR[t][:width-1] if t else ''):^{width}}|"
    G.append(line)
w("ascii_grid.md", "```text\n" + "\n".join(G) + "\n```\n")
json.dump({"min_cost": min_cost, "min_count": min_count, "era_totals": era_totals}, open(os.path.join(OUT, "derived.json"), "w"), indent=1)
sys.exit(1 if errors else 0)
