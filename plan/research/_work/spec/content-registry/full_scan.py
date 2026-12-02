import re, sys
from pathlib import Path
sys.path.insert(0, '.')
D = Path(sys.argv[1])
TOKEN = re.compile(r"`([a-z]+\.[a-z0-9_]+)`")
PREFIXES = "ter feat res imp unit uclass dist bld won proj tech era ptree pol gp person civ ldr cs nw abl bel ded faction diff mapsize maptype promo religion moment reward quest attitude promise casus".split()
REG070 = {"pol","person","promo","religion","moment","reward","quest","attitude","promise","casus"}
reg = (D/"content-registry.md").read_text()
# registry ids: tokens in first column, Opener ID, Leader ID columns of section 3 tables
sec3 = reg.split("## 3. Data tables")[1].split("## 4. Constants")[0]
ids=set()
lines=sec3.splitlines()
i=0
while i<len(lines):
    l=lines[i]
    if l.startswith("|") and i+1<len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i+1].strip()):
        hdr=[h.strip() for h in l.strip().strip("|").split("|")]
        cols={0}|{k for k,h in enumerate(hdr) if h in ("Opener ID","Leader ID")}
        j=i+2
        while j<len(lines) and lines[j].startswith("|"):
            cells=[c.strip() for c in lines[j].strip().strip("|").split("|")]
            for k in cols:
                for m in TOKEN.finditer(cells[k]): ids.add(m.group(1))
            j+=1
        i=j
    else: i+=1
print("registry ids", len(ids))
miss={}
for p in sorted(list(D.glob("*.md"))+[D.parent/"architecture.md"]):
    for n,line in enumerate(p.read_text().splitlines(),1):
        for m in TOKEN.finditer(line):
            t=m.group(1); pre=t.split(".")[0]
            if pre in PREFIXES and pre not in REG070 and t not in ids:
                miss.setdefault(t,[]).append(f"{p.name}:{n}")
for t in sorted(miss): print(t, len(miss[t]), ", ".join(miss[t][:5]))
