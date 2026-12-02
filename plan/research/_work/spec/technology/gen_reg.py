"""Renders the registry tables (fragments/reg_*.md) from reg_data.py and tech_data.py."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tech_data import TECHS, COLUMNS, ERA_NAMES, ERAS
import reg_data as R
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fragments")
D = R.D
unlocked_by, era_of_tech = {}, {}
for t, n, c, r, ps, u, m in TECHS:
    era_of_tech[t] = COLUMNS[c][0]
    for x in u: unlocked_by[x] = t
def code(x): return f"`{x}`"
def own(k): return D.get(k, k)
def ub(i, field):
    f = str(field)
    if i in unlocked_by:
        t = unlocked_by[i]
        extra = ""
        if "unique" in f:
            civ = f[f.index("civ."):].split(" ")[0]
            extra = f" (`{civ}` unique)"
        return f"`tech.{t}`" + extra
    if "civ." in f: return f.replace("civ.", "`civ.").replace(" unique)", "` unique)")
    return {"gp": "great-person points", "religion": "religion (faith purchase)"}.get(f, f)
def era(i, default="ancient"):
    if i in unlocked_by: return ERA_NAMES[era_of_tech[unlocked_by[i]]]
    return ERA_NAMES.get(default, default)
import re
_ID = re.compile(r"(?<![`\w.])((?:tech|res|cs|bld|dist|unit|imp|won|pol|civ|era|abl|bel|gp|nw|proj|feat|ter|uclass|faction|ldr|ded)\.[a-z0-9_]+)(?![`\w])")
def tick(c):
    return _ID.sub(r"`\1`", str(c))
def table(head, rows):
    out = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    out += ["| " + " | ".join(tick(c) for c in r) + " |" for r in rows]
    return "\n".join(out) + "\n"
frag = {}
frag["ter"] = table(["ID", "Name", "Era", "Unlocked by", "Owner", "Kind", "Description"],
    [(code(i), n, "Ancient", "start", own("TILE"), k, d) for i, n, k, d in R.TERRAINS])
frag["feat"] = table(["ID", "Name", "Era", "Unlocked by", "Owner", "Removable from", "Description"],
    [(code(i), n, "Ancient", "start", own("TILE"), (code(rm) if rm != "never" else "never"), d) for i, n, rm, d in R.FEATURES])
frag["res"] = table(["ID", "Name", "Class", "Era", "Unlocked by (visible from)", "Improvement", "Owner", "Description"],
    [(code(i), n, cl, era(i), ub(i, rv), (code(im) if im != "none" else "none").replace(" / ", "` / `"), own("TILE"), d)
     for i, n, cl, im, rv, d in R.RESOURCES])
frag["imp"] = table(["ID", "Name", "Era", "Unlocked by", "Owner", "Description"],
    [(code(i), n, era(i), ub(i, u), own(o), d) for i, n, u, o, d in R.IMPROVEMENTS])
frag["unit"] = table(["ID", "Name", "Class", "Era", "Unlocked by", "Cost (production)", "Replaces", "Owner", "Description"],
    [(code(i), n, code("uclass." + cl), era(i, e or "ancient"), ub(i, u), cost, code(rp) if rp else "", own(o), d)
     for i, n, cl, e, u, cost, rp, o, d in R.UNITS])
def dcost(c):
    if c == "specialty": return "60 x (1 + 0.6 x eraIndex)"
    if c == "aqueduct": return "40 x (1 + 0.6 x eraIndex)"
    if c.startswith("specialty, half"): return "half of 60 x (1 + 0.6 x eraIndex)"
    return c
frag["dist"] = table(["ID", "Name", "Era", "Unlocked by", "Cost (production)", "Replaces", "Owner", "Description"],
    [(code(i), n, era(i), ub(i, u), dcost(c), code(rp) if rp else "", own(o), d) for i, n, u, c, rp, o, d in R.DISTRICTS])
frag["bld"] = table(["ID", "Name", "District", "Era", "Unlocked by", "Cost (production)", "Replaces", "Owner", "Description"],
    [(code(i), n, code(dd), era(i), ub(i, u), c, code(rp) if rp else "", own(o), d) for i, n, dd, u, c, rp, o, d in R.BUILDINGS])
frag["won"] = table(["ID", "Name", "Era", "Unlocked by", "Cost (production)", "Owner", "Placement", "Effect"],
    [(code(i), n, era(i), ub(i, "T"), c, own("DIST"), p, d) for i, n, c, p, d in R.WONDERS])
frag["proj"] = table(["ID", "Name", "Era", "Unlocked by", "Cost (production)", "Owner", "Description"],
    [(code(i), n, (era(i) if i in unlocked_by else ("Industrial" if i == "proj.utopia" else era(u))),
      ub(i, u) if i in unlocked_by else (code(u) if u.startswith("dist.") else u), c, own(o), d) for i, n, u, c, o, d in R.PROJECTS])
trows = []
for t, n, c, r, ps, u, m in sorted(TECHS, key=lambda x: (x[2], x[3])):
    pre = ", ".join(code("tech." + p) for p in ps) or "start (no prerequisite)"
    trows.append((code("tech." + t), n, ERA_NAMES[COLUMNS[c][0]], pre, D["TECH"], f"{COLUMNS[c][1]} science; column {c}, row {r}"))
trows.append((code("tech.future_tech"), "Future Tech", "Modern", "all 40 techs", D["TECH"], "Repeatable after the tree; not one of the 40; score only"))
frag["tech"] = table(["ID", "Name", "Era", "Unlocked by (prerequisites)", "Owner", "Description"], trows)
erows = []
for i, e in enumerate(ERAS):
    colsx = [c for c in COLUMNS if COLUMNS[c][0] == e]
    n = sum(1 for t in TECHS if COLUMNS[t[2]][0] == e)
    erows.append((code("era." + e), ERA_NAMES[e], i, "start" if i == 0 else "first tech of the era (eras-ages.md)", D["ERA"],
                  f"eraIndex {i}; tree columns {colsx[0]}-{colsx[-1]}; {n} techs"))
frag["era"] = table(["ID", "Name", "eraIndex", "Unlocked by", "Owner", "Description"], erows)
frag["pol"] = table(["ID", "Tree", "Era", "Unlocked by", "Owner", "Description"],
    [(code(i), n, ERA_NAMES[e], ("start" if e == "ancient" else f"civ era reaches {code('era.' + e)}"), D["POL"], d) for i, n, e, d in R.POLICY_TREES])
frag["gp"] = table(["ID", "Name", "Era", "Unlocked by", "Owner", "Points from", "Description"],
    [(code(i), n, "Classical", "great-person points", D["GP"], code(dd), d) for i, n, dd, d in R.GP_CLASSES])
frag["civ"] = table(["ID", "Civilization", "Leader ID", "Leader", "Unique", "Unlocked by", "Owner", "Role", "Ability"],
    [(code(i), n, code(li), l, code(u), "game setup", D["CIV"], role, d) for i, n, li, l, u, role, d in R.CIVS])
frag["cs"] = table(["ID", "Name", "Type", "Era", "Unlocked by", "Owner", "Description"],
    [(code(i), n, ty, "Ancient", "map generation", D["CS"], d) for i, n, ty, d in R.CITY_STATES])
frag["nw"] = table(["ID", "Name", "Tiles", "Era", "Unlocked by", "Owner", "Description"],
    [(code(i), n, tl, "Ancient", "map generation", D["WORLD"], d) for i, n, tl, d in R.NATURAL_WONDERS])
frag["uclass"] = table(["ID", "Name", "Has promotions", "Owner", "Description"],
    [(code(i), n, p, D["UNIT"], d) for i, n, p, d in R.UCLASSES])
frag["abl"] = table(["ID", "Name", "Era", "Unlocked by", "Owner", "Description"],
    [(code(i), n, era(i), ub(i, u), own(o), d) for i, n, u, o, d in R.ABILITIES])
frag["bel"] = table(["ID", "Name", "Class", "Unlocked by", "Owner", "Description"],
    [(code(i), n, cl, "pantheon choice" if cl == "pantheon" else "religion founding or enhancing", D["REL"], d) for i, n, cl, d in R.BELIEFS])
frag["ded"] = table(["ID", "Name", "Unlocked by", "Owner", "Description"],
    [(code(i), n, "era transition", D["ERA"], d) for i, n, d in R.DEDICATIONS])
frag["faction"] = table(["ID", "Name", "Owner", "Description"], [(code(i), n, own(o), d) for i, n, o, d in R.FACTIONS])
for k, v in frag.items():
    open(os.path.join(OUT, f"reg_{k}.md"), "w").write(v)
print("wrote", len(frag), "registry fragments")
