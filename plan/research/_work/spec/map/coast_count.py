"""Coast, lake and mountain counts for map.md resource formulas (scratch)."""
import sys, random
import numpy as np
sys.path.insert(0, sys.argv[1])
import layout_check as lc

def run(N=8):
    print("| Config | Land | Coast tiles (median) | Small lakes (water bodies <= 9) | Mountains after passes | E = land - mountains |")
    print("|---|---|---|---|---|---|")
    for size, (W, H, civs) in lc.SIZES.items():
        g = lc.Grid(W, H)
        for mtype, layout in (("Continents", {"Small": "3+0", "Medium": "3+0", "Large": "4+0"}[size]), ("Pangaea", None)):
            rng = lc._Rng(np.random.default_rng(77), random.Random(3))
            co, la, mo, ld, ee = [], [], [], [], []
            for _ in range(N):
                r = lc.gen_land(g, mtype, layout, rng)
                if r is None: continue
                land, mountain, lab, comps, att, main = r
                water = ~land
                wl, wc = lc.components(g, water)
                lake = np.zeros(len(land), bool)
                for c in wc:
                    if len(c) <= 9: lake[c] = True
                coast = [i for i in np.nonzero(water & ~lake)[0] if any(land[m] for m in g.nb[i])]
                co.append(len(coast)); la.append(int(sum(1 for c in wc if len(c) <= 9)))
                mo.append(int(mountain.sum())); ld.append(int(land.sum())); ee.append(int(land.sum() - mountain.sum()))
            print(f"| {size} {mtype} {layout or ''} | {np.median(ld):.0f} | {np.median(co):.0f} | {np.median(la):.0f} | {np.median(mo):.0f} | {np.median(ee):.0f} |")
run()
