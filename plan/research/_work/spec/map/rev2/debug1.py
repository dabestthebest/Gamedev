import sys, time
sys.path.insert(0, "/home/dabest/gamedev/plan/research/_work/spec/map/rev2")
import numpy as np
import layout_check2 as lc
for size, mtype, layout in (("Small", "Continents", "3+0"), ("Medium", "Pangaea", None), ("Large", "Pangaea", None)):
    g = lc.Grid(*lc.SIZES[size]); lc.GRIDS[size] = g
    for seed in range(3):
        rng = np.random.default_rng(seed)
        t0 = time.time(); a = 0
        while True:
            LA = lc.land_attempt(g, mtype, layout, rng); a += 1
            if LA and LA["ok"]: break
        t1 = time.time()
        w = lc.build_world(g, mtype, layout, rng, LA); t2 = time.time()
        land = w["land"]; L = land.sum()
        terr = w["terr"]; rel = w["relief"]; feat = w["feat"]
        sh = {nm: round(1000 * ((terr == k) & land).sum() / L) for k, nm in enumerate(["grass", "plains", "desert", "tundra", "snow"])}
        sh["hills"] = round(1000 * ((rel == 1) & land).sum() / L); sh["mount"] = round(1000 * ((rel == 2) & land).sum() / L)
        fs = {nm: int((feat == k).sum()) for k, nm in ((1, "woods"), (2, "rain"), (3, "marsh"), (4, "flood"), (5, "oasis"), (6, "ice"))}
        print(size, mtype, seed, "landatt", a, "L", w["L"], "now", int(L), "rivers", w["river_tiles"], "/", w["river_target"], sh, fs,
              f"land {t1-t0:.2f}s world {t2-t1:.2f}s", "lakes", int(w["lake"].sum()), "coast", int((terr == 10).sum()))
