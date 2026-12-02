import sys, re, collections
src = open(sys.argv[1], encoding='utf-8').read()
vt = collections.defaultdict(list); vf = collections.defaultdict(list); lake = {}
for m in re.finditer(r'<Row\s+ResourceType="(RESOURCE_[A-Z_]+)"\s+TerrainType="([A-Z_]+)"\s*/>', src): vt[m.group(1)].append(m.group(2).replace('TERRAIN_',''))
for m in re.finditer(r'<Row\s+ResourceType="(RESOURCE_[A-Z_]+)"\s+FeatureType="([A-Z_]+)"\s*/>', src): vf[m.group(1)].append(m.group(2).replace('FEATURE_',''))
for m in re.finditer(r'<Row\s+ResourceType="(RESOURCE_[A-Z_]+)"[^>]*LakeEligible="(\w+)"', src): lake[m.group(1)] = m.group(2)
for r in sorted(set(vt)|set(vf)):
    print(r.replace('RESOURCE_',''), '| T:', ','.join(vt[r]), '| F:', ','.join(vf[r]), '| lake:', lake.get(r,''))
