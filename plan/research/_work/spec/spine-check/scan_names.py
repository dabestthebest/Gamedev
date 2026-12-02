"""Scratch: list capitalised phrases in research Recommendations sections and canonical-rulings
that do not match a registry display name. Output is for manual triage."""
import re, sys, os, collections
PLAN = "/home/dabest/gamedev/plan"
reg = open(f"{PLAN}/repo/docs/design/content-registry.md").read()
names = set()
for line in reg.splitlines():
    if line.startswith("| `"):
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) > 1:
            names.add(cells[1].lower())
            if cells[0].startswith("`civ."):
                names.add(cells[3].lower())
def rec_section(text):
    lines = text.splitlines()
    out, on = [], False
    for l in lines:
        if l.startswith("## "):
            on = "ecommend" in l
        if on: out.append(l)
    return "\n".join(out)
srcs = {}
R = f"{PLAN}/research"
for f in sorted(os.listdir(R)):
    if f.endswith(".md"):
        t = open(os.path.join(R, f)).read()
        srcs[f] = t if f.startswith("_check") else rec_section(t)
srcs["canonical-rulings.md"] = open(f"{PLAN}/canonical-rulings.md").read()
pat = re.compile(r"\b([A-Z][a-z]+(?:[ -](?:of|the|and|de|do|del|[A-Z][a-z]+|at|e))*(?:[ -][A-Z][a-z]+)?)")
cnt = collections.Counter(); where = collections.defaultdict(set)
for f, t in srcs.items():
    for m in pat.finditer(t):
        p = m.group(1).strip()
        if p.lower() in names: continue
        cnt[p] += 1; where[p].add(f.replace(".md", ""))
for p, n in sorted(cnt.items()):
    print(f"{p} | {n} | {','.join(sorted(where[p]))[:80]}")
