"""Spine check: verifies technology.md and content-registry.md against each other and against
canonical-rulings.md, by parsing the markdown documents themselves (not a separate data file).

Run: python3 -I check.py            (prints the report; exit code 1 on any error)
     python3 -I check.py --md       (report wrapped in a ```text block, for pasting)
"""
import re, sys, os, itertools

PLAN = "/home/dabest/gamedev/plan"
TECH_MD = f"{PLAN}/repo/docs/design/technology.md"
REG_MD = f"{PLAN}/repo/docs/design/content-registry.md"
RULINGS = f"{PLAN}/canonical-rulings.md"

errors, notes = [], []
def err(m): errors.append(m)

ERAS = ["ancient", "classical", "medieval", "renaissance", "industrial", "modern"]
ERA_NAME = {e: e.capitalize() for e in ERAS}
# canonical ruling A11 and TECH-020: column -> (era, cost)
COLUMNS = {1: ("ancient", 16), 2: ("ancient", 40), 3: ("classical", 75), 4: ("classical", 75),
           5: ("medieval", 180), 6: ("medieval", 180), 7: ("renaissance", 340), 8: ("renaissance", 340),
           9: ("industrial", 600), 10: ("industrial", 600), 11: ("modern", 925), 12: ("modern", 925),
           13: ("modern", 925)}
A11 = {"ancient": 10, "classical": 6, "medieval": 6, "renaissance": 6, "industrial": 6, "modern": 6}
PREFIXES = {"ter", "feat", "res", "imp", "unit", "uclass", "dist", "bld", "won", "proj", "tech", "era", "pol",
            "gp", "civ", "ldr", "cs", "nw", "abl", "bel", "ded", "faction", "promo", "ptree", "person", "diff",
            "mapsize", "maptype", "religion", "moment", "reward", "quest", "attitude", "promise", "casus"}
REG070 = {"promo", "person", "religion", "moment", "reward", "quest", "attitude", "promise", "casus"}
ID_RE = re.compile(r"^[a-z]+\.[a-z0-9_]+$")

def cells(line):
    """Split a table row on unescaped pipes (GFM allows \\| inside a cell, code spans included)."""
    body = line.strip()
    body = body[1:] if body.startswith("|") else body
    body = body[:-1] if body.endswith("|") and not body.endswith("\\|") else body
    return [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", body)]

def tables(text):
    """Yield (heading, header cells, rows) for every markdown table, with the nearest ### heading."""
    heading, lines = "", text.splitlines()
    i = 0
    while i < len(lines):
        l = lines[i]
        if l.startswith("#"):
            heading = l.lstrip("#").strip()
        if l.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[-| ]+\|$", lines[i + 1].strip()):
            hdr = cells(l); rows = []
            i += 2
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(cells(lines[i])); i += 1
            yield heading, hdr, rows
            continue
        i += 1

def ids_in(s):
    return re.findall(r"`([a-z]+\.[a-z0-9_]+)`", s)

tech_text = open(TECH_MD).read()
reg_text = open(REG_MD).read()
rul_text = open(RULINGS).read()

# ---------------------------------------------------------------- technology.md
T = {}          # id -> dict
eureka = {}
for h, hdr, rows in tables(tech_text):
    if h.startswith("3.2 "):
        for r in rows:
            tid = ids_in(r[0])[0]
            T[tid] = dict(name=r[1], era=r[2].lower(), col=int(r[3]), row=int(r[4]),
                          pre=ids_in(r[5]), cost=int(r[6].replace(",", "")), unlocks=ids_in(r[7]))
    if h.startswith("3.4 "):
        for r in rows:
            eureka[ids_in(r[0])[0]] = r
names = {t: d["name"] for t, d in T.items()}

if len(T) != 40: err(f"technology.md table 3.2 has {len(T)} techs, not 40")
per_era = {e: [t for t in T if T[t]["era"] == e] for e in ERAS}
for e in ERAS:
    if len(per_era[e]) != A11[e]: err(f"era {e}: {len(per_era[e])} techs, A11 wants {A11[e]}")
for t, d in T.items():
    ce, cc = COLUMNS[d["col"]]
    if d["era"] != ce: err(f"{t}: era {d['era']} but column {d['col']} is {ce}")
    if d["cost"] != cc: err(f"{t}: cost {d['cost']} but column {d['col']} costs {cc} (A11)")
    if len(d["pre"]) > 2: err(f"{t}: more than two prerequisites")
    if d["col"] == 1 and d["pre"]: err(f"{t}: column 1 with prerequisites")
    if d["col"] > 1 and not d["pre"]: err(f"{t}: no prerequisite outside column 1")
    for p in d["pre"]:
        if p not in T: err(f"{t}: unknown prerequisite {p}")
        elif T[p]["col"] >= d["col"]: err(f"{t}: prerequisite {p} not in an earlier column")
    if not d["unlocks"]: err(f"{t}: unlocks nothing")
# the first column of an era holds techs whose prerequisites are all from earlier eras; a later column of
# the era holds techs with at least one prerequisite from the same era (technology.md 3.1)
first_col = {}
for c in sorted(COLUMNS):
    first_col.setdefault(COLUMNS[c][0], c)
for t, d in T.items():
    same = any(p in T and T[p]["era"] == d["era"] for p in d["pre"])
    if d["col"] == first_col[d["era"]] and same: err(f"{t}: in its era's first column but needs a same-era tech")
    if d["col"] != first_col[d["era"]] and not same: err(f"{t}: in a later column of its era without a same-era prerequisite")
anc = [T[t]["cost"] for t in per_era["ancient"]]
if sorted(anc) != [16] * 5 + [40] * 5: err(f"Ancient split is not 5 x 16 + 5 x 40: {sorted(anc)}")
era_tot = {e: sum(T[t]["cost"] for t in per_era[e]) for e in ERAS}
total = sum(era_tot.values())
if total != 13690: err(f"total science {total} != 13000")

children = {t: [] for t in T}
for t, d in T.items():
    for p in d["pre"]:
        if p in children: children[p].append(t)
# Kahn
indeg = {t: len([p for p in T[t]["pre"] if p in T]) for t in T}
q = [t for t in T if indeg[t] == 0]; topo = []
while q:
    x = q.pop(0); topo.append(x)
    for c in children[x]:
        indeg[c] -= 1
        if indeg[c] == 0: q.append(c)
acyclic = len(topo) == len(T)
if not acyclic: err("prerequisite graph has a cycle")
def ancestors(t):
    s, st = set(), list(T[t]["pre"])
    while st:
        x = st.pop()
        if x in T and x not in s:
            s.add(x); st.extend(T[x]["pre"])
    return s
ANC = {t: ancestors(t) for t in T}
def known_by(t):  # techs that must be known once t is known (t and its ancestors)
    return ANC[t] | {t}
leaves = [t for t in T if not children[t]]
if leaves != ["tech.rocketry"]: err(f"leaves (techs with no dependant) are {leaves}, expected only tech.rocketry")
if "tech.rocketry" in T:
    if len(ANC["tech.rocketry"]) != 39: err(f"Rocketry has {len(ANC['tech.rocketry'])} ancestors, not 39")
    if T["tech.rocketry"]["col"] != max(d["col"] for d in T.values()): err("Rocketry is not in the last column")

# layout
pos = {t: (d["col"], d["row"]) for t, d in T.items()}
def orient(a, b, c):
    v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return (v > 1e-9) - (v < -1e-9)
def seg_cross(a, b, c, d):
    o1, o2, o3, o4 = orient(a, b, c), orient(a, b, d), orient(c, d, a), orient(c, d, b)
    if o1 != o2 and o3 != o4: return True
    def on(p, q, r): return min(p[0], r[0]) <= q[0] <= max(p[0], r[0]) and min(p[1], r[1]) <= q[1] <= max(p[1], r[1])
    if o1 == 0 and on(a, c, b): return True
    if o2 == 0 and on(a, d, b): return True
    if o3 == 0 and on(c, a, d): return True
    if o4 == 0 and on(c, b, d): return True
    return False
def layout_violations(T, pos):
    E = [(p, t) for t in T for p in T[t]["pre"] if p in pos]
    bad = []
    occ = {}
    for n, cr in pos.items():
        if cr in occ: bad.append(("SAMECELL", n, occ[cr]))
        occ[cr] = n
    for i, (p1, t1) in enumerate(E):
        a, b = pos[p1], pos[t1]
        for n, (x, y) in pos.items():
            if n in (p1, t1): continue
            if a[0] < x < b[0]:
                yy = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
                if abs(yy - y) < 0.45: bad.append(("THROUGH", p1, t1, n))
        for (p2, t2) in E[i + 1:]:
            if len({p1, t1, p2, t2}) < 4: continue
            if seg_cross(a, b, pos[p2], pos[t2]): bad.append(("CROSS", p1, t1, p2, t2))
    return bad
lay = layout_violations(T, pos)
for b in lay: err(f"layout: {b}")

# mermaid and ascii grid agree with table 3.2
mer = re.search(r"```mermaid\n(.*?)```", tech_text, re.S).group(1)
edges = set(re.findall(r"^\s+(\w+) --> (\w+)\s*$", mer, re.M))
want = {(p.split(".")[1], t.split(".")[1]) for t in T for p in T[t]["pre"]}
if edges != want: err(f"mermaid edges differ from table 3.2: missing {sorted(want - edges)}, extra {sorted(edges - want)}")
for sg in re.finditer(r'subgraph col(\d+)\["Column \d+: (\w+), (\d+)"\]\n\s+direction TB\n((?:\s+\w+\["[^"]+"\]\n)+)', mer):
    c = int(sg.group(1))
    members = re.findall(r'(\w+)\["([^"]+)"\]', sg.group(4))
    for mid, mname in members:
        t = "tech." + mid
        if t not in T: err(f"mermaid: unknown node {mid}"); continue
        if T[t]["col"] != c: err(f"mermaid: {mid} drawn in column {c}, table says {T[t]['col']}")
        if T[t]["name"] != mname: err(f"mermaid: {mid} labelled '{mname}', table says '{T[t]['name']}'")
    if COLUMNS[c][1] != int(sg.group(3)): err(f"mermaid column {c} cost label wrong")
grid = re.search(r"```text\nRow \|(.*?)```", tech_text, re.S).group(1).splitlines()
gpos = {}
for line in grid[2:]:
    parts = line.split("|")
    if not parts[0].strip().isdigit(): continue
    r = int(parts[0])
    for c, cell in enumerate(parts[1:14], start=1):
        if cell.strip(): gpos[cell.strip()] = (c, r)
for t, d in T.items():
    if gpos.get(d["name"]) != (d["col"], d["row"]):
        err(f"ASCII grid: {d['name']} at {gpos.get(d['name'])}, table says {(d['col'], d['row'])}")
if len(gpos) != len(T): err(f"ASCII grid has {len(gpos)} techs")
# table 3.1 column counts
for h, hdr, rows in tables(tech_text):
    if h.startswith("3.1 "):
        for r in rows:
            c = int(r[0]); n = sum(1 for d in T.values() if d["col"] == c)
            if int(r[2]) != n: err(f"table 3.1 column {c} lists {r[2]} techs, table 3.2 has {n}")
            if int(r[3]) != COLUMNS[c][1]: err(f"table 3.1 column {c} cost")
            if int(r[4].replace(",", "")) != n * COLUMNS[c][1]: err(f"table 3.1 column {c} science in column")
# eurekas
for t in T:
    if t not in eureka: err(f"{t}: no eureka row in table 3.4")
no_eu = sorted(t for t, r in eureka.items() if r[2] == "none")
if no_eu != ["tech.animal_husbandry", "tech.mining", "tech.pottery"]: err(f"techs without eureka: {no_eu}")

# ---------------------------------------------------------------- content-registry.md
REG = {}   # id -> dict(section, cells, header)
for h, hdr, rows in tables(reg_text):
    if not re.match(r"3\.\d+ ", h): continue
    for r in rows:
        m = re.match(r"^`([a-z]+\.[a-z0-9_]+)`$", r[0])
        if not m: continue
        i = m.group(1)
        if i in REG: err(f"registry: duplicate id {i}")
        REG[i] = dict(sec=h, row=dict(zip(hdr, r)), hdr=hdr)
        if h.startswith("3.15 ") or h.startswith("3.13 "):
            li = ids_in(r[2])[0]
            if li in REG: err(f"registry: duplicate id {li}")
            REG[li] = dict(sec=h, row={"Name": r[3] if h.startswith("3.15 ") else r[1] + " opener"}, hdr=hdr, secondary=True)
for i in REG:
    if not ID_RE.match(i): err(f"registry: {i} breaks REG-010")
    if i.split(".")[0] not in PREFIXES: err(f"registry: {i} has a prefix outside REG-040")
# REG-040 prefix table
reg040 = set()
for h, hdr, rows in tables(reg_text):
    if hdr[:2] == ["Prefix", "Category"]:
        for r in rows:
            reg040 |= set(re.findall(r"`([a-z]+)`", r[0]))
for p in {i.split(".")[0] for i in REG}:
    if p not in reg040: err(f"REG-040 lacks prefix {p}")
# display names unique within a category (great-person units vs classes etc. are different categories)
seen_names = {}
for i, d in REG.items():
    nm = d["row"].get("Name") or d["row"].get("Tree") or d["row"].get("Civilization")
    key = (i.split(".")[0], (nm or "").lower())
    if nm and key in seen_names: err(f"registry: display name '{nm}' used by {seen_names[key]} and {i}")
    seen_names[key] = i

def ub(i):
    d = REG[i]["row"]
    for k in d:
        if k.startswith("Unlocked by"): return d[k]
    return None
# tech rows of the registry agree with technology.md
for t, d in T.items():
    if t not in REG: err(f"registry lacks {t}"); continue
    r = REG[t]["row"]
    if r["Name"] != d["name"]: err(f"{t}: registry name '{r['Name']}' vs technology.md '{d['name']}'")
    if r["Era"].lower() != d["era"]: err(f"{t}: registry era {r['Era']} vs {d['era']}")
    rp = ids_in(ub(t))
    if sorted(rp) != sorted(d["pre"]): err(f"{t}: registry prerequisites {rp} vs {d['pre']}")
    m = re.match(r"([\d,]+) science; column (\d+), row (\d+)", r["Description"])
    if not m or (int(m.group(1).replace(",", "")), int(m.group(2)), int(m.group(3))) != (d["cost"], d["col"], d["row"]):
        err(f"{t}: registry description '{r['Description']}' does not match cost/column/row")
reg_techs = [i for i in REG if i.startswith("tech.") and i != "tech.future_tech"]
if sorted(reg_techs) != sorted(T): err("registry tech rows differ from technology.md")

# unlock parity (REG-120)
unlocked_by = {}
for t, d in T.items():
    for x in d["unlocks"]:
        if x not in REG: err(f"{t} unlocks {x}, which has no registry row")
        if x in unlocked_by: err(f"{x} is unlocked by both {unlocked_by[x]} and {t}")
        unlocked_by[x] = t
for i, d in REG.items():
    if i.startswith("tech."): continue
    u = ub(i)
    if u is None: continue
    named = [x for x in ids_in(u) if x.startswith("tech.")]
    if named:
        if len(named) != 1: err(f"{i}: 'Unlocked by' names {named}")
        elif unlocked_by.get(i) != named[0]:
            err(f"{i}: registry says {named[0]}, technology.md lists it under {unlocked_by.get(i)}")
        era = d["row"].get("Era")
        if era and named[0] in T and era.lower() != T[named[0]]["era"]:
            err(f"{i}: registry era {era} but its tech {named[0]} is {T[named[0]]['era']} (REG-120/130)")
    elif i in unlocked_by:
        err(f"{i}: listed by {unlocked_by[i]} but registry 'Unlocked by' is '{u}'")
# feature removal column also names techs
for i, d in REG.items():
    rf = d["row"].get("Removable from")
    if rf and rf.startswith("`tech."):
        t = ids_in(rf)[0]
        if t not in T: err(f"{i}: removal tech {t} unknown")

# every district, building, wonder, unit, improvement, resource, project, ability and policy opener has an unlock
for i, d in REG.items():
    if i.split(".")[0] in ("dist", "bld", "won", "unit", "imp", "res", "proj", "abl", "ptree", "diff", "mapsize", "maptype"):
        u = ub(i)
        if not u: err(f"{i}: empty 'Unlocked by'")

# ---------------------------------------------------------------- canonical rulings section C roster
sec_c = rul_text.split("## C.")[1].split("## D.")[0]
roster = {}
for line in sec_c.splitlines():
    m = re.match(r"^\| (Ancient|Classical|Medieval|Renaissance|Industrial|Modern) \| (.*) \|$", line)
    if not m: continue
    for ent in m.group(2).split("; "):
        mm = re.match(r"^(.+?) \((.*)\)$", ent.strip())
        roster[mm.group(1)] = (m.group(1).lower(), mm.group(2))
unit_by_name = {REG[i]["row"]["Name"]: i for i in REG if i.startswith("unit.")}
tech_by_name = {d["name"]: t for t, d in T.items()}
for nm, (era, spec) in roster.items():
    i = unit_by_name.get(nm)
    if not i: err(f"ruling C unit {nm} has no registry row"); continue
    r = REG[i]["row"]
    if r["Era"].lower() != era: err(f"{i}: registry era {r['Era']}, ruling C says {era}")
    for part in spec.split(", "):
        if part in tech_by_name and unlocked_by.get(i) != tech_by_name[part]:
            err(f"{i}: ruling C puts it at {part}, technology.md at {unlocked_by.get(i)}")
    # ruling C strengths in the registry description
    mcs = re.search(r"(\d+)", spec)
    if mcs and f"CS {mcs.group(1)}" not in r["Description"]:
        err(f"{i}: ruling C strength {mcs.group(1)} not in registry description '{r['Description']}'")
base_mil = [i for i in REG if i.startswith("unit.") and REG[i]["row"]["Class"] not in
            ("`uclass.civilian`", "`uclass.religious`", "`uclass.great_person`") and not REG[i]["row"]["Replaces"]]
uniq_mil = [i for i in REG if i.startswith("unit.") and REG[i]["row"]["Replaces"]]
if len(base_mil) != 33: err(f"{len(base_mil)} base military unit types, REG-300 says 33")
if len(uniq_mil) != 2: err(f"{len(uniq_mil)} unique units, REG-300 says 2")
if set(unit_by_name[n] for n in roster if n in unit_by_name) != set(base_mil):
    err(f"base military units differ from ruling C: {sorted(set(base_mil) ^ set(unit_by_name[n] for n in roster if n in unit_by_name))}")

# ruling C tech consequences
def need(cond, msg):
    if not cond: err("ruling C: " + msg)
tn = lambda n: tech_by_name.get(n)
need(tn("Steel") and T[tn("Steel")]["era"] == "modern", "Steel is Modern")
need(tn("Castles") and T[tn("Castles")]["era"] == "medieval", "Castles is Medieval")
need(tn("Ballistics") and T[tn("Ballistics")]["era"] == "industrial", "Ballistics is Industrial")
need(tn("Steam Power") and T[tn("Steam Power")]["era"] == "industrial", "Steam Power is Industrial")
need("tech.industrialization" in T["tech.steam_power"]["pre"], "Industrialization is a prerequisite of Steam Power")
need("tech.steel" in T["tech.combustion"]["pre"], "Steel is a prerequisite of Combustion")
for n in ["Shipbuilding", "Apprenticeship", "Chemistry", "Combustion", "Rocketry", "Astrology", "Drama and Poetry",
          "Theology", "Machinery", "Chivalry", "Metallurgy", "Navigation"]:
    need(n in tech_by_name, f"tech {n} present")
for gone in ["Military Engineering", "Military Tactics", "Stirrups", "Metal Casting", "Siege Tactics", "Cartography",
             "Square Rigging", "Engineering", "Irrigation", "Games and Recreation", "Celestial Navigation"]:
    need(gone not in tech_by_name, f"{gone} merged, not a separate tech")
for x, t in [("unit.battleship", "tech.steel"), ("res.oil", "tech.steel"), ("abl.urban_defenses", "tech.steel"),
             ("unit.pikeman", "tech.castles"), ("bld.medieval_walls", "tech.castles"),
             ("unit.field_cannon", "tech.ballistics"), ("unit.artillery", "tech.ballistics"),
             ("unit.ironclad", "tech.steam_power"), ("res.coal", "tech.industrialization")]:
    need(unlocked_by.get(x) == t, f"{x} at {t}")

# ---------------------------------------------------------------- strategic resources before their units
strat = {}
for i, d in REG.items():
    if i.startswith("res.") and d["row"]["Class"] == "strategic":
        t = ids_in(d["row"]["Unlocked by (visible from)"])[0]
        strat[d["row"]["Name"]] = (i, t)
        m = re.search(r"supply slots for (.*)$", d["row"]["Description"])
        for un in m.group(1).split(", "):
            ui = unit_by_name.get(un)
            if not ui: err(f"{i}: supply-slot unit {un} unknown"); continue
            if f"needs {d['row']['Name']}" not in REG[ui]["row"]["Description"]:
                err(f"{ui}: description lacks 'needs {d['row']['Name']}'")
for ui in unit_by_name.values():
    m = re.search(r"needs (Horses|Iron|Niter|Coal|Oil)", REG[ui]["row"]["Description"])
    if not m: continue
    ri, rt = strat[m.group(1)]
    ut = unlocked_by.get(ui)
    if ut is None: continue
    if rt not in known_by(ut):
        err(f"strategic: {ui} at {ut} needs {ri}, revealed by {rt}, which is not {ut} or one of its prerequisites")
for i in ["imp.oil_well", "imp.offshore_platform"]:
    if "tech.steel" not in known_by(unlocked_by[i]): err(f"{i} unlocked before Oil is revealed")

# ---------------------------------------------------------------- victory projects
for p in ["proj.launch_booster", "proj.launch_guidance", "proj.launch_capsule"]:
    if unlocked_by.get(p) != "tech.rocketry": err(f"{p} is not unlocked by Rocketry (A13)")
    if REG[p]["row"]["Cost (production)"] != "500": err(f"{p} cost is not 500 (A13)")
if REG["proj.utopia"]["row"]["Cost (production)"] != "450": err("Utopia cost is not 450 (A12)")
if not per_era["industrial"]: err("no Industrial-era tech for Utopia")
for need_t, why in [("bld.factory", "space components need a Factory"), ("dist.industrial_zone", "space components need an Industrial Zone"),
                    ("dist.theater_square", "Utopia needs a Theater Square")]:
    if unlocked_by.get(need_t) not in ANC["tech.rocketry"] | {"tech.rocketry"}: err(why)

# ---------------------------------------------------------------- content ids cited in the two documents exist
exempt = set()
neg = reg_text.split("## 9. Test scenarios")[1].split("## 11. Derivation")[0]
exempt |= set(ids_in(neg))
for doc, text in [("technology.md", tech_text), ("content-registry.md", reg_text)]:
    for x in sorted(set(ids_in(text))):
        p = x.split(".")[0]
        if p not in PREFIXES or p in REG070: continue
        if x in REG: continue
        if doc == "content-registry.md" and x in exempt: continue
        if x == "pol.tradition_legalism": continue   # REG-070 example
        err(f"{doc}: cites {x}, which has no registry row")
# eureka hooks cite real ids
for t, r in eureka.items():
    for x in re.findall(r"\b((?:imp|res|bld|dist|unit|uclass|gp)\.[a-z_]+)", r[2]):
        if x not in REG: err(f"eureka {t}: hook cites unknown {x}")


# ---------------------------------------------------------------- tree-dependent numbers in technology.md section 9
order_cr = sorted(T, key=lambda t: (T[t]["col"], T[t]["row"]))
def research_path(known, target):
    need = (ANC[target] | {target}) - set(known)
    return [t for t in order_cr if t in need]
tests = tech_text.split("## 9. Test scenarios")[1].split("## 10.")[0]
path = research_path([], "tech.education")
path_names = ", ".join(T[t]["name"] for t in path)
path_cost = sum(T[t]["cost"] for t in path)
if f"the queue is {path_names} ({path_cost:,} science of base cost in all)" not in tests:
    err(f"test 10 should read: the queue is {path_names} ({path_cost} science)")
has_eu = [t for t in order_cr if eureka[t][2] != "none"]
known = {"tech.pottery", "tech.mining"}; boosted = {"tech.sailing"}
pool = [t for t in has_eu if T[t]["era"] in ("ancient", "classical") and t not in known and t not in boosted]
if f"({len(pool)} techs" not in tests or f"{T[pool[2]]['name']} (index 2) is boosted" not in tests:
    err(f"test 11: pool has {len(pool)} techs, index 2 is {T[pool[2]]['name']}")
if "the pool is " + ", ".join(T[t]["name"] for t in pool) + " (" not in tests:
    err("test 11 pool list: " + ", ".join(T[t]["name"] for t in pool))
anc_all = [t for t in order_cr if T[t]["era"] == "ancient"]
known13 = set(anc_all) - {"tech.the_wheel"} | {"tech.currency", "tech.mathematics"}
gl = [t for t in has_eu if T[t]["era"] in ("ancient", "classical") and t not in known13 and t != "tech.drama_poetry"]
if "eurekas trigger, in this order, for " + ", ".join(T[t]["name"] for t in gl[:-1]) + " and " + T[gl[-1]]["name"] not in tests:
    err("test 13 order: " + ", ".join(T[t]["name"] for t in gl))

# ---------------------------------------------------------------- report
counts = {}
for i, d in REG.items():
    if d.get("secondary"): continue
    counts.setdefault(d["sec"].split(" (")[0], 0)
    counts[d["sec"].split(" (")[0]] += 1
rep = ["Spine check (technology.md + content-registry.md + canonical-rulings.md)",
       f"techs: {len(T)}; per era: " + ", ".join(f"{ERA_NAME[e]} {len(per_era[e])}" for e in ERAS),
       "science per era: " + ", ".join(f"{ERA_NAME[e]} {era_tot[e]}" for e in ERAS) + f"; total {total}",
       f"ancient split: {anc.count(16)} at 16, {anc.count(40)} at 40",
       "column sizes: " + ", ".join(f"c{c}={sum(1 for d in T.values() if d['col'] == c)}" for c in sorted(COLUMNS)),
       f"acyclic: {acyclic}; leaves: {leaves}; Rocketry ancestors: {len(ANC.get('tech.rocketry', []))}",
       f"layout violations (crossings, lines through cells, shared cells): {len(lay)}",
       f"techs without eureka: {[t.split('.')[1] for t in no_eu]}",
       f"ruling C units checked: {len(roster)}; base military {len(base_mil)}, unique {len(uniq_mil)}",
       "strategic reveal before use: " + ", ".join(f"{n} {t.split('.')[1]}" for n, (i, t) in strat.items()),
       "registry rows: " + ", ".join(f"{k.split(' ', 1)[1]} {v}" for k, v in counts.items()),
       f"registry ids: {len(REG)} ({sum(1 for d in REG.values() if d.get('secondary'))} in Opener ID and Leader ID columns); tech-unlocked ids: {len(unlocked_by)}",
       f"test 10 queue: {len(path)} techs, {path_cost} science; test 11 pool: {len(pool)} techs; test 13: {len(gl)} eurekas",
       "ERRORS: " + ("none" if not errors else "\n  " + "\n  ".join(errors))]
out = "\n".join(rep)
print("```text\n" + out + "\n```" if "--md" in sys.argv else out)
sys.exit(1 if errors else 0)
