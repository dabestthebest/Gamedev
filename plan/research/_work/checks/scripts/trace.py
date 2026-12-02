# Trace a single profile's capital and empire for the first N turns (debug aid).
import sys, importlib.util, ast
spec = importlib.util.spec_from_file_location("pacesim", sys.argv[1])
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
prof = sys.argv[2]; N = int(sys.argv[3])
params = dict(m.PARAMS)
for kv in sys.argv[4:]:
    k, v = kv.split("=", 1); params[k] = ast.literal_eval(v)
params["TURNS"] = N
civ = m.Civ(prof, params, seed=7)
orig = civ.gp_step
def hook():
    orig()
    c = civ.cities[0]
    if civ.turn % 2 == 0 or civ.turn < 12:
        others = " | ".join("c%d p%d P%.0f F%.0f %s" % (x.idx, x.pop, x.last.get("P", 0), x.last.get("F", 0) - 2 * x.pop, x.item[1] if x.item and x.item[0] in ("building", "district", "wonder") else (x.item[0] if x.item else "-")) for x in civ.cities[1:4])
        print("T%3d cap pop %d food %.0f/%d F%+.0f P%.1f H%d item %s store %.0f | techs %d S%.1f gold %.0f | %s" % (
            civ.turn, c.pop, c.food, round(params["FOOD_SCALE"] * (15 + 8 * (c.pop - 1) + (c.pop - 1) ** 1.5)),
            c.last["F"] - 2 * c.pop, c.last["P"], c.last["housing"], c.item, c.prod_store, civ.techs,
            sum(x.last.get("S", 0) for x in civ.cities), civ.gold, others))
civ.gp_step = hook
civ.run()
c = civ.cities[0]
print([(t.kind, t.ring, t.improved, t.owned, t.district) for t in c.tiles if t.owned])
