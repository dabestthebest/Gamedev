import re, sys
from pathlib import Path
D = Path(sys.argv[1])
TOKEN = re.compile(r"`([a-z]+\.[a-z0-9_]+)`")
OWN = {"pol":"culture-policies.md","person":"great-people.md","promo":"units-combat.md","religion":"religion.md","moment":"eras-ages.md","reward":"world.md","quest":"city-states.md","attitude":"diplomacy.md","promise":"diplomacy.md","casus":"diplomacy.md"}
def sec3_first_col(text):
    s = re.split(r"^## 3\. .*$", text, flags=re.M)
    body = s[1] if len(s)>1 else ""
    body = re.split(r"^## 4\. .*$", body, flags=re.M)[0]
    ids=set(); lines=body.splitlines(); i=0
    while i<len(lines):
        l=lines[i]
        if l.startswith("|") and i+1<len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i+1].strip()):
            j=i+2
            while j<len(lines) and lines[j].startswith("|"):
                c=lines[j].strip().strip("|").split("|")[0]
                m=re.fullmatch(r"\s*`([a-z]+\.[a-z0-9_]+)`\s*", c)
                if m: ids.add(m.group(1))
                j+=1
            i=j
        else: i+=1
    return ids
defined={p:{x for x in sec3_first_col((D/doc).read_text()) if x.startswith(p+".")} for p,doc in OWN.items()}
for p in OWN: print(p, len(defined[p]))
miss={}
for p in sorted(list(D.glob("*.md"))+[D.parent/"architecture.md"]):
    for n,line in enumerate(p.read_text().splitlines(),1):
        for m in TOKEN.finditer(line):
            t=m.group(1); pre=t.split(".")[0]
            if pre in OWN and t not in defined[pre]:
                miss.setdefault(t,[]).append(f"{p.name}:{n}")
for t in sorted(miss): print(t, len(miss[t]), ", ".join(miss[t][:4]))
