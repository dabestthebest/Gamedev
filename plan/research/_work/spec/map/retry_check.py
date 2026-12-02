"""Does retrying start placement (new score jitter) at full D before relaxing keep D on 4-civ Pangaea? (scratch)"""
import sys, random, itertools
import numpy as np
sys.path.insert(0, sys.argv[1])
import layout_check as lc
orig_place = lc.place
def place_retry(g, size, mtype, layout, n, rng, ncs, tries=5):
    D0 = lc.D_BY_SIZE[size]
    # monkeypatch: only allow full D in the first tries-1 attempts by temporarily overriding range via D_BY_SIZE floor trick
    for t in range(tries):
        st = rng.p.getstate(); nst = rng.n.bit_generator.state
        r = orig_place(g, size, mtype, layout, n, rng, ncs)
        if "fail" not in r and not r["relaxed"]: return r, t + 1
    return r, tries
for size in ("Medium", "Large"):
    W, H, _ = lc.SIZES[size]; g = lc.Grid(W, H)
    rng = lc._Rng(np.random.default_rng(9), random.Random(9))
    res = [place_retry(g, size, "Pangaea", None, 4, rng, 6) for _ in range(20)]
    full = sum(1 for r, t in res if "fail" not in r and not r["relaxed"])
    print(size, "Pangaea 4: full D after <=5 attempts:", full, "/ 20; attempts used:", [t for _, t in res])
