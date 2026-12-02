import re, sys
from pathlib import Path
D = Path(sys.argv[1])
reg = (D/"content-registry.md").read_text()
sec3 = re.split(r"^## 3\. .*$", reg, flags=re.M)[1]
sec3 = re.split(r"^## 4\. .*$", sec3, flags=re.M)[0]
lines = sec3.splitlines(); i=0; n=0; ids=[]
while i < len(lines):
    l = lines[i]
    if l.startswith("|") and i+1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i+1].strip()):
        hdr = [h.strip() for h in l.strip().strip("|").split("|")]
        uc = [k for k,h in enumerate(hdr) if h.startswith("Unlocked by")]
        j = i+2
        while j < len(lines) and lines[j].startswith("|"):
            c = [x.strip() for x in lines[j].strip().strip("|").split("|")]
            rid = re.search(r"`([^`]+)`", c[0]).group(1)
            if uc and not rid.startswith("tech.") and re.match(r"^`tech\.", c[uc[0]]):
                ids.append((rid, c[uc[0]]))
            j += 1
        i = j
    else:
        i += 1
print(len(ids))
for p in ["res."]:
    print([x for x in ids if x[0].startswith(p)])
# era check for worship buildings
for l in reg.splitlines():
    if any(f"`bld.{b}`" in l.split("|")[1] for b in ["meeting_house","wat","dar_e_mehr","stupa","temple","shrine"]) if l.startswith("| `bld.") else False:
        print(l[:120])
