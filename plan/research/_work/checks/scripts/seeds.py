# Seed robustness: rerun the final parameter set on different tile layouts.
import importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
P = dict(m.PARAMS); P.update(final)
rows = {}
for seed in range(1, 11):
    for prof in ("science", "culture", "balanced", "domination", "weak"):
        civ = m.Civ(prof, P, seed=seed).run()
        v = civ.victory
        rows.setdefault(prof, []).append((v.get("tree"), v.get("science"), v.get("policies20"), v.get("culture"),
                                          v.get("domination"), civ.series[199]["policies"]))
def stat(xs):
    xs = [x for x in xs if x is not None]
    if not xs: return "-"
    return "%d (%d-%d)" % (statistics.median(xs), min(xs), max(xs))
print("| Profile | Tree | Space chain done | 20th policy | Utopia done | 3 capitals | Policies T200 |")
print("|---|---|---|---|---|---|---|")
for prof, rs in rows.items():
    cols = list(zip(*rs))
    print("| %s | %s |" % (m.PROFILES[prof]["label"], " | ".join(stat(c) for c in cols)))
