"""Lint units-combat.md: words, rule IDs, content IDs vs registry. Run: python3 -I lint.py"""
import re, sys
D = "/home/dabest/gamedev/plan/repo/docs/design/"
doc = open(D + "units-combat.md").read()
reg = open(D + "content-registry.md").read()
print("words:", len(doc.split()))
ids = re.findall(r"\*\*UNIT-(\d{3})\*\*", doc)
print("rules:", len(ids), "dupes:", sorted({i for i in ids if ids.count(i) > 1}))
nums = [int(i) for i in ids]
print("ordered:", nums == sorted(nums))
cited = set(re.findall(r"UNIT-(\d{3})", doc))
print("cited but undefined:", sorted(cited - set(ids)))
prefixes = "ter feat res imp unit uclass dist bld won proj tech era ptree pol gp person civ ldr cs nw abl bel ded faction diff mapsize maptype promo religion moment reward quest attitude promise casus".split()
regids = set()
for line in reg.splitlines():
    if line.startswith("| `"):
        cells = [c.strip() for c in line.split("|")[1:-1]]
        for c in cells:
            for m in re.findall(r"`([a-z]+\.[a-z0-9_]+)`", c):
                if cells.index(c) == 0 or "Opener" in c or True:
                    pass
        first = re.findall(r"`([a-z]+\.[a-z0-9_]+)`", cells[0])
        regids.update(first)
        # opener and leader columns
        for c in cells[1:4]:
            m = re.fullmatch(r"`((pol|ldr)\.[a-z0-9_]+)`", c)
            if m: regids.add(m.group(1))
tok = set(re.findall(r"`([a-z]+\.[a-z0-9_]+)`", doc))
bad = sorted(t for t in tok if t.split(".")[0] in prefixes and t not in regids and not t.startswith("promo."))
print("unknown content ids:", bad)
promos = re.findall(r"\| `(promo\.[a-z_]+)` \|", doc)
print("promotions:", len(promos), "dupes:", sorted({p for p in promos if promos.count(p) > 1}))
units = re.findall(r"^\| `(unit\.[a-z_]+)` \| (melee|recon|ranged|anti-cav|heavy cav|light cav|naval melee|naval ranged|siege) ", doc, re.M)
print("roster rows:", len(units))
