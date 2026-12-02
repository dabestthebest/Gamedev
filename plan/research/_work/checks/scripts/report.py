# Markdown tables from a pacesim JSON result (per-era results for the check report).
import json, sys
d = json.load(open(sys.argv[1]))
R = d["results"]; P = d["params"]
ERA = ["Ancient", "Classical", "Medieval", "Renaissance", "Industrial", "Modern"]
print("### Era completion turn (last tech of the era) and era length")
print("| Profile | " + " | ".join(ERA) + " | Tree done | Turns per tech |")
print("|---|" + "---|" * 8)
for p, r in R.items():
    ed = r["era_done"]; prev = 0; cells = []
    for e in ERA:
        t = ed.get(e)
        cells.append("%s (%s)" % (t, t - prev) if t else "-")
        prev = t or prev
    tree = r["victory"].get("tree")
    print("| %s | %s | %s | %s |" % (r["label"], " | ".join(cells), tree, round(tree / 40, 1) if tree else "-"))
print()
print("### Victory timing")
print("| Profile | Tree | Space chain done | 20th policy | Utopia done | 3 capitals | Policies at T150 / T165 / T200 |")
print("|---|---|---|---|---|---|---|")
for p, r in R.items():
    v = r["victory"]; pa = r["policies_at"]
    print("| %s | %s | %s | %s | %s | %s | %s / %s / %s |" % (r["label"], v.get("tree", "-"), v.get("science", "-"), v.get("policies20", "-"), v.get("culture", "-"), v.get("domination", "-"), pa["150"], pa["165"], pa["200"]))
print()
for p in sys.argv[2].split(","):
    r = R[p]
    print("### %s: empire per turn at selected turns" % r["label"])
    print("| Turn | Cities | Pop (capital) | Food | Prod (best city) | Gold (upkeep) | Science | Culture | Faith | Districts | Buildings | Wonders | GP | Policies | Techs |")
    print("|---|" + "---|" * 15)
    for t in ("25", "50", "75", "100", "125", "150", "175", "200"):
        x = r["snap"].get(t)
        if not x: continue
        print("| %s | %d | %d (%d) | %.0f | %.0f (%.0f) | %.0f (%.0f) | %.0f | %.0f | %.0f | %d | %d | %d | %d | %d | %d |" % (
            t, x["cities"], x["pop"], x["capital_pop"], x["F"], x["P"], x["best_prod"], x["G"], x["upkeep"], x["S"], x["C"], x["Fa"],
            x["districts"], x["buildings"], x["wonders"], x["gp"], x["policies"], x["techs"]))
    print()
    print("Science and culture by source:")
    print("| Turn | Science sources | Culture sources |")
    print("|---|---|---|")
    for t in ("50", "100", "150", "200"):
        x = r["snap"][t]["by_src"]
        fmt = lambda dd: ", ".join("%s %.0f" % (k, v) for k, v in sorted(dd.items(), key=lambda kv: -kv[1]) if v >= 0.5)
        print("| %s | %s | %s |" % (t, fmt(x.get("S", {})), fmt(x.get("C", {}))))
    print()
