"""NW placement with distance >= 6 from starts (map.md NW_MIN_DIST_START) on the tightest configs (scratch)."""
import sys, random
import numpy as np
sys.path.insert(0, sys.argv[1])
import layout_check as lc
src = open(lc.__file__).read().replace("dstart[i] >= 5 and dcs[i] >= 3", "dstart[i] >= 6 and dcs[i] >= 3")
ns = {}; exec(compile(src, "lc6", "exec"), ns)
for size, mtype, layout, n in (("Small", "Continents", "3+0", 3), ("Small", "Pangaea", None, 3), ("Medium", "Continents", "4+0", 4), ("Medium", "Pangaea", None, 4), ("Large", "Continents", "4+0", 4)):
    W, H, _ = ns["SIZES"][size]; g = ns["Grid"](W, H)
    rng = ns["_Rng"](np.random.default_rng(21), random.Random(21))
    rs = [ns["place"](g, size, mtype, layout, n, rng, ns["CS_MAX"][size]) for _ in range(10)]
    ok = [r for r in rs if "fail" not in r]
    print(size, mtype, layout or n, "maps", len(ok), "/10 | all NW placed:", sum(r["nw"] == r["nnw"] for r in ok), "| at spacing 8:", sum(r["nw"] == r["nnw"] and r["nw_relax"] == 0 for r in ok))
