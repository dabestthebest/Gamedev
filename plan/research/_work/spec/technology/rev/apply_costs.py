# Mechanical cost change: table 3.2 Cost column, ASCII grid header, mermaid subgraph labels in technology.md;
# tech-row descriptions in content-registry.md.
import re, sys
NEW = {"Classical": (75, 90), "Medieval": (180, 190), "Renaissance": (340, 355), "Industrial": (600, 675)}
TECH = "/home/dabest/gamedev/plan/repo/docs/design/technology.md"
REG = "/home/dabest/gamedev/plan/repo/docs/design/content-registry.md"
t = open(TECH).read()
lines = t.split("\n")
n32 = 0
for i, l in enumerate(lines):
    m = re.match(r"^\| `tech\.[a-z_]+` \| [^|]+ \| (Classical|Medieval|Renaissance|Industrial) \| (\d+) \| (\d+) \| ([^|]+) \| (\d+) \| ", l)
    if m:
        era = m.group(1); old, new = NEW[era]
        assert int(m.group(5)) == old, l
        a, b = m.span(5)
        lines[i] = l[:a] + str(new) + l[b:]
        n32 += 1
t = "\n".join(lines)
# ASCII grid header and mermaid labels
for era, (old, new) in NEW.items():
    t, k1 = re.subn(r"(c\d+ %s )%d(\s*\|)" % (era, old), lambda m: m.group(1) + str(new) + m.group(2), t)
    t, k2 = re.subn(r'(\["Column \d+: %s, )%d("\])' % (era, old), lambda m: m.group(1) + str(new) + m.group(2), t)
    print(era, "grid", k1, "mermaid", k2)
open(TECH, "w").write(t)
print("table 3.2 rows changed:", n32)
r = open(REG).read()
nreg = 0
rl = r.split("\n")
for i, l in enumerate(rl):
    m = re.match(r"^\| `tech\.[a-z_]+` \| [^|]+ \| (Classical|Medieval|Renaissance|Industrial) \| .* \| technology\.md \| (\d+) science; column", l)
    if m:
        old, new = NEW[m.group(1)]
        assert int(m.group(2)) == old, l
        a, b = m.span(2)
        rl[i] = l[:a] + str(new) + l[b:]
        nreg += 1
open(REG, "w").write("\n".join(rl))
print("registry rows changed:", nreg)
