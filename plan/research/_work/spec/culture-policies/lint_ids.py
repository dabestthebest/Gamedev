import re, sys
reg = open(sys.argv[1]).read()
doc = open(sys.argv[2]).read()
prefixes = "ter feat res imp unit uclass dist bld won proj tech era ptree pol gp person civ ldr cs nw abl bel ded faction diff mapsize maptype promo religion moment reward quest attitude promise casus".split()
reg070 = {"pol","person","promo","religion","moment","reward","quest","attitude","promise","casus"}
# ID columns: first column of every table row in section 3, plus Opener ID col of 3.13 and Leader ID col of 3.15
ids=set()
for line in reg.splitlines():
    if line.startswith('|'):
        cells=[c.strip() for c in line.strip('|').split('|')]
        for c in cells[:3]:
            for m in re.findall(r'`([a-z]+\.[a-z0-9_]+)`', c):
                ids.add(m)
toks = re.findall(r'`([^`\s]+)`', doc)
bad=set()
for t in toks:
    for part in re.findall(r'\b([a-z]+\.[a-z0-9_]+)\b', t) if not re.fullmatch(r'[a-z]+\.[a-z0-9_]+', t) else [t]:
        pre=part.split('.')[0]
        if pre in prefixes and pre not in reg070 and part not in ids:
            bad.add(part)
print(sorted(bad))
