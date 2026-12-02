"""Third layout check for map.md (scratch; rev2 script plus SEED_OFFSET for independent samples).

Implements map.md stages 1 to 8 as revised: integer noise (MAP-145), shapes and land cut (MAP-200 to MAP-250), relief
and passes (MAP-300, MAP-310 revised), climate (MAP-340, MAP-350), extra lakes (MAP-400 revised), coast (MAP-410),
rivers by the corner walk (MAP-420 to MAP-470), features (MAP-480 to MAP-500), start candidates with MAP-530 items 1
to 6, S-based candidate lists with jitter (MAP-540, MAP-550), combination search (MAP-560), land share (MAP-570) and
expansion room (MAP-580), placement retries (MAP-890: 20 placements per land map, 5 land maps), and city-state
sites without relaxation (MAP-640, MAP-650 revised). Randomness comes from numpy generators, not sfc32, so the
numbers are statistics of the rules, not golden values. Resources, normalisation, natural wonders and villages
are not simulated (their checks F6 to F12 can add retries that this script does not count).

Run: python3 -I layout_check2.py <maps_per_config> [config filter substring] [overrides as KEY=VALUE ...]
"""
import sys, itertools, math, time
from collections import deque
import numpy as np

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from noise import fbm  # noqa: E402

SIZES = {"Small": (44, 26), "Medium": (54, 32), "Large": (60, 38)}
D_BY_SIZE = {"Small": 12, "Medium": 11, "Large": 11}
CS_DEFAULT = {2: 3, 3: 5, 4: 6}
CS_MAX = {"Small": 5, "Medium": 7, "Large": 8}
LAYOUTS = {"2+0": (2, 0, 580, 620, 700), "3+0": (3, 0, 620, 660, 700), "4+0": (4, 0, 660, 720, 700), "2+2": (2, 2, 500, 500, 850)}
P = dict(START_JITTER=20, START_COMBOS_EVALUATED=200, START_CANDIDATES=40, EXPANSION_RATIO_MAX=140,
         LAND_SHARE_RATIO_MAX=130, PLACEMENT_ATTEMPTS_MAX=20, LAND_MAPS_MAX=5, JITTER_B1=None, ABANDON_NOSET=0, SEED_OFFSET=0)


def rhu(a, b):
    return (2 * a + b) // (2 * b)


class Grid:
    def __init__(s, W, H):
        s.W, s.H = W, H; n = W * H; s.n = n
        s.row = np.repeat(np.arange(H), W); s.col = np.tile(np.arange(W), H)
        s.q = s.col - (s.row - (s.row & 1)) // 2; s.r = s.row.copy()
        nb = -np.ones((n, 6), dtype=np.int64)
        for d, (dq, dr) in enumerate(((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1))):
            rr = s.r + dr; qq = s.q + dq
            cc = qq + (rr - (rr & 1)) // 2
            ok = (rr >= 0) & (rr < H) & (cc >= 0) & (cc < W)
            nb[ok, d] = rr[ok] * W + cc[ok]
        s.nb = nb
        s.nbl = [[int(m) for m in nb[i] if m >= 0] for i in range(n)]
        dq = s.q[:, None] - s.q[None, :]; dr = s.r[:, None] - s.r[None, :]
        s.D = ((np.abs(dq) + np.abs(dq + dr) + np.abs(dr)) // 2).astype(np.int16)

    def ring(s, i, d):
        return np.nonzero(s.D[i] == d)[0]


def components(g, mask):
    lab = -np.ones(g.n, dtype=np.int64); comps = []
    for i in np.nonzero(mask)[0]:
        if lab[i] >= 0: continue
        cid = len(comps); st = [int(i)]; lab[i] = cid; mem = []
        while st:
            k = st.pop(); mem.append(k)
            for m in g.nbl[k]:
                if mask[m] and lab[m] < 0: lab[m] = cid; st.append(m)
        comps.append(sorted(mem))
    return lab, comps


def bfs(g, sources, passable, maxd=10**6):
    dist = np.full(g.n, 10**6, dtype=np.int64); dq = deque()
    for s_ in sources: dist[s_] = 0; dq.append(s_)
    while dq:
        k = dq.popleft()
        if dist[k] >= maxd: continue
        dk = dist[k] + 1
        for m in g.nbl[k]:
            if passable[m] and dist[m] > dk: dist[m] = dk; dq.append(m)
    return dist


def noise_field(g, rng, octaves, wl_tiles, mask):
    seed = [int(x) for x in rng.integers(0, 2**32, 4, dtype=np.uint64)]
    x = 8 * g.col + 4 * (g.row & 1); y = 7 * g.row
    v = fbm(seed, x, y, octaves, 8 * wl_tiles)
    out = np.full(g.n, -1, dtype=np.int64)
    vm = v[mask]
    lo, hi = int(vm.min()), int(vm.max())
    out[mask] = 0 if hi == lo else (1000 * (vm - lo)) // (hi - lo)
    return out, v


# ---------------- stage 1 ----------------
def land_attempt(g, mtype, layout, rng):
    W, H = g.W, g.H
    Pr = H // 13
    forced = (g.row < Pr) | (g.row >= H - Pr) | (g.col < 2) | (g.col >= W - 2)
    sc = None
    if mtype == "Continents":
        split, shareA = LAYOUTS[layout][2], LAYOUTS[layout][3]
        sc = rhu(W * split, 1000)
        forced = forced | (np.abs(g.col - sc) <= 2)
    nLand, _ = noise_field(g, rng, 6, (45 * W) // 100, np.ones(g.n, bool))
    fx = (1000 * (2 * g.col + (g.row & 1) + 1)) // (2 * W)
    fy = (1000 * (2 * g.row + 1)) // (2 * H)

    def shape(cx, cy, rx, ry):
        dx = np.trunc(1000 * (fx - cx) / rx).astype(np.int64)  # trunc toward zero
        dy = np.trunc(1000 * (fy - cy) / ry).astype(np.int64)
        dE = np.floor(np.sqrt((dx * dx + dy * dy).astype(np.float64))).astype(np.int64)
        return np.maximum(0, 1000 - dE)
    if mtype == "Pangaea":
        e = 3 * nLand + shape(500, 500, 420, 400)
    else:
        cxA = (500 * sc) // W; rxA = (500 * (sc - 4)) // W
        cxB = (500 * (W + sc + 1)) // W; rxB = (500 * (W - sc - 5)) // W
        e = nLand + np.where(g.col < sc, shape(cxA, 500, rxA, 400), shape(cxB, 500, rxB, 400))
    share = 420 if mtype == "Pangaea" else 400
    L0 = rhu(W * H * share, 1000)
    land = np.zeros(g.n, bool)
    if mtype == "Pangaea":
        ids = np.nonzero(~forced)[0]
        order = ids[np.lexsort((ids, -e[ids]))][:L0]
        land[order] = True
    else:
        LA = rhu(L0 * shareA, 1000)
        for side, cnt in ((g.col < sc, LA), (g.col > sc, L0 - LA)):
            ids = np.nonzero(side & ~forced)[0]
            order = ids[np.lexsort((ids, -e[ids]))][:cnt]
            land[order] = True
    # cleanup
    lab, comps = components(g, land)
    for c in comps:
        if len(c) <= 2: land[c] = False
    water = ~land
    wl, wc = components(g, water)
    lake = np.zeros(g.n, bool)
    for c in wc:
        if len(c) <= 9: lake[c] = True
    lab, comps = components(g, land)
    L = int(land.sum())
    ok = True; mains = []
    sizes = sorted(((len(c), min(c), k) for k, c in enumerate(comps)), key=lambda t: (-t[0], t[1]))
    if mtype == "Pangaea":
        mains = [sizes[0][2]]; score = 1000 * sizes[0][0] // L
        ok = 1000 * sizes[0][0] >= 840 * L
    else:
        minB = LAYOUTS[layout][4]
        sa = [t for t in sizes if g.col[comps[t[2]][0]] < sc]
        sb = [t for t in sizes if g.col[comps[t[2]][0]] > sc]
        if not sa or not sb: return None
        la = sum(t[0] for t in sa); lb = sum(t[0] for t in sb)
        ok = 1000 * sa[0][0] >= 850 * la and 1000 * sb[0][0] >= minB * lb
        mains = [sa[0][2], sb[0][2]]; score = min(1000 * sa[0][0] // la, 1000 * sb[0][0] // lb)
    others = [len(c) for k, c in enumerate(comps) if k not in mains]
    if any(o > 24 for o in others) or 1000 * sum(others) > 120 * L: ok = False
    return dict(ok=ok, land=land, lake=lake, comps=comps, lab=lab, mains=mains, L=L, e=e, sc=sc, score=score)


def build_world(g, mtype, layout, rng, LA):
    """Stages 2 to 6 on an accepted land attempt LA."""
    W, H = g.W, g.H
    land, lake = LA["land"].copy(), LA["lake"].copy()
    L = LA["L"]
    landmask1 = land.copy()  # normalisation set for noise fields (land after MAP-240)
    # stage 2 relief
    nRel, _ = noise_field(g, rng, 4, 8, landmask1)
    ridge = 1000 - np.abs(2 * nRel - 1000)
    ids = np.nonzero(land)[0]
    order = ids[np.lexsort((ids, -ridge[ids]))]
    nm = rhu(L * 80, 1000); nh = rhu(L * 180, 1000)
    relief = np.zeros(g.n, np.int64)  # 0 flat 1 hills 2 mountain
    relief[order[:nm]] = 2; relief[order[nm:nm + nh]] = 1
    # passes (MAP-310 revised)
    lab, comps = components(g, land)
    sizes = sorted(((len(c), min(c), k) for k, c in enumerate(comps)), key=lambda t: (-t[0], t[1]))
    for _, _, k in sizes:
        cset = np.zeros(g.n, bool); cset[comps[k]] = True
        while True:
            pas = cset & (relief != 2)
            lab2, comps2 = components(g, pas)
            if len(comps2) <= 1: break
            largest = min(range(len(comps2)), key=lambda j: (-len(comps2[j]), comps2[j][0]))
            cands = [j for j in range(len(comps2)) if j != largest]
            ch = min(cands, key=lambda j: comps2[j][0])
            inC = np.zeros(g.n, bool); inC[comps2[ch]] = True
            parent = {i: None for i in comps2[ch]}; dq = deque(comps2[ch]); found = None
            while dq and found is None:
                t = dq.popleft()
                for m in g.nbl[t]:
                    if not cset[m]: continue
                    if relief[m] != 2 and not inC[m]:
                        found = (m, t); break
                    if relief[m] == 2 and m not in parent:
                        parent[m] = t; dq.append(m)
            assert found is not None, "MAP-310 search must always end"
            t = found[1]
            while t is not None and relief[t] == 2:
                relief[t] = 1; t = parent[t]
    # stage 3 climate
    nTemp, _ = noise_field(g, rng, 3, 6, landmask1)
    nMoist, _ = noise_field(g, rng, 4, 10, landmask1)
    nPlains, _ = noise_field(g, rng, 4, 6, landmask1)
    lat = (1000 * np.abs(2 * g.row - (H - 1))) // (H - 1)
    latP = lat + (2 * 80 * nTemp) // 1000 - 80
    terr = np.full(g.n, -1, np.int64)  # 0 grass 1 plains 2 desert 3 tundra 4 snow; water: 10 coast 11 ocean 12 lake
    n_ = lambda s: rhu(L * s, 1000)
    ids = np.nonzero(land)[0]
    order = ids[np.lexsort((ids, -latP[ids]))]
    ns, nt = n_(40), n_(120)
    terr[order[:ns]] = 4; terr[order[ns:ns + nt]] = 3
    rest = [i for i in ids if terr[i] < 0]
    rest = np.array(rest)
    dz = rest[(latP[rest] >= 150) & (latP[rest] <= 450)]
    dz = dz[np.lexsort((dz, -(1000 - nMoist[dz])))][:n_(100)]
    terr[dz] = 2
    rest = np.array([i for i in ids if terr[i] < 0])
    pl = rest[np.lexsort((rest, -nPlains[rest]))][:n_(330)]
    terr[pl] = 1
    terr[(land) & (terr < 0)] = 0
    # stage 4: extra lakes (MAP-400 revised)
    water = ~land
    nlakes = L // 150
    for _ in range(nlakes):
        wd = bfs(g, list(np.nonzero(~land)[0]), np.ones(g.n, bool))
        lk = np.nonzero(lake)[0]
        ld = bfs(g, list(lk), np.ones(g.n, bool)) if len(lk) else np.full(g.n, 99)
        seeds = [i for i in range(g.n) if land[i] and relief[i] == 0 and wd[i] >= 2 and ld[i] >= 3]
        if not seeds: break
        s0 = seeds[int(rng.integers(0, len(seeds)))]
        size = int(rng.integers(1, 4))
        tiles = [s0]
        other_water = ~land  # before this lake
        owd = wd  # distance to every water tile not part of this lake
        for _k in range(size - 1):
            cand = sorted({m for t in tiles for m in g.nbl[t] if land[m] and relief[m] == 0 and m not in tiles and owd[m] >= 2})
            if not cand: break
            tiles.append(cand[0])
        # split check
        land2 = land.copy(); land2[tiles] = False
        lid = LA["lab"][s0]
        before = components(g, land & (relief != 2) & (LA["lab"] == lid))[1]
        after = components(g, land2 & (relief != 2) & (LA["lab"] == lid))[1]
        if len(after) > len(before): continue
        land = land2; lake[tiles] = True; terr[tiles] = 12; relief[tiles] = 0
    # coast / ocean
    adj_land = np.array([any(land[m] for m in g.nbl[i]) for i in range(g.n)])
    terr[(~land) & (~lake) & adj_land] = 10
    terr[(~land) & (~lake) & (~adj_land)] = 11
    lab, comps = components(g, land)
    # stage 5 rivers
    rivers = np.zeros((g.n, 6), bool)
    eraw = LA["e"]
    em = eraw[landmask1]; lo, hi = int(em.min()), int(em.max())
    landPm = np.zeros(g.n, np.int64); landPm[landmask1] = (1000 * (em - lo)) // max(1, hi - lo)
    elev = landPm + 400 * (relief == 1) + 800 * (relief == 2)
    iswater = ~land
    wdist = bfs(g, list(np.nonzero(iswater)[0]), np.ones(g.n, bool))

    def corner_tiles(t, d):
        return (t, int(g.nb[t, d]), int(g.nb[t, (d + 1) % 6]))

    def is_water_corner(tl):
        return any(x < 0 or iswater[x] for x in tl)

    def celev(tl):
        return -1 if is_water_corner(tl) else int(elev[tl[0]] + elev[tl[1]] + elev[tl[2]])

    def cdw(tl):
        return 0 if is_water_corner(tl) else int(min(wdist[x] for x in tl))

    def ekey(t, d):
        m = int(g.nb[t, d])
        return (t, d) if t < m else (m, (d + 3) % 6)
    river_tiles = 0
    target = rhu(L * 250, 1000)
    srcs = [i for i in range(g.n) if land[i] and relief[i] >= 1]
    srcs = list(np.array(srcs)[rng.permutation(len(srcs))]) if srcs else []
    riv_tile = np.zeros(g.n, bool)
    for s0 in srcs:
        if river_tiles >= target: break
        s0 = int(s0)
        if wdist[s0] < 3: continue
        if riv_tile.any():
            rd = bfs(g, list(np.nonzero(riv_tile)[0]), np.ones(g.n, bool), 3)
            if rd[s0] < 3: continue
        best = max(range(6), key=lambda d: (celev(corner_tiles(s0, d)), -d))
        cur = (s0, best)
        used = set(); path = []; last = None; end = None
        while True:
            t, d = cur
            n_d = int(g.nb[t, d])
            edges = [((t, d), (t, (d - 1) % 6)), ((t, (d + 1) % 6), (t, (d + 1) % 6)), ((n_d, (d + 2) % 6), (n_d, (d + 1) % 6))]
            cands = []
            for (et, ed), far in edges:
                k = ekey(et, ed)
                if k == last: continue
                a, b = et, int(g.nb[et, ed])
                if a < 0 or b < 0 or not land[a] or not land[b]: continue
                if rivers[a, ed] or k in used: continue
                ft = corner_tiles(*far) if far[0] >= 0 else None
                cands.append((celev(ft), cdw(ft), k, far, ft))
            if not cands: end = "dead"; break
            cands.sort(key=lambda c: (c[0], c[1], c[2]))
            ce, cw, k, far, ft = cands[0]
            used.add(k); path.append(k); last = k
            if is_water_corner(ft): end = "mouth"; break
            # join: new corner touches an edge of an earlier river
            ft0, fd0 = far
            nd = int(g.nb[ft0, fd0])
            touch = rivers[ft0, fd0] or rivers[ft0, (fd0 + 1) % 6] or rivers[nd, (fd0 + 2) % 6]
            if touch: end = "join"; break
            if len(path) >= 24: end = "max"; break
            cur = far
        if end in ("mouth", "join") and len(path) >= 4:
            for (a, d) in path:
                b = int(g.nb[a, d]); rivers[a, d] = True; rivers[b, (d + 3) % 6] = True
                riv_tile[a] = True; riv_tile[b] = True
            river_tiles = int(riv_tile.sum())
    hasriv = rivers.any(axis=1)
    feat = np.zeros(g.n, np.int64)  # 0 none 1 woods 2 rainforest 3 marsh 4 floodplains 5 oasis 6 ice
    feat[land & (terr == 2) & (relief == 0) & hasriv] = 4
    # stage 6 features
    Pr = H // 13
    polar = (g.row < Pr) | (g.row >= H - Pr)
    ocean_polar = (terr == 11) & polar
    nIce, _ = noise_field(g, rng, 2, 3, ocean_polar) if ocean_polar.any() else (np.zeros(g.n, np.int64), None)
    feat[(terr == 11) & ((g.row == 0) | (g.row == H - 1))] = 6
    feat[ocean_polar & (nIce >= 500)] = 6
    nRain, _ = noise_field(g, rng, 1, 3, landmask1)
    nWoods, _ = noise_field(g, rng, 1, 3, landmask1)
    band = g.row // 5
    land_in_band = np.bincount(band[land], minlength=band.max() + 1)
    cap = (450 * land_in_band) // 1000
    used_band = np.zeros_like(cap)

    def place(elig, key, nwant, f, capped):
        ids = np.nonzero(elig)[0]
        ids = ids[np.lexsort((ids, -key[ids]))]
        c = 0
        for i in ids:
            if c >= nwant: break
            if capped and used_band[band[i]] >= cap[band[i]]: continue
            feat[i] = f; c += 1
            if capped: used_band[band[i]] += 1
    nolf = feat == 0
    place(land & nolf & (relief <= 1) & ((terr == 0) | (terr == 1)) & (lat < 350), nRain, n_(100), 2, True)
    nolf = feat == 0
    place(land & nolf & (relief == 0) & (terr == 0), nMoist, n_(30), 3, False)
    nolf = feat == 0
    place(land & nolf & (relief <= 1) & ((terr == 0) | (terr == 1) | (terr == 3)), nWoods, n_(180), 1, True)
    for _ in range(n_(10)):
        el = [i for i in range(g.n) if land[i] and terr[i] == 2 and relief[i] == 0 and feat[i] == 0 and not hasriv[i]
              and not any((not land[m]) or feat[m] == 5 for m in g.nbl[i])]
        if not el: break
        feat[el[int(rng.integers(0, len(el)))]] = 5
    return dict(land=land, lake=lake, relief=relief, terr=terr, feat=feat, hasriv=hasriv, lab=lab, comps=comps, L=L,
                river_tiles=int(riv_tile.sum()), river_target=target)


def yields(w):
    terr, relief, feat = w["terr"], w["relief"], w["feat"]
    F = np.zeros(len(terr), np.int64); Pp = np.zeros(len(terr), np.int64); G = np.zeros(len(terr), np.int64)
    F[terr == 0] = 2; F[terr == 1] = 1; Pp[terr == 1] = 1; F[terr == 3] = 1
    F[terr == 10] = 1; G[terr == 10] = 1; F[terr == 11] = 1; F[terr == 12] = 1; G[terr == 12] = 1
    Pp[relief == 1] += 1
    Pp[feat == 1] += 1; F[feat == 2] += 1; F[feat == 3] += 1; F[feat == 4] += 3; F[feat == 5] += 3; G[feat == 5] += 1
    v = 3 * F + 3 * Pp + G
    junk = (relief == 2) | (terr == 4) | (feat == 6)
    v[junk] = -2
    return F, Pp, G, v


def placement(g, size, mtype, layout, w, rng, b, ncs, cache):
    H = g.H
    land, relief, terr, feat, hasriv, lab, comps = w["land"], w["relief"], w["terr"], w["feat"], w["hasriv"], w["lab"], w["comps"]
    if "v" not in cache:
        F, Pp, G, v = yields(w)
        passable = land & (relief != 2)
        water = ~land
        lakeadj = np.array([any(terr[m] == 12 for m in g.nbl[i]) for i in range(g.n)])
        oasisadj = np.array([any(feat[m] == 5 for m in g.nbl[i]) for i in range(g.n)])
        coastal = np.array([land[i] and any(terr[m] in (10, 11) for m in g.nbl[i]) for i in range(g.n)])
        fresh = land & (hasriv | lakeadj | oasisadj)
        S = np.zeros(g.n, np.int64)
        for i in np.nonzero(land)[0]:
            Di = g.D[i]
            S[i] = 3 * v[Di == 1].sum() + 2 * v[Di == 2].sum() + v[Di == 3].sum() + 30 * fresh[i] + 15 * coastal[i] + 10 * (relief[i] == 1)
        cache.update(v=v, passable=passable, fresh=fresh, coastal=coastal, S=S)
        # landmass sizes by id (largest first) and mainlands
        sizes = sorted(((len(c), c[0], k) for k, c in enumerate(comps)), key=lambda t: (-t[0], t[1]))
        if mtype == "Pangaea":
            mains = [sizes[0][2]]
        else:
            sc = w["sc"]
            sa = [t for t in sizes if g.col[comps[t[2]][0]] < sc]
            sb = [t for t in sizes if g.col[comps[t[2]][0]] > sc]
            mains = [sa[0][2], sb[0][2]]
        cache["mains"] = mains
        exr = (150 * H) // 1000
        rowok = (g.row >= exr) & (g.row < H - exr)
        cand = np.zeros(g.n, bool)
        mainset = set(mains if (mtype == "Pangaea" or LAYOUTS[layout][1] > 0) else mains[:1])
        for i in np.nonzero(passable & rowok)[0]:
            if lab[i] not in mainset or relief[i] == 2 or terr[i] == 4: continue
            if not (fresh[i] or coastal[i]): continue
            r1 = list(g.nb[i])
            imp = sum(1 for m in r1 if m >= 0 and (relief[m] == 2 or feat[m] == 6))
            wat = sum(1 for m in r1 if m < 0 or not land[m])
            des = sum(1 for m in r1 if m >= 0 and land[m] and terr[m] == 2 and feat[m] != 4)
            snow = sum(1 for m in r1 if m >= 0 and land[m] and terr[m] == 4)
            if imp > 1 or wat > 2 or imp + wat > 3 or des > 2 or snow > 0: continue
            r12 = np.nonzero((g.D[i] >= 1) & (g.D[i] <= 2))[0]
            if ((terr[r12] == 3) | (terr[r12] == 4)).sum() > 4: continue
            reach = bfs(g, [int(i)], passable, 6)
            if (reach <= 6).sum() < 60: continue
            cand[i] = True
        cache["cand"] = cand
        cache["bfs"] = {}
        cache["site_ok"] = np.array([passable[i] and terr[i] != 4 and (passable[g.D[i] <= 2]).sum() >= 8 for i in range(g.n)])
        cache["ncand"] = int(cand.sum())
    v, passable, S, cand, mains = cache["v"], cache["passable"], cache["S"], cache["cand"], cache["mains"]
    if mtype == "Pangaea": slots = [(mains[0], {2: 2, 3: 3, 4: 4}[cache["n"]])]
    else:
        na, nb_ = LAYOUTS[layout][0], LAYOUTS[layout][1]
        slots = [(mains[0], na)] + ([(mains[1], nb_)] if nb_ else [])
    jit = np.zeros(g.n, np.int64)
    if b >= 1:
        J = P["START_JITTER"] if P["JITTER_B1"] is None else P["JITTER_B1"]
        idx = np.nonzero(cand)[0]
        jit[idx] = rng.integers(0, J + 1, len(idx))
    SJ = S + jit
    lists = []
    for Lm, k in slots:
        ids = np.nonzero(cand & (lab == Lm))[0]
        ids = ids[np.lexsort((ids, -SJ[ids]))]
        good = []
        for i in ids:
            if len(good) >= P["START_CANDIDATES"]: break
            if any(g.D[i, j] < 3 for j in good): continue
            good.append(int(i))
        if len(good) < k: return dict(fail="candidates")
        lists.append((good, k))
    D = D_BY_SIZE[size]
    if len(lists) == 1:
        good, k = lists[0]
        combos = np.array(list(itertools.combinations(range(len(good)), k)), dtype=np.int64)
        tiles = np.array(good)[combos]
    else:
        (ga, ka), (gb, kb) = lists
        ca = np.array(good_c := list(itertools.combinations(ga, ka)), dtype=np.int64)
        cb = np.array(list(itertools.combinations(gb, kb)), dtype=np.int64)
        tiles = np.concatenate([np.repeat(ca, len(cb), axis=0), np.tile(cb, (len(ca), 1))], axis=1)
    kk = tiles.shape[1]
    dmin = np.full(len(tiles), 10**6, dtype=np.int64)
    for a, c in itertools.combinations(range(kk), 2):
        dmin = np.minimum(dmin, g.D[tiles[:, a], tiles[:, c]])
    keep = dmin >= D
    tiles = tiles[keep]; dmin = dmin[keep]
    if len(tiles) == 0: return dict(fail="no set at D")
    sj = SJ[tiles]; smin = sj.min(axis=1); smax = sj.max(axis=1)
    O = 10 * np.minimum(dmin, D + 3) + smin - 2 * (smax - smin)
    st = np.sort(tiles, axis=1)
    keys = [st[:, j] for j in range(kk - 1, -1, -1)] + [-O]
    order = np.lexsort(keys)[: P["START_COMBOS_EVALUATED"]]

    def bd(i):
        if i not in cache["bfs"]: cache["bfs"][i] = bfs(g, [i], passable)
        return cache["bfs"][i]
    reasons = {"share": 0, "expansion": 0}
    for oi in order:
        c = [int(x) for x in tiles[oi]]
        dm = np.vstack([bd(i) for i in c])
        mind = dm.min(axis=0); owner = np.argmin(dm, axis=0)
        within = (mind <= 10) & passable
        cnt = [int(((owner == k) & within & (v >= 3)).sum()) for k in range(kk)]
        if 100 * max(cnt) > P["LAND_SHARE_RATIO_MAX"] * min(cnt): reasons["share"] += 1; continue
        reach = (mind < 10**6) & passable
        sites = []
        for k, s_ in enumerate(c):
            tl = np.nonzero(reach & (owner == k))[0]
            tl = tl[np.lexsort((tl, dm[k][tl]))]
            marked = [s_]
            for i in tl:
                if not cache["site_ok"][i]: continue
                if (g.D[i, marked] >= 4).all(): marked.append(int(i))
            sites.append(len(marked) - 1)
        if min(sites) < 5 or 100 * max(sites) > P["EXPANSION_RATIO_MAX"] * min(sites): reasons["expansion"] += 1; continue
        return dict(starts=c, dmin=int(min(g.D[a, b2] for a, b2 in itertools.combinations(c, 2))), share=max(cnt) / min(cnt),
                    sites=sites, Svals=[int(S[i]) for i in c])
    return dict(fail="checks", reasons=reasons)


def citystates(g, mtype, layout, w, starts, n, rng, cache):
    land, relief, terr, lab, comps = w["land"], w["relief"], w["terr"], w["lab"], w["comps"]
    passable = cache["passable"]; H = g.H
    exr = (150 * H) // 1000
    rowok = (g.row >= exr) & (g.row < H - exr)
    sizes = {k: len(c) for k, c in enumerate(comps)}
    legal0 = np.zeros(g.n, bool)
    for i in np.nonzero(passable & rowok)[0]:
        if terr[i] == 4 or sizes[lab[i]] < 10: continue
        r1 = list(g.nb[i])
        imp = sum(1 for m in r1 if m >= 0 and relief[m] == 2)
        wat = sum(1 for m in r1 if m < 0 or not land[m])
        if imp > 2 or wat > 3: continue
        legal0[i] = True
    dstart = g.D[starts].min(axis=0)
    legal0 &= dstart >= 7
    sites = []
    plan = []
    mains = cache["mains"]
    if mtype == "Continents" and LAYOUTS[layout][1] == 0:
        plan = [mains[1]] * math.ceil(n / 2) + [mains[0]] * (n // 2)
    else:
        plan = [None] * n
    for want in plan:
        legal = legal0.copy()
        for s_ in sites: legal &= g.D[s_] >= 6
        if not legal.any(): break
        allowed = legal & (lab == want) if want is not None else legal
        if not allowed.any(): allowed = legal
        ids = np.nonzero(allowed)[0]
        dm = dstart[ids].copy()
        for s_ in sites: dm = np.minimum(dm, g.D[s_, ids])
        sc = 100 * np.minimum(dm, 9) + rng.integers(0, 100, len(ids))
        sites.append(int(ids[np.lexsort((ids, -sc))[0]]))
    onA = sum(1 for s_ in sites if lab[s_] == mains[0])
    onB = sum(1 for s_ in sites if len(mains) > 1 and lab[s_] == mains[1])
    return len(sites), onA, onB


def run_map(size, mtype, layout, n, seed):
    W, H = SIZES[size]
    g = GRIDS[size]
    rng = np.random.default_rng(seed)
    a = 0; landmaps = 0; attempts = 0; best_land = None
    t0 = time.time()
    while a < 30 and landmaps < P["LAND_MAPS_MAX"]:
        LA = land_attempt(g, mtype, layout, rng); a += 1
        if LA is None: continue
        if not LA["ok"]: continue
        landmaps += 1
        w = build_world(g, mtype, layout, rng, LA); w["sc"] = LA["sc"]
        cache = {"n": n}
        for b in range(P["PLACEMENT_ATTEMPTS_MAX"]):
            attempts += 1
            r = placement(g, size, mtype, layout, w, rng, b, None, cache)
            if "fail" in r:
                FAILS[r["fail"]] = FAILS.get(r["fail"], 0) + 1
                for k2, v2 in r.get("reasons", {}).items(): FAILS["sets_" + k2] = FAILS.get("sets_" + k2, 0) + v2
                if b == 0: first = r["fail"]
                if P.get("ABANDON_NOSET") and r["fail"] in ("no set at D", "candidates"):
                    LANDLOG.append((first, "abandoned")); break
            else:
                LANDLOG.append(("ok" if b == 0 else first, b))
            if "fail" not in r:
                ncs_def = CS_DEFAULT[n]; ncs_max = CS_MAX[size]
                cs_d = citystates(g, mtype, layout, w, r["starts"], ncs_def, rng, cache)
                cs_m = citystates(g, mtype, layout, w, r["starts"], ncs_max, rng, cache)
                return dict(ok=True, attempts=attempts, landmaps=landmaps, where=(landmaps, b), land_attempts=a, b=b, dmin=r["dmin"], share=r["share"],
                            sites=r["sites"], Svals=r["Svals"], ncand=cache["ncand"], cs_def=cs_d, cs_def_want=ncs_def,
                            cs_max=cs_m, cs_max_want=ncs_max, L=w["L"], rivers=(w["river_tiles"], w["river_target"]),
                            secs=time.time() - t0)
        else:
            LANDLOG.append((first, "exhausted"))
    return dict(ok=False, attempts=attempts, landmaps=landmaps, land_attempts=a, secs=time.time() - t0)


CONFIGS = [("Small", "Continents", "2+0", 2), ("Small", "Continents", "3+0", 3), ("Small", "Pangaea", None, 2), ("Small", "Pangaea", None, 3),
           ("Medium", "Continents", "2+0", 2), ("Medium", "Continents", "3+0", 3), ("Medium", "Continents", "4+0", 4), ("Medium", "Continents", "2+2", 4),
           ("Medium", "Pangaea", None, 2), ("Medium", "Pangaea", None, 3), ("Medium", "Pangaea", None, 4),
           ("Large", "Continents", "3+0", 3), ("Large", "Continents", "4+0", 4), ("Large", "Continents", "2+2", 4),
           ("Large", "Pangaea", None, 3), ("Large", "Pangaea", None, 4)]
GRIDS = {}
FAILS = {}
LANDLOG = []


def main():
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    filt = sys.argv[2] if len(sys.argv) > 2 else ""
    for kv in sys.argv[3:]:
        k, val = kv.split("=")
        if k.startswith("LAYOUT_"):  # LAYOUT_3+0=split,shareA
            lay = k[7:]; sp, sh = (int(x) for x in val.split(","))
            a0, b0, _, _, mb = LAYOUTS[lay]; LAYOUTS[lay] = (a0, b0, sp, sh, mb)
        else:
            P[k] = int(val)
    for size, mtype, layout, n in CONFIGS:
        lab = f"{size} {mtype} {layout or n}"
        if filt and filt not in lab: continue
        if size not in GRIDS: GRIDS[size] = Grid(*SIZES[size])
        rs = [run_map(size, mtype, layout, n, 100000 + 1000 * n + 7 * len(size) + (13 if mtype == 'Pangaea' else 0) + (5 if layout == '2+2' else 0) + P['SEED_OFFSET'] + s) for s in range(N)]
        ok = [r for r in rs if r["ok"]]
        att = sorted(r["attempts"] for r in rs)
        p99 = att[min(len(att) - 1, math.ceil(0.99 * len(att)) - 1)]
        med = lambda xs: float(np.median(xs)) if xs else float("nan")
        line = (f"| {lab} | {len(ok)}/{N} ({100 * len(ok) / N:.0f}%) | {np.mean(att):.2f} | {p99} | {max(att)} | "
                f"{med([r['ncand'] for r in ok]):.0f} | {med([r['dmin'] for r in ok]):.0f} | "
                f"{med([r['share'] for r in ok]):.2f}, {max([r['share'] for r in ok], default=0):.2f} | "
                f"{med([min(r['sites']) for r in ok]):.0f}; {min([min(r['sites']) for r in ok], default=0)} | "
                f"{100 * sum(r['cs_def'][0] == r['cs_def_want'] for r in ok) / max(1, len(ok)):.0f}% | "
                f"{100 * sum(r['cs_max'][0] == r['cs_max_want'] for r in ok) / max(1, len(ok)):.0f}% | "
                f"{med([r['cs_def'][2] for r in ok]):.0f} / {med([r['cs_def'][1] for r in ok]):.0f} | "
                f"{med([100 * r['rivers'][0] / r['L'] for r in ok]):.0f}% | {np.mean([r['secs'] for r in rs]):.1f}s |")
        print(line); print("  fails:", dict(FAILS), "success (landmap, b) when not (1,0):", [r.get("where") for r in rs if r.get("where") != (1, 0)]); FAILS.clear()
        from collections import Counter
        print("  landmaps by b=0 result -> outcome:", dict(Counter((f, (o if isinstance(o, str) else ('b0' if o == 0 else 'later'))) for f, o in LANDLOG))); LANDLOG.clear(); sys.stdout.flush()


if __name__ == "__main__":
    main()
