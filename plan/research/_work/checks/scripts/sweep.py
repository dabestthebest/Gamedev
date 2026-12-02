#!/usr/bin/env python3
"""Sensitivity sweeps around the final parameter set. Prints one row per variant."""
import ast, importlib.util, json, statistics, sys
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
variants = [
    ("final", {}),
    ("reports as written: tech-pacing x1.2, policy A=6, wonders x0.5, district 35, Civ V tiles, stages 1.0/1.2/1.5x", dict(
        TECH_COST=[22, 42, 78, 132, 204, 300, 420], POLICY_A=6.0, WONDER_SCALE=0.5, WONDER_ADD=0,
        DISTRICT_BASE=35, TILES="civ5", SPACE_STAGES=[810, 970, 1215], UTOPIA=800)),
    ("Civ V tiles (economy.md 3.2)", dict(TILES="civ5")),
    ("COST_SCALE 0.67 (districts.md 2/3)", dict(COST_SCALE=0.67)),
    ("DISTRICT_BASE 35 (districts.md)", dict(DISTRICT_BASE=35)),
    ("wonders x0.5 (districts.md)", dict(WONDER_SCALE=0.5, WONDER_ADD=0)),
    ("wonders x0.8, no add", dict(WONDER_SCALE=0.8, WONDER_ADD=0)),
    ("FOOD_SCALE 0.67", dict(FOOD_SCALE=0.67)),
    ("FOOD_SCALE 1.0", dict(FOOD_SCALE=1.0)),
    ("city upkeep N(N-1)/4", dict(CITY_UPKEEP_DIV=4.0)),
    ("no city upkeep", dict(CITY_UPKEEP_DIV=0)),
    ("eurekas fire 40%", dict(EUREKA_FRACTION=0.4)),
    ("eurekas fire 80%", dict(EUREKA_FRACTION=0.8)),
    ("science x0.85", dict(SCI_MULT=0.85)),
    ("science x1.15", dict(SCI_MULT=1.15)),
    ("culture x0.85", dict(CUL_MULT=0.85)),
    ("culture x1.15", dict(CUL_MULT=1.15)),
    ("policy per-city 0.10 (BNW)", dict(POLICY_CITY=0.10)),
    ("no claim-on-growth (culture-only borders)", dict(CLAIM_ON_GROWTH=0)),
    ("settler 60+20 (economy/late-units)", dict(SETTLER_BASE=60, SETTLER_STEP=20)),
    ("domination: campaign 16 turns, regroup 8", dict(CAMPAIGN_TURNS=16, REGROUP_TURNS=8)),
    ("domination: campaign 20 turns, regroup 10", dict(CAMPAIGN_TURNS=20, REGROUP_TURNS=10)),
    ("domination: 2 rivals", dict(RIVALS=2)),
    ("domination: 1 rival", dict(RIVALS=1)),
]
only = sys.argv[3].split("|") if len(sys.argv) > 3 else None
print("| Variant | Sci tree / win | Bal tree / win | Cul tree | Weak tree | Cul 20th pol / win | Bal pols T200 | Sci pols T200 | Dom win | 1st district turns cap / city@T50 | Wonder turns at unlock (median, range) | Bal era ends |")
print("|---|---|---|---|---|---|---|---|---|---|---|---|")
for name, ch in variants:
    if only and not any(o in name for o in only):
        continue
    P = dict(m.PARAMS); P.update(final); P.update(ch)
    res = {}
    for prof in ("science", "balanced", "culture", "weak", "domination"):
        civ = m.Civ(prof, P, seed=7).run()
        res[prof] = m.summarize(civ)
    sci, bal, cul, wk, dom = (res[k] for k in ("science", "balanced", "culture", "weak", "domination"))
    met = bal["metrics"]
    wt = [v["turns_capital"] for k, v in met.items() if k.startswith("wonder:")]
    fd = met.get("district:first", {})
    row = [name,
           "%s / %s" % (sci["victory"].get("tree", "-"), sci["victory"].get("science", "-")),
           "%s / %s" % (bal["victory"].get("tree", "-"), bal["victory"].get("science", "-")),
           str(cul["victory"].get("tree", "-")), str(wk["victory"].get("tree", "-")),
           "%s / %s" % (cul["victory"].get("policies20", "-"), cul["victory"].get("culture", "-")),
           str(bal["policies_at"][200]), str(sci["policies_at"][200]),
           str(dom["victory"].get("domination", "-")),
           "%s / %s" % (fd.get("turns_capital", "-"), fd.get("turns_median_T50", "-")),
           "%.0f (%.0f-%.0f)" % (statistics.median(wt), min(wt), max(wt)),
           ",".join(str(v) for v in bal["era_done"].values())]
    print("| " + " | ".join(row) + " |")
    sys.stdout.flush()
