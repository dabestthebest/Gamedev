"""Tables in non-registry documents that enumerate a whole category: which registered IDs do they miss?"""
import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, FILES, tables, base, ids_bt = g['REG'], g['FILES'], g['tables'], g['base'], g['ids_bt']
def cat(p, pred=lambda i: True): return {i for i in REG if i.startswith(p + '.') and pred(i)}
def table_ids(doc, heading_prefix, cols=None):
    s = set()
    for ln, h, hdr, rows in tables(open(f"/home/dabest/gamedev/plan/repo/docs/{doc}").read()):
        if h.startswith(heading_prefix):
            for _, r in rows:
                for ci, c in enumerate(r):
                    if cols is None or ci in cols: s |= set(re.findall(r"`([a-z]+\.[a-z0-9_]+)`", c))
    return s
checks = [
  ("design/ai.md", "3.9 Wonder tiers", cat('won')),
  ("design/ai.md", "3.18 Belief values", cat('bel')),
  ("design/trade.md", "3.3 Destination district", cat('dist', lambda i: i not in ('dist.city_center',))),
  ("design/cities.md", "3.9 Specialist yields", cat('dist')),
  ("design/map.md", "3.7 Resource placement", cat('res')),
  ("design/map.md", "3.9 Natural wonder", cat('nw')),
  ("design/map.md", "3.6 Features", cat('feat')),
  ("design/tiles-improvements.md", "3.4 Resources", cat('res')),
  ("design/tiles-improvements.md", "3.1 Terrains", cat('ter')),
  ("design/tiles-improvements.md", "3.2 Features", cat('feat')),
  ("design/tiles-improvements.md", "3.6 Improvement upgrades", cat('abl', lambda i: 'upgrade' in i)),
  ("design/world.md", "3.3 Natural wonders", cat('nw')),
  ("design/city-states.md", "3.2 Roster", cat('cs')),
  ("design/religion.md", "3.2 Pantheons", cat('bel', lambda i: REG[i]['row'].get('Class') == 'pantheon')),
  ("design/religion.md", "3.3 Religion beliefs", cat('bel', lambda i: REG[i]['row'].get('Class') != 'pantheon')),
  ("design/units-combat.md", "3.1 Military unit roster", cat('unit', lambda i: 'uclass.civilian' not in REG[i]['row']['Class'] and 'religious' not in REG[i]['row']['Class'] and 'great_person' not in REG[i]['row']['Class'] and not REG[i]['row']['Replaces'])),
  ("design/units-combat.md", "3.3 Unit classes", cat('uclass')),
  ("design/districts-buildings-wonders.md", "3.1 Districts", cat('dist')),
  ("design/districts-buildings-wonders.md", "3.4 Buildings", cat('bld', lambda i: REG[i]['row']['Owner'] == 'districts-buildings-wonders.md')),
  ("design/districts-buildings-wonders.md", "3.5 World wonders", cat('won')),
  ("design/districts-buildings-wonders.md", "3.6 District projects", cat('proj', lambda i: REG[i]['row']['Owner'] == 'districts-buildings-wonders.md')),
  ("design/eras-ages.md", "3.1 Eras", cat('era')),
  ("design/eras-ages.md", "3.3 Dedications", cat('ded')),
  ("design/great-people.md", "3.1 Classes", cat('gp')),
  ("design/civilizations.md", "3.1 Civilizations", cat('civ')),
  ("design/civilizations.md", "3.2 Leaders", cat('ldr')),
  ("design/culture-policies.md", "3.2 Policy trees", cat('ptree')),
  ("design/culture-policies.md", "3.3 Policies", cat('pol')),
  ("design/map.md", "3.1 Map sizes", cat('mapsize')),
  ("design/map.md", "3.2 Map types", cat('maptype')),
  ("design/victory-flow.md", "3.7 Victory projects", cat('proj', lambda i: REG[i]['row']['Owner'] == 'victory-flow.md')),
  ("design/art-audio.md", "3.6 Glyphs", {i for i in REG if i.split('.')[0] in ('unit','gp','dist','bld','won','res','imp','proj','abl','ded','tech','ptree','pol','bel','civ','faction','ldr','nw','era')}),
]
for doc, h, want in checks:
    got = table_ids(doc, h)
    miss = sorted(want - got)
    extra = sorted(x for x in got - want if x.split('.')[0] == next(iter(want)).split('.')[0]) if want else []
    print(f"{doc} [{h}]: want {len(want)}, have {len(got & want)}; missing {miss if len(miss) < 40 else str(len(miss)) + ' ids'}")
