"""Feasibility check for map.md layouts (scratch; not part of the repo).
Extends research/_work/checks/map_check.py with the canonical B8 layouts: Continents 2+0, 3+0, 4+0 (default
for 4 civs until the landing test passes) and 2+2, using a per-side land cut, an asymmetric split column,
the start rules of map.md (D = 12 Small, 11 Medium/Large; relax to 9), land share, expansion sites,
city-state counts (default and maximum) and natural wonders.
Run: python3 -I layout_check.py [maps_per_config]
"""
import math, random, sys, itertools
from collections import deque
import numpy as np

SQ3 = math.sqrt(3)
SIZES = {"Small": (44, 26, (2, 3)), "Medium": (54, 32, (2, 3, 4)), "Large": (60, 38, (3, 4))}
CS_DEFAULT = {2: 3, 3: 5, 4: 6}
CS_MAX = {"Small": 5, "Medium": 7, "Large": 8}
D_BY_SIZE = {"Small": 12, "Medium": 11, "Large": 11}
# layout: (civs on A, civs on B, split fraction, land share of side A)
LAYOUTS = {"2+0": (2, 0, 0.58, 0.62), "3+0": (3, 0, 0.62, 0.66), "4+0": (4, 0, 0.66, 0.72), "2+2": (2, 2, 0.50, 0.50)}


class Grid:
    def __init__(s, W, H):
        s.W, s.H = W, H; n = W * H
        rows = np.repeat(np.arange(H), W); cols = np.tile(np.arange(W), H)
        s.row, s.col = rows, cols
        s.q = cols - (rows - (rows & 1)) // 2; s.r = rows
        s.x = SQ3 * (s.q + s.r / 2); s.y = 1.5 * s.r
        s.fx = (2 * cols + (rows & 1) + 1) / (2 * W); s.fy = (rows + 0.5) / H
        s.nb = []
        for i in range(n):
            q, r = s.q[i], s.r[i]; lst = []
            for dq, dr in ((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)):
                rr = r + dr
                if 0 <= rr < H:
                    cc = (q + dq) + (rr - (rr & 1)) // 2
                    if 0 <= cc < W: lst.append(rr * W + cc)
            s.nb.append(lst)
    def dist(s, i):
        dq = s.q - s.q[i]; dr = s.r - s.r[i]
        return (np.abs(dq) + np.abs(dq + dr) + np.abs(dr)) // 2
    def d(s, i, j):
        dq = s.q[j] - s.q[i]; dr = s.r[j] - s.r[i]
        return (abs(dq) + abs(dq + dr) + abs(dr)) // 2


def value_noise(g, rng, wavelength, octaves=6, pers=0.5, lac=2.0):
    tot = np.zeros(len(g.x)); amp = 1.0; norm = 0.0; wl = wavelength
    for _ in range(octaves):
        gx, gy = g.x / wl, g.y / wl
        nx, ny = int(gx.max()) + 3, int(gy.max()) + 3
        lat = rng.random((ny, nx))
        x0 = np.floor(gx).astype(int); y0 = np.floor(gy).astype(int)
        fx = gx - x0; fy = gy - y0
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
        v = (lat[y0, x0] * (1 - fx) * (1 - fy) + lat[y0, x0 + 1] * fx * (1 - fy) +
             lat[y0 + 1, x0] * (1 - fx) * fy + lat[y0 + 1, x0 + 1] * fx * fy)
        tot += amp * v; norm += amp; amp *= pers; wl /= lac
    t = tot / norm
    return (t - t.min()) / (t.max() - t.min() + 1e-9)


def components(g, mask):
    lab = -np.ones(len(mask), int); comps = []
    for i in np.nonzero(mask)[0]:
        if lab[i] >= 0: continue
        cid = len(comps); q = [i]; lab[i] = cid; members = []
        while q:
            k = q.pop(); members.append(k)
            for m in g.nb[k]:
                if mask[m] and lab[m] < 0: lab[m] = cid; q.append(m)
        comps.append(members)
    return lab, comps


def bfs(g, sources, passable, maxd=99):
    dist = np.full(len(passable), 10**6); dq = deque()
    for s_ in sources: dist[s_] = 0; dq.append(s_)
    while dq:
        k = dq.popleft()
        if dist[k] >= maxd: continue
        for m in g.nb[k]:
            if passable[m] and dist[m] > dist[k] + 1:
                dist[m] = dist[k] + 1; dq.append(m)
    return dist


def gen_land(g, mtype, layout, rng):
    W, H = g.W, g.H
    share = 0.42 if mtype == "Pangaea" else 0.40
    L = round(share * W * H)
    polar = H // 13
    for attempt in range(30):
        f = value_noise(g, rng, 0.45 * SQ3 * W)
        forced = (g.col < 2) | (g.col >= W - 2) | (g.row < polar) | (g.row >= H - polar)
        land = np.zeros(len(f), bool)
        if mtype == "Pangaea":
            d = np.sqrt(((g.fx - 0.5) / 0.42) ** 2 + ((g.fy - 0.5) / 0.40) ** 2)
            e = 0.75 * f + 0.25 * np.clip(1 - d, 0, 1)
            e[forced] = -1
            idx = np.argsort(-e, kind="stable")[:L]
            land[idx] = True
        else:
            na, nb_, split, shareA = LAYOUTS[layout]
            sc = round(split * W)
            band = np.abs(g.col - sc) <= 2
            forced = forced | band
            sideA = g.col < sc
            # side A spans cols 2..sc-3, side B spans sc+3..W-3
            aL, aR = 2 / W, (sc - 2) / W
            bL, bR = (sc + 3) / W, (W - 2) / W
            dA = np.sqrt(((g.fx - (aL + aR) / 2) / (0.5 * (aR - aL))) ** 2 + ((g.fy - 0.5) / 0.40) ** 2)
            dB = np.sqrt(((g.fx - (bL + bR) / 2) / (0.5 * (bR - bL))) ** 2 + ((g.fy - 0.5) / 0.40) ** 2)
            e = 0.5 * f + 0.5 * np.clip(1 - np.where(sideA, dA, dB), 0, 1)
            e[forced] = -1
            LA = round(L * shareA); LB = L - LA
            for side, cnt in ((sideA, LA), (~sideA, LB)):
                ids = np.nonzero(side & ~forced)[0]
                order = ids[np.argsort(-e[ids], kind="stable")][:cnt]
                land[order] = True
        lab, comps = components(g, land)
        for c in comps:
            if len(c) <= 2: land[c] = False
        lab, comps = components(g, land)
        sizes = sorted(((len(c), k) for k, c in enumerate(comps)), reverse=True); tot = sum(s for s, _ in sizes)
        ok = True
        if mtype == "Pangaea":
            main = [sizes[0][1]]
            ok = sizes[0][0] >= 0.84 * tot
        else:
            na, nb_, split, shareA = LAYOUTS[layout]
            sc = round(split * W)
            # mainland of each side
            sa = sorted(((len(c), k) for k, c in enumerate(comps) if g.col[c[0]] < sc), reverse=True)
            sb = sorted(((len(c), k) for k, c in enumerate(comps) if g.col[c[0]] > sc), reverse=True)
            if not sa or not sb: ok = False
            else:
                landA = sum(s for s, _ in sa); landB = sum(s for s, _ in sb)
                ok = sa[0][0] >= 0.85 * landA and sb[0][0] >= 0.70 * landB
                main = [sa[0][1], sb[0][1]]
        if ok:
            others = [len(c) for k, c in enumerate(comps) if k not in main]
            if any(o > 24 for o in others) or sum(others) > 0.12 * tot: ok = False
        if ok: break
    else:
        return None
    m = value_noise(g, rng, 8.0 * SQ3, octaves=4)
    ridge = 1 - 2 * np.abs(m - 0.5)
    ridge[~land] = -9
    nl = int(land.sum()); nm = round(0.08 * nl)
    order = np.argsort(-ridge, kind="stable")[:nm]
    mountain = np.zeros(len(land), bool); mountain[order] = True
    # carve passes: make each landmass's passable part connected (mountains on shortest mountain path -> hills)
    for c in comps:
        cset = np.zeros(len(land), bool); cset[c] = True
        while True:
            pas = cset & ~mountain
            lab2, comps2 = components(g, pas)
            if len(comps2) <= 1: break
            comps2.sort(key=len, reverse=True)
            big = np.zeros(len(land), bool); big[comps2[0]] = True
            small = comps2[1]
            # BFS from small through mountains to big
            prev = {i: None for i in small}; dq = deque(small); found = None
            while dq and found is None:
                k = dq.popleft()
                for mm in g.nb[k]:
                    if not cset[mm] or mm in prev: continue
                    prev[mm] = k
                    if big[mm]: found = mm; break
                    if mountain[mm]: dq.append(mm)
            if found is None: break
            k = prev[found]
            while k is not None and mountain[k]:
                mountain[k] = False; k = prev[k]
    return land, mountain, lab, comps, attempt + 1, main


def place(g, size, mtype, layout, n, rng, ncs):
    gl = gen_land(g, mtype, layout, rng)
    if gl is None: return dict(fail="land")
    land, mountain, lab, comps, attempts, main = gl
    passable = land & ~mountain
    W, H = g.W, g.H
    if mtype == "Pangaea": slots = {main[0]: n}
    else:
        na, nb_, _, _ = LAYOUTS[layout]
        slots = {main[0]: na}
        if nb_: slots[main[1]] = nb_
    rowok = (g.row >= int(0.15 * H)) & (g.row < H - int(0.15 * H))
    cands = {}
    for Lm, k in slots.items():
        pool = [i for i in comps[Lm] if passable[i] and rowok[i]]
        sc = {i: int((g.dist(i) <= 3)[passable].sum()) + rng.random() * 8 for i in pool}
        pool.sort(key=lambda i: -sc[i])
        good = []
        for i in pool:
            if len(good) >= 40: break
            if any(g.d(i, j) < 3 for j in good): continue
            reach = bfs(g, [i], passable, 6)
            if (reach <= 6).sum() < 60: continue
            good.append(i)
        cands[Lm] = (good, sc)
    D0 = D_BY_SIZE[size]
    keys = list(slots)
    def combos():
        if len(keys) == 1: return itertools.combinations(cands[keys[0]][0], slots[keys[0]])
        a = list(itertools.combinations(cands[keys[0]][0], slots[keys[0]]))
        b = list(itertools.combinations(cands[keys[1]][0], slots[keys[1]]))
        return (x + y for x in a for y in b)
    allsc = {}
    for Lm in keys: allsc.update(cands[Lm][1])
    scored = []
    for c in combos():
        md = min(g.d(a, b) for a, b in itertools.combinations(c, 2))
        scored.append((md, c))
    if not scored: return dict(fail="no candidates")
    dcache = {}
    def bd(i):
        if i not in dcache: dcache[i] = bfs(g, [i], passable)
        return dcache[i]
    chosen = None
    for D in range(D0, 8, -1):
        keep = [(10 * min(md, D + 3) + min(allsc[i] for i in c) - 2 * (max(allsc[i] for i in c) - min(allsc[i] for i in c)), c)
                for md, c in scored if md >= D]
        keep.sort(key=lambda t: -t[0])
        for obj, c in keep[:200]:
            dm = np.vstack([bd(i) for i in c]); owner = np.argmin(dm, axis=0); within = dm.min(axis=0) <= 10
            sh = [int(((owner == k) & within & passable).sum()) for k in range(len(c))]
            ratio = max(sh) / max(1, min(sh))
            if ratio > 1.30: continue
            reach = dm.min(axis=0) < 10**6
            sites = []
            for k, s_ in enumerate(c):
                ch = [s_]
                tiles = [i for i in np.nonzero(passable & (owner == k) & reach)[0]]
                tiles.sort(key=lambda i: (dm[k][i], i))
                for i in tiles:
                    if all(g.d(i, j) >= 4 for j in ch):
                        if ((g.dist(i) <= 2) & passable).sum() >= 8: ch.append(i)
                sites.append(len(ch) - 1)
            if min(sites) < 5 or max(sites) / max(1, min(sites)) > 1.4: continue
            chosen = (c, D, ratio, sites); break
        if chosen: break
    if not chosen: return dict(fail="starts", attempts=attempts)
    starts, D, ratio, sites = chosen
    dstart = np.vstack([g.dist(s_) for s_ in starts]).min(axis=0)
    res = dict(attempts=attempts, D=D, relaxed=D < D0, ratio=ratio, sites=sites,
               minstart=min(g.d(a, b) for a, b in itertools.combinations(starts, 2)), land=int(land.sum()))
    # city-states: empty main landmass B first (ceil(ncs/2)), then anywhere; spacing 7/6 then 6/5
    for label, k in (("cs_def", CS_DEFAULT[n]), ("cs_max", ncs)):
        css = []; relaxed = False
        emptyB = (mtype == "Continents" and LAYOUTS[layout][1] == 0)
        plan = []
        if emptyB: plan.append((set(comps[main[1]]), math.ceil(k / 2)))
        plan.append((None, k))
        for pool, upto in plan:
            for mind_major, mind_cs in ((7, 6), (6, 5)):
                while len(css) < upto:
                    cand = [i for i in np.nonzero(passable & rowok)[0] if (pool is None or i in pool) and dstart[i] >= mind_major
                            and all(g.d(i, j) >= mind_cs for j in css)]
                    if not cand: break
                    def key(i):
                        dd = dstart[i] if not css else min(dstart[i], min(g.d(i, j) for j in css))
                        return (dd, rng.random())
                    css.append(max(cand, key=key))
                    if mind_major == 6: relaxed = True
        res[label] = len(css); res[label + "_want"] = k; res[label + "_relaxed"] = relaxed
        if label == "cs_def": css_def = css
    # natural wonders
    nnw = n + 1; nws = []; relax = 0
    dcs = np.vstack([g.dist(c) for c in css_def]).min(axis=0) if css_def else np.full(len(land), 99)
    for _ in range(nnw):
        for spacing in (8, 6):
            cand = [i for i in np.nonzero(land)[0] if dstart[i] >= 5 and dcs[i] >= 3 and all(g.d(i, j) >= spacing for j in nws)
                    and sum(passable[m] for m in g.nb[i]) >= 3]
            if cand:
                nws.append(cand[int(rng.random() * len(cand))]); relax += spacing == 6; break
    res["nw"] = len(nws); res["nnw"] = nnw; res["nw_relax"] = relax
    return res


class _Rng:
    def __init__(s, nrng, prng): s.n, s.p = nrng, prng
    def random(s, shape=None): return s.n.random(shape) if shape is not None else s.p.random()


def main():
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    print("| Size, type, layout | Land | Land attempts (median, max) | Start fail | D met | Min start dist (median) | Land-share ratio (median, max) | Sites min (median; min) | Sites max/min (max) | CS default placed (relaxed %) | CS max placed / wanted (full %) | NW placed (8 apart %) |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|")
    for size, (W, H, civs) in SIZES.items():
        g = Grid(W, H)
        for mtype in ("Continents", "Pangaea"):
            for n in civs:
                lays = [None] if mtype == "Pangaea" else ({2: ["2+0"], 3: ["3+0"], 4: ["4+0", "2+2"]}[n])
                for layout in lays:
                    nrng = np.random.default_rng(5000 + n * 7 + len(size)); prng = random.Random(11 + n)
                    rs = [place(g, size, mtype, layout, n, _Rng(nrng, prng), CS_MAX[size]) for _ in range(N)]
                    ok = [r for r in rs if "fail" not in r]
                    fails = {}
                    for r in rs:
                        if "fail" in r: fails[r["fail"]] = fails.get(r["fail"], 0) + 1
                    lab = f"{size} {mtype} {layout or n}"
                    if not ok:
                        print(f"| {lab} | all failed {fails} |"); continue
                    med = lambda xs: float(np.median(xs))
                    print(f"| {lab} ({n} civs) | {med([r['land'] for r in ok]):.0f} | {med([r['attempts'] for r in ok]):.0f}, {max(r['attempts'] for r in ok)} | {fails or 0} | "
                          f"{100*sum(not r['relaxed'] for r in ok)/len(ok):.0f}% | {med([r['minstart'] for r in ok]):.0f} | "
                          f"{med([r['ratio'] for r in ok]):.2f}, {max(r['ratio'] for r in ok):.2f} | {med([min(r['sites']) for r in ok]):.0f}; {min(min(r['sites']) for r in ok)} | "
                          f"{max(max(r['sites'])/min(r['sites']) for r in ok):.2f} | {100*sum(r['cs_def']==r['cs_def_want'] for r in ok)/len(ok):.0f}% ({100*sum(r['cs_def_relaxed'] for r in ok)/len(ok):.0f}%) | "
                          f"{med([r['cs_max'] for r in ok]):.0f} / {ok[0]['cs_max_want']} ({100*sum(r['cs_max']==r['cs_max_want'] for r in ok)/len(ok):.0f}%) | "
                          f"{100*sum(r['nw']==r['nnw'] for r in ok)/len(ok):.0f}% ({100*sum(r['nw']==r['nnw'] and r['nw_relax']==0 for r in ok)/len(ok):.0f}%) |")
                    sys.stdout.flush()


if __name__ == "__main__":
    main()
