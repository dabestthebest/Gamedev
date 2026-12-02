import json, itertools, subprocess, sys
from beam import run
base={t:[t,c,ps] for t,c,ps in json.load(open("treeC.json"))}
fixed={k:tuple(v) for k,v in json.load(open("fixed14.json")).items()}
opts={
 "steel":[["steam_power","ballistics"],["industrialization","ballistics"],["steam_power","military_science"]],
 "electricity":[["steam_power","scientific_theory"],["scientific_theory"],["steam_power"]],
 "replaceable_parts":[["rifling","military_science"],["rifling","ballistics"],["rifling"]],
 "combustion":[["steel","replaceable_parts"],["steel","electricity"],["steel"]],
 "chemistry":[["electricity"],["electricity","steel"],["electricity","replaceable_parts"]],
}
keys=list(opts)
for combo in itertools.product(*[range(len(opts[k])) for k in keys]):
    tree=dict(base)
    for k,i in zip(keys,combo): tree[k]=[k,tree[k][1],opts[k][i]]
    T=list(tree.values())
    import io,contextlib
    f=io.StringIO()
    with contextlib.redirect_stdout(f): res=run(T,7,150,fixed)
    if res:
        print("OK",{k:opts[k][i] for k,i in zip(keys,combo)},res[1],flush=True)
