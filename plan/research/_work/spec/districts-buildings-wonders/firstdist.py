# Scratch: first-district turns at DISTRICT_BASE 60 vs 75 over seeds 1..10 (pacesim, final params).
import importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
for base in (60, 75):
    P = dict(m.PARAMS); P.update(final); P["DISTRICT_BASE"] = base
    for prof in ("science", "culture", "balanced"):
        cap, medT50, med = [], [], []
        for seed in range(1, 11):
            res = m.run_all(P, [prof], seed=seed)
            r = res[prof] if isinstance(res, dict) else res[0]
            d = r["metrics"].get("district:first")
            if d:
                cap.append(d["turns_capital"]); medT50.append(d["turns_median_T50"]); med.append(d["turns_median"])
        print(base, prof, "cap med %.1f" % statistics.median(cap), "T50 med %.1f (%.1f-%.1f)" % (statistics.median(medT50), min(medT50), max(medT50)), "seed7?", )
