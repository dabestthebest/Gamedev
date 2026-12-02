# Scratch: district counts and established-city district turns per era, base 60 vs 75, seeds 1..10 (pacesim final params).
import importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
for base in (60, 75):
    P = dict(m.PARAMS); P.update(final); P["DISTRICT_BASE"] = base
    for prof in ("balanced", "science"):
        cnt = {100: [], 150: [], 200: []}; cities = {100: [], 150: [], 200: []}
        est = {e: [] for e in range(1, 6)}
        vic = []
        for seed in range(1, 11):
            r = m.run_all(P, [prof], seed=seed)[prof]
            for t in cnt:
                sn = r["snap"].get(t)
                if sn:
                    cnt[t].append(sn["districts"]); cities[t].append(sn.get("cities"))
            for e in est:
                x = r["metrics"].get("era%d" % e)
                if x and "district_turns_established" in x:
                    est[e].append(x["district_turns_established"])
            vic.append((r["victory"].get("tree"), r["victory"].get("science")))
        md = lambda xs: statistics.median([x for x in xs if x is not None]) if any(x is not None for x in xs) else None
        print(base, prof, "districts", {t: md(v) for t, v in cnt.items()}, "cities", {t: md(v) for t, v in cities.items()})
        print("   est turns", {e: (md(v), min(v) if v else None, max(v) if v else None) for e, v in est.items()})
        print("   tree/sci", md([a for a, b in vic]), md([b for a, b in vic]))
