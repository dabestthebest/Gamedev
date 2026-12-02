# 10-seed era lengths for the science profile with given TECH_COST overrides.
import importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
P = dict(m.PARAMS); P.update(final)
for kv in sys.argv[3:]:
    k, v = kv.split("=", 1); P[k] = eval(v)
ends = []
trees = []
sci = []
for seed in range(1, 11):
    civ = m.Civ("science", P, seed=seed).run()
    e = [civ.era_done.get(i, 999) for i in range(6)]
    ends.append(e)
    trees.append(civ.victory.get("tree")); sci.append(civ.victory.get("science"))
med = [statistics.median([e[i] for e in ends]) for i in range(6)]
lens = [med[0]] + [med[i]-med[i-1] for i in range(1,6)]
print("median ends", med)
print("era lengths from medians", lens)
print("seed7 ends", ends[6])
print("tree", statistics.median([t for t in trees if t]), min(t for t in trees if t), "science", statistics.median([s for s in sci if s]))
