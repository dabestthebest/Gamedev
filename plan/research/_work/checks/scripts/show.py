# Print detail from a pacesim JSON result: first build times, wonder times, yields by source.
import json, sys
d = json.load(open(sys.argv[1]))
profs = sys.argv[2].split(",") if len(sys.argv) > 2 else list(d["results"])
for p in profs:
    r = d["results"][p]
    print("==", r["label"])
    ft = r["first_times"]
    keys = sorted(ft, key=lambda k: ft[k][0] if isinstance(ft[k], list) else ft[k])
    print("  first:", ", ".join("%s T%s%s" % (k, (v[0] if isinstance(v, list) else v), (" c%d %dt" % (v[1], v[2]) if isinstance(v, list) else "")) for k, v in ((k, ft[k]) for k in keys)))
    print("  wonders (turn, turns, cost):", r["wonders"])
    print("  pantheon", r["pantheon"], "religion", r["religion"], "gp", {k: len(v) for k, v in r["gp"].items()})
    for t in ("50", "100", "150", "200"):
        x = r["snap"].get(t)
        if x:
            print("  T%s src:" % t, {k: v for k, v in x["by_src"].items()})
