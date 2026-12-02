"""Registry lens: content-ID conformance across every design document and architecture.md.

Compares every `category.name` content ID used in docs/design/*.md and docs/architecture.md with
content-registry.md (REG). Reports:
  A. IDs used but not registered (REG-420), split into: backticked in prose/tables, inside fenced code,
     and bare (unbackticked) mentions; REG-070 kinds are checked against their owning document's tables.
  B. Registered IDs that no owning document specifies (Owner column doc, and the category's expected doc),
     distinguishing "appears in a data-table first column" from "mentioned only in passing".
  C. Display-name mismatches: owning-doc Name columns, "Name (`id`)" prose patterns, tech names.
  D. Unlock-tech disagreements: registry vs technology.md vs owning-doc "Unlocked by"/"Tech" columns.
  E. Era disagreements: content era (registry / owning doc) vs its unlocking tech's era.
  F. Architecture: content-ID prefix list and Ruleset file names vs REG-040.
  G. Wrong-prefix / malformed IDs (alternative category words, hyphens, capitals).

Run: python3 -I registry_check.py [--verbose]
Read-only: edits nothing.
"""
import re, glob, os, sys
from collections import defaultdict

PLAN = "/home/dabest/gamedev/plan"
D = f"{PLAN}/repo/docs"
DESIGN = sorted(glob.glob(f"{D}/design/*.md"))
ARCH = f"{D}/architecture.md"
FILES = [f for f in DESIGN if not f.endswith("README.md")] + [f"{D}/design/README.md", ARCH]
REG_MD = f"{D}/design/content-registry.md"
TECH_MD = f"{D}/design/technology.md"
VERBOSE = "--verbose" in sys.argv
base = os.path.basename

# ------------------------------------------------------------------ markdown helpers
def cells(line):
    body = line.strip()
    body = body[1:] if body.startswith("|") else body
    body = body[:-1] if body.endswith("|") and not body.endswith("\\|") else body
    return [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", body)]

def tables(text):
    """(line_no, heading, header, rows[(line_no, cells)]) for every markdown table (outside code fences)."""
    heading, lines = "", text.splitlines(); i = 0; fence = False
    while i < len(lines):
        l = lines[i]
        if l.lstrip().startswith("```"): fence = not fence
        if not fence and l.startswith("#"): heading = l.lstrip("#").strip()
        if not fence and l.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[-:| ]+\|$", lines[i + 1].strip()):
            hdr = cells(l); rows = []; start = i + 1; i += 2
            while i < len(lines) and lines[i].startswith("|"):
                rows.append((i + 1, cells(lines[i]))); i += 1
            yield start, heading, hdr, rows; continue
        i += 1

def ids_bt(s):
    """IDs that form a whole backticked code span."""
    return re.findall(r"`([a-z]+\.[a-z0-9_]+)`", s)

# ------------------------------------------------------------------ registry
reg_text = open(REG_MD).read()
REG040 = {}   # prefix -> (category, data file, owner)
for _, h, hdr, rows in tables(reg_text):
    if hdr[:2] == ["Prefix", "Category"]:
        for _, r in rows:
            for p in re.findall(r"`([a-z]+)`", r[0]):
                REG040[p] = (r[1], r[2].strip("`"), r[3])
PREFIXES = set(REG040)
REG070 = {"promo", "person", "religion", "moment", "reward", "quest", "attitude", "promise", "casus"}
REG = {}   # id -> dict(sec, row dict, line)
for _, h, hdr, rows in tables(reg_text):
    if not re.match(r"3\.\d+ ", h): continue
    for ln, r in rows:
        m = re.match(r"^`([a-z]+\.[a-z0-9_]+)`$", r[0])
        if not m: continue
        i = m.group(1)
        REG[i] = dict(sec=h, row=dict(zip(hdr, r)), line=ln)
        if h.startswith("3.13 "):
            REG[ids_bt(r[2])[0]] = dict(sec=h, row={"Name": r[1] + " opener", "Owner": r[5], "Era": r[3],
                                                    "Unlocked by": r[4]}, line=ln, secondary=True)
        if h.startswith("3.15 "):
            REG[ids_bt(r[2])[0]] = dict(sec=h, row={"Name": r[3], "Owner": r[6]}, line=ln, secondary=True)

def rname(i):
    r = REG[i]["row"]
    return r.get("Name") or r.get("Civilization") or r.get("Tree")

def rub(i):
    for k, v in REG[i]["row"].items():
        if k.startswith("Unlocked by"): return v
    return ""

def rtech(i):
    t = [x for x in ids_bt(rub(i)) if x.startswith("tech.")]
    return t[0] if len(t) == 1 else None

def rowner(i):
    return REG[i]["row"].get("Owner", "").strip()

# out-of-scope negative examples quoted in REG sections 9-10 are exempt (REG-420)
neg = reg_text.split("## 9. Test scenarios")[1].split("## 11. Derivation")[0]
EXEMPT = set(re.findall(r"`([a-z]+\.[a-z0-9_]+)`", neg))
EXEMPT_EXAMPLES = {"pol.tradition_legalism", "person.euclid"}   # REG-070 examples in REG/README

# ------------------------------------------------------------------ technology.md
tech_text = open(TECH_MD).read()
T = {}; T_UNLOCK = {}
for _, h, hdr, rows in tables(tech_text):
    if h.startswith("3.2 "):
        for ln, r in rows:
            t = ids_bt(r[0])[0]
            T[t] = dict(name=r[1], era=r[2].lower(), unlocks=ids_bt(r[7]), line=ln)
            for x in ids_bt(r[7]):
                T_UNLOCK[x] = t
TECH_ERA = {t: d["era"] for t, d in T.items()}
TECH_ERA["tech.future_tech"] = "modern"

# ------------------------------------------------------------------ extraction
ID_ANY = re.compile(r"(?<![A-Za-z0-9_./-])([a-z]+)\.([a-z0-9_]+)(?![A-Za-z0-9_(-])")
ALT_PREFIX = {"building", "buildings", "district", "districts", "wonder", "wonders", "improvement", "improvements",
              "resource", "resources", "feature", "features", "terrain", "terrains", "policy", "policies", "belief",
              "beliefs", "tech", "techs", "technology", "leader", "leaders", "citystate", "city_state", "natural",
              "naturalwonder", "project", "projects", "ability", "abilities", "dedication", "dedications", "great",
              "greatperson", "units", "eras", "civs", "unitclass", "class", "pantheon", "difficulty", "map"}

def split_fences(text):
    """yield (line_no, line, in_fence)"""
    fence = False
    for n, l in enumerate(text.splitlines(), 1):
        if l.lstrip().startswith("```"):
            fence = not fence; yield n, l, True; continue
        yield n, l, fence

USES = defaultdict(lambda: defaultdict(list))        # id -> doc -> [(line, kind)]
for f in FILES:
    text = open(f).read()
    for n, l, fence in split_fences(text):
        spans = [(m.start(), m.end()) for m in re.finditer(r"`[^`]*`", l)] if not fence else []
        for m in ID_ANY.finditer(l):
            p, nm = m.group(1), m.group(2)
            if p not in PREFIXES: continue
            if fence: kind = "fence"
            elif any(a <= m.start() and m.end() <= b for a, b in spans):
                # whole span or embedded in a longer span
                kind = "bt" if any(a == m.start() - 1 and b == m.end() + 1 for a, b in spans) else "bt-embedded"
            else: kind = "bare"
            USES[f"{p}.{nm}"][base(f)].append((n, kind))

# ------------------------------------------------------------------ REG-070 definitions (owning-doc first columns)
DEF070 = defaultdict(set)   # id -> docs whose table first column defines it
FIRSTCOL = defaultdict(lambda: defaultdict(list))   # id -> doc -> [(line, heading, header)]
ROWS = defaultdict(lambda: defaultdict(list))       # id -> doc -> [(line, heading, header, row)]
for f in FILES:
    text = open(f).read()
    for ln0, h, hdr, rows in tables(text):
        for ln, r in rows:
            for ci in range(0, len(r)):
                # first column, plus repeated ID columns of multi-column tables (art-audio glyphs, ai tiers)
                if ci > 0 and not (ci < len(hdr) and hdr[ci] in ("ID", "Wonder", "Belief")): continue
                for x in ids_bt(r[ci]) if re.match(r"^`[a-z]+\.[a-z0-9_]+`", r[ci]) else []:
                    FIRSTCOL[x][base(f)].append((ln, h, hdr[0] if hdr else ""))
                    ROWS[x][base(f)].append((ln, h, hdr, r))
                    if x.split(".")[0] in REG070 or (x.startswith("pol.") and x not in REG):
                        DEF070[x].add(base(f))
                    break
                if ci == 0 and not re.match(r"^`[a-z]+\.[a-z0-9_]+`", r[0]): pass

OWN070 = {"promo": "units-combat.md", "person": "great-people.md", "religion": "religion.md",
          "moment": "eras-ages.md", "reward": "world.md", "quest": "city-states.md", "attitude": "diplomacy.md",
          "promise": "diplomacy.md", "casus": "diplomacy.md", "pol": "culture-policies.md"}

out = []
def sec(title): out.append("\n## " + title)
def say(s): out.append(s)

def where(i, docs=None, limit=4):
    parts = []
    for d, occ in sorted(USES[i].items()):
        if docs and d not in docs: continue
        lines = sorted({n for n, _ in occ})
        kinds = sorted({k for _, k in occ})
        parts.append(f"{d}:{','.join(map(str, lines[:limit]))}{'...' if len(lines) > limit else ''}[{'/'.join(kinds)}]")
    return "; ".join(parts)

# ------------------------------------------------------------------ A. used but not registered
sec("A. IDs used but not registered")
unreg = []
for i in sorted(USES):
    p = i.split(".")[0]
    if i in REG: continue
    if p in REG070 or (p == "pol"):
        continue
    docs = {d for d in USES[i] if d != "content-registry.md" or i not in EXEMPT}
    if not docs: continue
    unreg.append(i)
    say(f"  {i}: {where(i)}")
sec("A2. REG-070 IDs used but not defined in their owning document's table")
for i in sorted(USES):
    p = i.split(".")[0]
    if not (p in REG070 or p == "pol"): continue
    if i in REG or i in EXEMPT_EXAMPLES: continue
    own = OWN070[p]
    if own in DEF070.get(i, set()): continue
    say(f"  {i} (owner {own}; defined in {sorted(DEF070.get(i, []))}): {where(i)}")
sec("A3. REG-070 IDs defined in a table of a non-owning document")
for i, ds in sorted(DEF070.items()):
    p = i.split(".")[0]
    bad = ds - {OWN070[p]}
    if bad: say(f"  {i}: defined in {sorted(bad)} (owner {OWN070[p]})")

# ------------------------------------------------------------------ B. registered but not specified by an owning doc
sec("B. Registered IDs not specified by their owning document")
CAT_DOCS = {"unit": {"units-combat.md", "civilizations.md", "great-people.md", "religion.md", "trade.md",
                     "tiles-improvements.md", "cities.md"},
            "uclass": {"units-combat.md"}, "dist": {"districts-buildings-wonders.md", "civilizations.md", "cities.md"},
            "bld": {"districts-buildings-wonders.md", "civilizations.md", "units-combat.md", "religion.md", "cities.md"},
            "won": {"districts-buildings-wonders.md"}, "proj": {"districts-buildings-wonders.md", "victory-flow.md",
                                                                "culture-policies.md"},
            "tech": {"technology.md"}, "era": {"eras-ages.md"}, "ptree": {"culture-policies.md"},
            "pol": {"culture-policies.md"}, "gp": {"great-people.md"}, "civ": {"civilizations.md"},
            "ldr": {"civilizations.md"}, "cs": {"city-states.md"}, "nw": {"world.md"},
            "bel": {"religion.md"}, "ded": {"eras-ages.md"}, "diff": {"victory-flow.md"},
            "mapsize": {"map.md"}, "maptype": {"map.md"}, "ter": {"tiles-improvements.md"},
            "feat": {"tiles-improvements.md"}, "res": {"tiles-improvements.md"},
            "imp": {"tiles-improvements.md", "units-combat.md", "trade.md", "world.md"},
            "abl": {"units-combat.md", "trade.md", "tiles-improvements.md", "diplomacy.md"},
            "faction": {"world.md", "loyalty.md"}}
for i in sorted(REG):
    own = rowner(i)
    if own and own not in [base(f) for f in FILES]:
        say(f"  {i}: Owner column '{own}' is not a design document")
        continue
    in_owner_table = own in FIRSTCOL.get(i, {})
    mentioned_owner = own in USES.get(i, {})
    if not in_owner_table:
        other_tables = sorted(d for d in FIRSTCOL.get(i, {}) if d != "content-registry.md")
        say(f"  {i} [{rname(i)}] owner={own}: in owner data table: no; mentioned in owner: "
            f"{'yes ' + where(i, {own}) if mentioned_owner else 'NO'}; other data tables: {other_tables}")

# ------------------------------------------------------------------ C. display names
sec("C. Display-name mismatches")
NAME_COLS = ("Name", "Name / adjective", "Display name", "Tree", "Civilization")
def norm(s): return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
for i in sorted(ROWS):
    if i not in REG: continue
    rn = rname(i)
    for d, rows in ROWS[i].items():
        if d == "content-registry.md": continue
        for ln, h, hdr, r in rows:
            for k, v in zip(hdr, r):
                if k in NAME_COLS and v:
                    nm = v.split(" / ")[0].strip()
                    if norm(nm) != norm(rn) and norm(rn) not in norm(nm):
                        say(f"  {i}: registry '{rn}' vs {d}:{ln} '{v}'")
# tech names in technology.md vs registry handled by spine-check; prose patterns "Name (`id`)"
PAT = re.compile(r"((?:[A-Z][A-Za-z'\-]*\.? ?)(?:(?:of|the|de|do|del|and|e|-) ?|[A-Z][A-Za-z'\-]*\.? ?){0,4})\(`([a-z]+\.[a-z0-9_]+)`")
prose_mis = defaultdict(set)
for f in FILES:
    if f == REG_MD: continue
    for n, l, fence in split_fences(open(f).read()):
        if fence: continue
        for m in PAT.finditer(l):
            nm, i = m.group(1).strip(), m.group(2)
            if i not in REG: continue
            rn = rname(i)
            a, b = norm(nm), norm(rn)
            if not a or b in a or a in b: continue
            # also accept a trailing match of the registry name
            if a.endswith(b) or b.endswith(a): continue
            prose_mis[(i, nm)].add(f"{base(f)}:{n}")
for (i, nm), locs in sorted(prose_mis.items()):
    say(f"  prose: {i} registry '{rname(i)}' written '{nm}' at {', '.join(sorted(locs)[:5])}")

# ------------------------------------------------------------------ D. unlock disagreements
sec("D. Unlock-tech disagreements")
TECH_HDR = re.compile(r"^(Unlocked by|Tech\b|Unlocked\b|Prerequisite tech)", re.I)
for i in sorted(REG):
    if i.startswith("tech."): continue
    rt = rtech(i)
    tt = T_UNLOCK.get(i)
    if rt != tt and (rt or tt):
        say(f"  {i}: registry {rt} vs technology.md {tt}")
    for d, rows in ROWS.get(i, {}).items():
        if d in ("content-registry.md", "technology.md"): continue
        for ln, h, hdr, r in rows:
            for k, v in zip(hdr, r):
                if TECH_HDR.match(k):
                    ts = [x for x in re.findall(r"tech\.[a-z0-9_]+", v)]
                    vv = v.strip("` ").lower()
                    if ts:
                        if rt not in ts or len(set(ts)) > 1:
                            say(f"  {i}: registry {rt or rub(i)} vs {d}:{ln} [{k}] '{v}'")
                    elif rt and vv not in ("",):
                        say(f"  {i}: registry {rt} vs {d}:{ln} [{k}] '{v}' (no tech named)")
# reverse: owning doc tables naming a tech for something registry says is not tech-unlocked handled above
# technology.md unlocks that are not registered
for x, t in sorted(T_UNLOCK.items()):
    if x not in REG: say(f"  technology.md: {t} unlocks unregistered {x}")

# ------------------------------------------------------------------ E. eras
sec("E. Era disagreements")
ERA_HDR = re.compile(r"^Era\b(?! score)", re.I)
for i in sorted(REG):
    r = REG[i]["row"]
    era = (r.get("Era") or "").lower()
    rt = rtech(i) if not i.startswith("tech.") else None
    if rt and era and TECH_ERA.get(rt) != era:
        say(f"  {i}: registry era {era} vs tech {rt} era {TECH_ERA.get(rt)}")
    for d, rows in ROWS.get(i, {}).items():
        if d == "content-registry.md": continue
        for ln, h, hdr, rr in rows:
            for k, v in zip(hdr, rr):
                if ERA_HDR.match(k) and v:
                    ve = v.split()[0].lower().strip("`")
                    if era and ve != era:
                        say(f"  {i}: registry era {era} vs {d}:{ln} [{k}] '{v}'")
                    t2 = [x for x in ids_bt(" ".join(rr)) if x.startswith("tech.")]
                    if t2 and TECH_ERA.get(t2[0]) and ve != TECH_ERA[t2[0]] and i.split('.')[0] not in ('person',):
                        say(f"  {i}: {d}:{ln} era '{v}' vs its row's tech {t2[0]} ({TECH_ERA[t2[0]]})")

# ------------------------------------------------------------------ F. architecture prefixes and files
sec("F. architecture.md content-ID prefixes and Ruleset files vs REG-040")
arch = open(ARCH).read()
arch_prefixes = set(re.findall(r"`([a-z]+)\.\$\{string\}`", arch)) | set(re.findall(r"\"([a-z]+)\.\"", arch))
say(f"  template-literal prefixes in architecture.md: {sorted(arch_prefixes)}")
say(f"  REG-040 prefixes missing there: {sorted(PREFIXES - arch_prefixes)}")
say(f"  prefixes there missing from REG-040: {sorted(arch_prefixes - PREFIXES)}")
arch_json = set(re.findall(r"([a-z][a-z-]*\.json)", arch))
reg_json = {v[1] for v in REG040.values()}
say(f"  REG-040 data files not in architecture.md: {sorted(reg_json - arch_json)}")
say(f"  architecture.md rules json files not in REG-040: {sorted(j for j in arch_json - reg_json)}")

# ------------------------------------------------------------------ G. malformed / wrong-prefix IDs
sec("G. Malformed or wrong-prefix ID-like tokens (backticked)")
bad = defaultdict(set)
for f in FILES:
    for n, l, fence in split_fences(open(f).read()):
        for m in re.finditer(r"`([A-Za-z_]+)\.([A-Za-z0-9_\-]+)`", l):
            p, nm = m.group(1), m.group(2)
            tok = f"{p}.{nm}"
            if p in PREFIXES and re.match(r"^[a-z0-9_]+$", nm): continue
            if p.lower() in PREFIXES or p in ALT_PREFIX:
                bad[tok].add(f"{base(f)}:{n}")
for t, locs in sorted(bad.items()):
    say(f"  {t}: {', '.join(sorted(locs)[:6])}")

# ------------------------------------------------------------------ H. bare mentions of registered IDs (not backticked)
if VERBOSE:
    sec("H. unregistered IDs appearing only bare or in code fences (likely code identifiers)")
    for i in sorted(USES):
        if i in REG: continue
        kinds = {k for occ in USES[i].values() for _, k in occ}
        if kinds <= {"bare", "fence"}: say(f"  {i}: {where(i)}")

print("Registry lens check")
print(f"registry ids: {len(REG)}; techs: {len(T)}; tech-unlocked: {len(T_UNLOCK)}; docs scanned: {len(FILES)}")
print("\n".join(out))
