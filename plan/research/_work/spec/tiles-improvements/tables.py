# Scratch: tile, resource and chop tables for tiles-improvements.md
import math
def round5(x): return int(math.floor(x/5.0+0.5))*5
Y=['F','P','G','S','C','Fa']
def add(*ds):
    out={}
    for d in ds:
        for k,v in d.items(): out[k]=out.get(k,0)+v
    return {k:v for k,v in out.items() if v}
def fmt(d):
    names={'F':'food','P':'production','G':'gold','S':'science','C':'culture','Fa':'faith'}
    return ', '.join(f"{d[k]} {names[k]}" for k in Y if d.get(k)) or '0'
terr={'grassland':{'F':2},'plains':{'F':1,'P':1},'desert':{},'tundra':{'F':1},'snow':{},'coast':{'F':1,'G':1},'ocean':{'F':1},'lake':{'F':1,'G':1}}
hills={'P':1}
feat={'woods':{'P':1},'rainforest':{'F':1},'marsh':{'F':1},'floodplains':{'F':3},'oasis':{'F':3,'G':1},None:{}}
print("== land combos")
combos=[]
for t in ['grassland','plains','desert','tundra','snow']:
    for rel in ['flat','hills']:
        for f in [None,'woods','rainforest','marsh','floodplains','oasis']:
            ok = f is None or (f=='woods' and t in('grassland','plains','tundra')) or (f=='rainforest' and t in('grassland','plains')) or (f in('marsh',) and t=='grassland' and rel=='flat') or (f in('floodplains','oasis') and t=='desert' and rel=='flat')
            if not ok: continue
            d=add(terr[t], hills if rel=='hills' else {}, feat[f])
            mv=1+(1 if rel=='hills' else 0)+(1 if f in('woods','rainforest','marsh') else 0)
            print(f"| {t} | {rel} | {f or 'none'} | {fmt(d)} | {mv} |")
imp={'farm':{'F':1},'mine':{'P':1},'quarry':{'P':1},'pasture':{'P':1},'camp':{'G':2},'plantation':{'G':2},'fishing_boats':{'F':1},'lumber_mill':{'P':2},'oil_well':{'P':2},'offshore_platform':{'P':2}}
res=[
('wheat','bonus',{'F':1},'farm',('plains','flat',None)),
('rice','bonus',{'F':1},'farm',('grassland','flat',None)),
('cattle','bonus',{'F':1},'pasture',('grassland','flat',None)),
('sheep','bonus',{'F':1},'pasture',('grassland','hills',None)),
('deer','bonus',{'P':1},'camp',('tundra','flat','woods')),
('bananas','bonus',{'F':1},'plantation',('grassland','flat','rainforest')),
('stone','bonus',{'P':1},'quarry',('grassland','flat',None)),
('copper','bonus',{'G':2},'mine',('plains','hills',None)),
('fish','bonus',{'F':1},'fishing_boats',('coast',None,None)),
('crabs','bonus',{'G':2},'fishing_boats',('coast',None,None)),
('wine','luxury',{'F':1,'G':1},'plantation',('plains','flat',None)),
('silk','luxury',{'C':1},'plantation',('grassland','flat','woods')),
('spices','luxury',{'F':2},'plantation',('grassland','flat','rainforest')),
('incense','luxury',{'Fa':1},'plantation',('desert','flat',None)),
('cotton','luxury',{'G':3},'plantation',('plains','flat',None)),
('dyes','luxury',{'Fa':1},'plantation',('plains','flat','rainforest')),
('furs','luxury',{'F':1,'G':1},'camp',('tundra','flat',None)),
('ivory','luxury',{'P':1,'G':1},'camp',('plains','flat',None)),
('salt','luxury',{'F':1,'G':1},'mine',('desert','flat',None)),
('silver','luxury',{'G':3},'mine',('desert','hills',None)),
('diamonds','luxury',{'G':3},'mine',('grassland','hills',None)),
('marble','luxury',{'C':1},'quarry',('grassland','flat',None)),
('pearls','luxury',{'Fa':1},'fishing_boats',('coast',None,None)),
('whales','luxury',{'P':1,'G':1},'fishing_boats',('coast',None,None)),
('horses','strategic',{'F':1,'P':1},'pasture',('grassland','flat',None)),
('iron','strategic',{'S':1},'mine',('plains','hills',None)),
('niter','strategic',{'F':1,'P':1},'mine',('plains','flat',None)),
('coal','strategic',{'P':2},'mine',('grassland','hills',None)),
('oil','strategic',{'P':3},'oil_well',('desert','flat',None)),
]
print("== resources")
for n,c,y,i,(t,rel,f) in res:
    imp_total=add(y,imp[i])
    base=add(terr[t], hills if rel=='hills' else {}, feat[f])
    unimp=add(base,y)
    full=add(base,y,imp[i])
    desc=f"{t}{' hills' if rel=='hills' else ''}{(' + '+f) if f else ''}"
    print(f"| `res.{n}` | {fmt(y)} | `imp.{i}` | {fmt(imp_total)} | {desc}: {fmt(unimp)} -> {fmt(full)} |")
print("== chop by era")
for e in range(6):
    dist=60*(10+6*e)/10
    y=round5(0.35*dist)
    print(e, dist, 0.35*dist, y, y/2, 2*y, "loot", 20+10*e)
