# Religion-first timing and POLICY_A rounding check.
import importlib.util, json, sys, copy
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
P = dict(m.PARAMS); P.update(final); P["POLICY_A"] = 10.0
for prof in ("culture", "balanced", "science"):
    civ = m.Civ(prof, P, seed=7).run()
    print("A=10", prof, "20th policy", civ.victory.get("policies20"), "culture win", civ.victory.get("culture"),
          "policies T165/T200", civ.series[164]["policies"], civ.series[199]["policies"])
rel = copy.deepcopy(m.PROFILES["culture"])
rel["districts"] = ["holy", "theater", "campus", "ch", "harbor", "ent", "iz", "encamp"]
rel["label"] = "Religion-first"
m.PROFILES["religion"] = rel
for pg in (30, 20):
    civ = m.Civ("religion", P, seed=7)
    orig = civ.gp_step
    def hook():
        orig()
        if civ.religion_turn is None and civ.prophet_gpp >= pg:
            civ.religion_turn = civ.turn
    civ.gp_step = hook
    civ.run()
    hs = civ.first_times.get("district:holy"); sh = civ.first_times.get("building:Shrine")
    print("religion-first: first prophet %d GPP -> founded T%s (Holy Site %s, Shrine %s, pantheon T%s); faith T50/T100: %.0f/%.0f" % (
        pg, civ.religion_turn, hs, sh, civ.pantheon_turn, civ.series[49]["Fa"], civ.series[99]["Fa"]))
k = [0, 1, 2, 4, 9, 14, 19, 24, 29]
for n in (1, 6, 12):
    print("policy cost n=%d:" % n, [m.r5((20 + 10 * x ** 1.5) * (1 + 0.05 * (n - 1))) for x in k],
          "total for 20:", sum(m.r5((20 + 10 * x ** 1.5) * (1 + 0.05 * (n - 1))) for x in range(20)))
