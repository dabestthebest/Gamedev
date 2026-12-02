"""Scratch: simulate the proposed REG-420 lint for REG-070 kinds.

For each REG-070 prefix, collect IDs that appear in an ID column of a data table
(a column whose header contains 'ID', or the first column) in the owning document,
then list backticked tokens in all design docs that are not defined there.
"""
import re
import sys
from pathlib import Path

DESIGN = Path(sys.argv[1])
OWNERS = {
    "pol": "culture-policies.md",
    "person": "great-people.md",
    "promo": "units-combat.md",
    "religion": "religion.md",
    "moment": "eras-ages.md",
    "reward": "world.md",
    "quest": "city-states.md",
    "attitude": "diplomacy.md",
    "promise": "diplomacy.md",
    "casus": "diplomacy.md",
}
TOKEN = re.compile(r"`([a-z]+\.[a-z0-9_]+)`")


def table_ids(text):
    ids = set()
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            headers = [h.strip() for h in line.strip().strip("|").split("|")]
            cols = [0] + [k for k, h in enumerate(headers) if "ID" in h or h.lower() == "id"]
            j = i + 2
            while j < len(lines) and lines[j].startswith("|"):
                cells = [c.strip() for c in lines[j].strip().strip("|").split("|")]
                for k in set(cols):
                    if k < len(cells):
                        for m in TOKEN.finditer(cells[k]):
                            ids.add(m.group(1))
                j += 1
            i = j
        else:
            i += 1
    return ids


defined = {}
for prefix, doc in OWNERS.items():
    ids = table_ids((DESIGN / doc).read_text())
    defined[prefix] = {x for x in ids if x.startswith(prefix + ".")}

missing = {}
for path in sorted(list(DESIGN.glob("*.md")) + [DESIGN.parent / "architecture.md"]):
    for n, line in enumerate(path.read_text().splitlines(), 1):
        for m in TOKEN.finditer(line):
            tok = m.group(1)
            pre = tok.split(".")[0]
            if pre in OWNERS and tok not in defined[pre]:
                missing.setdefault(tok, []).append(f"{path.name}:{n}")

for prefix in OWNERS:
    print(prefix, "defined:", len(defined[prefix]))
print()
for tok in sorted(missing):
    locs = missing[tok]
    print(tok, len(locs), ", ".join(locs[:4]))
