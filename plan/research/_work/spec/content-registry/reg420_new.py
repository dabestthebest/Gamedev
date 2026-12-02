import re, sys
from pathlib import Path
D = Path(sys.argv[1])
SPAN = re.compile(r"`([^`\n]+)`")
IDRE = re.compile(r"^[a-z]+\.[a-z0-9_]+$")
reg = (D/"content-registry.md").read_text()
# REG-040 prefixes and owners
rows = reg.split("**REG-040**")[1].split("**REG-050**")[0]
prefix_owner = {}
for l in rows.splitlines():
    if l.startswith("| `"):
        c=[x.strip() for x in l.strip().strip("|").split("|")]
        for p in re.findall(r"`([a-z]+)`", c[0]): prefix_owner[p]=c[3]
REG070 = {"pol","person","promo","religion","moment","reward","quest","attitude","promise","casus"}
def id_cols(text, sec3_only=True, extra_headers=()):
    body = re.split(r"^## 3\. .*$", text, flags=re.M)[1]
    body = re.split(r"^## 4\. .*$", body, flags=re.M)[0]
    ids=set(); lines=body.splitlines(); i=0
    while i<len(lines):
        l=lines[i]
        if l.startswith("|") and i+1<len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i+1].strip()):
            hdr=[h.strip() for h in l.strip().strip("|").split("|")]
            cols={0}|{k for k,h in enumerate(hdr) if h=="ID" or h.endswith(" ID")}
            j=i+2
            while j<len(lines) and lines[j].startswith("|"):
                cells=[c.strip() for c in lines[j].strip().strip("|").split("|")]
                for k in cols:
                    if k<len(cells):
                        for m in re.finditer(r"`([a-z]+\.[a-z0-9_]+)`", cells[k]): ids.add(m.group(1))
                j+=1
            i=j
        else: i+=1
    return ids
regids = id_cols(reg)
openers = {x for x in regids if x.startswith("pol.")}
owner_ids = {}
for p in REG070:
    owner_ids[p] = {x for x in id_cols((D/prefix_owner[p]).read_text()) if x.startswith(p+".")}
owner_ids["pol"] |= openers
# negative examples in sections 9 and 10 of the registry
neg = set()
s910 = re.split(r"^## 9\. .*$", reg, flags=re.M)[1].split("## 11.")[0]
fails=[]
for p in sorted(D.glob("*.md")):
    text=p.read_text().splitlines()
    in910=False
    for n,line in enumerate(text,1):
        if p.name=="content-registry.md":
            if re.match(r"^## (9|10)\. ", line): in910=True
            elif re.match(r"^## \d+\. ", line): in910=False
        for m in SPAN.finditer(line):
            t=m.group(1)
            if not IDRE.match(t): continue
            pre,name=t.split(".")
            if pre not in prefix_owner: continue
            if name in ("md","json"): continue
            ok = (t in owner_ids[pre]) if pre in REG070 else (t in regids)
            if not ok:
                if in910: neg.add(t); continue
                fails.append(f"{p.name}:{n}: {t}")
print("prefixes", len(prefix_owner), "registry ids", len(regids))
print("exempt negative examples:", sorted(neg))
print("FAILS:", len(fails)); print("\n".join(fails))
