import re, sys, os
D = '/home/dabest/gamedev/plan/repo/docs/design'
pref = {'UNIT':'units-combat.md','CITY':'cities.md','TILE':'tiles-improvements.md','DIST':'districts-buildings-wonders.md','MAP':'map.md','TECH':'technology.md','ERA':'eras-ages.md','POL':'culture-policies.md','REL':'religion.md','GP':'great-people.md','LOY':'loyalty.md','TRADE':'trade.md','CS':'city-states.md','DIP':'diplomacy.md','WORLD':'world.md','CIV':'civilizations.md','VIC':'victory-flow.md','AI':'ai.md','UI':'ui-ux.md','ART':'art-audio.md','TEST':'testing-balance.md','REG':'content-registry.md'}
src = open(os.path.join(D,'world.md')).read()
ids = sorted(set(re.findall(r'\b([A-Z]+)-(\d{3})\b', src)))
cache = {}
for p, n in ids:
    if p == 'ARCH':
        f = '/home/dabest/gamedev/plan/repo/docs/architecture.md'
    elif p in pref:
        f = os.path.join(D, pref[p])
    else:
        print('unknown prefix', p, n); continue
    if f not in cache: cache[f] = open(f).read()
    t = cache[f]
    if not re.search(r'\*\*%s-%s\*\*' % (p, n), t):
        print('MISSING definition', p + '-' + n, 'in', os.path.basename(f))
# content ids
reg = open(os.path.join(D,'content-registry.md')).read()
cids = sorted(set(re.findall(r'`([a-z]+\.[a-z0-9_]+)`', src)))
for c in cids:
    if c.split('.')[0] in ('world','rules','combat','meta','setup','state','city','civ','camps','tile','data'):
        continue
    if '`%s`' % c not in reg:
        print('content id not in registry:', c)
