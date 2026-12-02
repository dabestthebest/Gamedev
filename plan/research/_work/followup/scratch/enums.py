import re, os
D='/home/dabest/gamedev/plan/repo/docs/design'
A=open('/home/dabest/gamedev/plan/repo/docs/architecture.md').read()
ev_sec=A[A.index('### 3.10 Event catalogue'):A.index('### 3.11 Round order')]
rows={}
for m in re.finditer(r'^\| `([A-Z][A-Za-z]+)` \| [^|]+ \| (.+)$', ev_sec, re.M):
    rows[m.group(1)]=m.group(2)
def enum_of(ev, field):
    r=rows.get(ev,'')
    m=re.search(field+r":\s*((?:'[a-zA-Z]+'(?:\s*\\?\|\s*)?)+)", r)
    if not m: return None
    return set(re.findall(r"'([a-zA-Z]+)'", m.group(1)))
targets=[('UnitCreated','cause'),('UnitRemoved','cause'),('UnitMoved','cause'),('TileClaimed','cause'),('PopulationChanged','cause'),('EnvoysEarned','source'),('TechResearched','cause'),('EurekaTriggered','cause'),('ResearchGranted','cause'),('GreatPersonRecruited','method'),('CityConverted','cause'),('QuestEnded','cause'),('TradeRouteEnded','cause'),('DealEnded','cause'),('TreatyEnded','cause'),('LevyEnded','cause'),('RoadBuilt','by'),('CombatResolved','kind'),('Pillaged','target'),('VictoryWarning','stage'),('TreatySigned','kind'),('GameEnded','humanResult')]
docs={f:open(os.path.join(D,f)).read() for f in os.listdir(D) if f.endswith('.md') and f!='README.md'}
for ev,field in targets:
    allowed=enum_of(ev,field)
    if allowed is None: print('cannot parse',ev,field); continue
    used={}
    for f,t in docs.items():
        for m in re.finditer(r'`?'+ev+r'`?\s*\{[^}`]*?'+field+r":\s*'([a-zA-Z]+)'", t):
            used.setdefault(m.group(1),set()).add(f)
        for m in re.finditer(ev+r"`?(?: \([^)]{0,30}\))?,? (?:with )?"+field+r" `([a-zA-Z]+)`", t):
            used.setdefault(m.group(1),set()).add(f)
        for m in re.finditer(r"`?"+ev+r"`? \{"+field+r": '([a-zA-Z]+)'", t):
            used.setdefault(m.group(1),set()).add(f)
    bad={k:v for k,v in used.items() if k not in allowed}
    if bad: print(ev,field,'allowed',sorted(allowed),'BAD',{k:sorted(v) for k,v in bad.items()})
