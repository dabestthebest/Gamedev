import re, sys, os
d = sys.argv[1]
pref = {'REG':'content-registry.md','TECH':'technology.md','MAP':'map.md','TILE':'tiles-improvements.md','CITY':'cities.md','DIST':'districts-buildings-wonders.md','UNIT':'units-combat.md','ERA':'eras-ages.md','POL':'culture-policies.md','REL':'religion.md','GP':'great-people.md','LOY':'loyalty.md','TRADE':'trade.md','CS':'city-states.md','DIP':'diplomacy.md','WORLD':'world.md','CIV':'civilizations.md','VIC':'victory-flow.md','AI':'ai.md','UI':'ui-ux.md','ART':'art-audio.md','TEST':'testing-balance.md','ARCH':'../architecture.md'}
src = open(os.path.join(d,'civilizations.md')).read()
ids = sorted(set(re.findall(r'\b([A-Z]+)-(\d{3})\b', src)))
for p,n in ids:
    if p not in pref: continue
    t = open(os.path.join(d,pref[p])).read()
    rid = f'{p}-{n}'
    m = re.search(r'\*\*'+rid+r'\*\*(.{0,80})', t)
    if not m:
        print('MISSING', rid)
    elif 'withdrawn' in m.group(1):
        print('WITHDRAWN', rid, m.group(1)[:80])
