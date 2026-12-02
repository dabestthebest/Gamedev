# Print the domination civ's campaign timeline under parameter variants.
import importlib.util, json, sys, ast
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
final = json.load(open(sys.argv[2]))
for extra in sys.argv[3:] or ["{}"]:
    P = dict(m.PARAMS); P.update(final); P.update(ast.literal_eval(extra))
    civ = m.Civ("domination", P, seed=7)
    marks = []
    orig = civ.war_step
    def hook():
        before = civ.war_state
        orig()
        if civ.war_state != before:
            e = civ.era()
            cur = sum(1 for u in civ.army if u >= e - 1)
            marks.append((civ.turn, civ.war_state[0] if civ.war_state else None, "army %d cur %d siege %d gold %.0f era %d" % (len(civ.army), cur, civ.siege, civ.gold, e)))
    civ.war_step = hook
    civ.run()
    caps = {k: v for k, v in civ.first_times.items() if k.startswith("capital")}
    print(extra, "capitals", caps, "victory", civ.victory.get("domination"))
    for mk in marks[:10]:
        print("   ", mk)
    s = civ.series
    for t in (60, 80, 100, 120):
        x = s[t - 1]
        print("    T%d army %d target %s gold %.0f upkeep %.0f era %d" % (t, x["army"], "?", x["gold"], x["upkeep"], x["era"]))
