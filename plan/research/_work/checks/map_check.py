"""Monte Carlo check of mapgen.md sizes against start spacing, city-state / natural-wonder / village counts and
barbarian camp rules (mapgen.md 3.2-3.11, trade-citystates-wonders.md 3.3-3.4, world-systems.md 3.4-3.5, ai.md 3.9).
Simplified generator: value-noise fbm + mapgen.md's ellipse shaping, land share by quantile, 8% mountains; no rivers.
Run: python3 -I map_check.py [maps_per_config]
"""
import math, random, sys, itertools
from collections import deque
import numpy as np

SIZES = {"Small": (44, 26, (2, 3)), "Medium": (54, 32, (2, 3, 4)), "Large": (60, 38, (2, 3, 4))}
CS_BY_CIVS = {2: 3, 3: 5, 4: 6}            # trade-citystates-wonders.md 3.3
SQ3 = math.sqrt(3)

class Grid:
    def __init__(s, W, H):
        s.W, s.H = W, H; n = W * H
        rows = np.repeat(np.arange(H), W); cols = np.tile(np.arange(W), H)
        s.row, s.col = rows, cols
        s.q = cols - (rows - (rows & 1)) // 2; s.r = rows
        s.x = SQ3 * (s.q + s.r / 2); s.y = 1.5 * s.r
        s.nb = []
        for i in range(n):
            q, r = s.q[i], s.r[i]; lst = []
            for dq, dr in ((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)):
                rr = r + dr
                if 0 <= rr < H:
                    cc = (q + dq) + (rr - (rr & 1)) // 2
                    if 0 <= cc < W: lst.append(rr * W + cc)
            s.nb.append(lst)
    def dist(s, i, idx=None):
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

def gen_land(g, mtype, rng):
    W, H = g.W, g.H; share = 0.42 if mtype == "Pangaea" else 0.40
    polar = H // 13
    for attempt in range(30):
        f = value_noise(g, rng, 0.45 * SQ3 * W)
        cx, cy = SQ3 * W / 2, 1.5 * H / 2
        if mtype == "Pangaea":
            d = np.sqrt(((g.x - cx) / (0.42 * SQ3 * W)) ** 2 + ((g.y - cy) / (0.40 * 1.5 * H)) ** 2)
            e = 0.75 * f + 0.25 * np.clip(1 - d, 0, 1)
        else:
            d1 = np.sqrt(((g.x - 0.27 * SQ3 * W) / (0.22 * SQ3 * W)) ** 2 + ((g.y - cy) / (0.40 * 1.5 * H)) ** 2)
            d2 = np.sqrt(((g.x - 0.73 * SQ3 * W) / (0.22 * SQ3 * W)) ** 2 + ((g.y - cy) / (0.40 * 1.5 * H)) ** 2)
            e = 0.5 * f + 0.5 * np.clip(1 - np.minimum(d1, d2), 0, 1)
        forced = (g.col < 2) | (g.col >= W - 2) | (g.row < polar) | (g.row >= H - polar)
        if mtype == "Continents": forced |= (np.abs(g.col - W / 2) <= 2)
        e[forced] = -1
        thr = np.quantile(e, 1 - share)
        land = e > thr
        lab, comps = components(g, land)
        for c in comps:
            if len(c) <= 2: land[c] = False
        lab, comps = components(g, land)
        sizes = sorted((len(c) for c in comps), reverse=True); tot = sum(sizes)
        if mtype == "Pangaea" and sizes[0] >= 0.84 * tot: break
        if mtype == "Continents" and len(sizes) >= 2 and sizes[1] >= 0.28 * tot and sizes[0] <= 0.64 * tot and (tot - sizes[0] - sizes[1]) <= 0.12 * tot: break
    else:
        return None
    m = value_noise(g, rng, 8.0, octaves=4)
    m[~land] = -1
    mt = np.quantile(m[land], 0.92)
    mountain = land & (m > mt)
    return land, mountain, lab, comps, attempt + 1

def place(g, mtype, n, rng):
    gl = gen_land(g, mtype, rng)
    if gl is None: return dict(fail="land")
    land, mountain, lab, comps, attempts = gl
    passable = land & ~mountain
    W, H = g.W, g.H
    order = sorted(range(len(comps)), key=lambda c: -len(comps[c]))
    A = order[0]; B = order[1] if len(order) > 1 else None
    # landmass assignment (mapgen 3.3)
    if mtype == "Pangaea": slots = [A] * n
    else: slots = {2: [A, A], 3: [A, A, B], 4: [A, A, B, B]}[n]
    coast = np.zeros(len(land), bool)
    for i in np.nonzero(land)[0]:
        coast[i] = any(not land[m] for m in g.nb[i])
    rowok = (g.row >= int(0.15 * H)) & (g.row < H - int(0.15 * H))
    cands = {}
    for L in set(slots):
        pool = [i for i in comps[L] if passable[i] and rowok[i]]
        rng.shuffle(pool)
        good = []
        for i in pool:
            if len(good) >= 40: break
            if any(g.d(i, j) < 3 for j in good): continue
            reach = bfs(g, [i], passable, 6)
            if (reach <= 6).sum() < 60: continue
            good.append(i)
        cands[L] = good
    D = 12 if mtype == "Pangaea" else 11
    allc = sorted(set(i for L in cands for i in cands[L]))
    dcache = {i: bfs(g, [i], passable, 10) for i in allc}
    if mtype == "Pangaea" or n == 2:
        combos = itertools.combinations(cands[A], n)
    else:
        a_pairs = list(itertools.combinations(cands[A], 2))
        b_sets = list(itertools.combinations(cands.get(B, []), n - 2))
        combos = (p + b for p in a_pairs for b in b_sets)
    scored = []
    for count, c in enumerate(combos):
        if count > 60000: break
        scored.append((min(g.d(a, b) for a, b in itertools.combinations(c, 2)), c))
    if not scored: return dict(fail="no candidates")
    bestmin_all = max(m for m, _ in scored)
    target = D if bestmin_all >= D else max(9, bestmin_all)
    keep = [c for m, c in scored if m >= target] or [max(scored)[1]]
    rng.shuffle(keep)
    def ratio_of(c):
        dm = np.vstack([dcache[i] for i in c]); owner = np.argmin(dm, axis=0); within = dm.min(axis=0) <= 10
        sh = [int(((owner == k) & within & passable).sum()) for k in range(len(c))]
        return max(sh) / max(1, min(sh))
    evals = [(ratio_of(c), -min(g.d(a, b) for a, b in itertools.combinations(c, 2)), c) for c in keep[:400]]
    ratio, negmin, best = min(evals)
    starts = list(best); bestmin = -negmin
    relaxed = bestmin < D
    # expansion room: greedy pack sites spacing 4 inside each start's share (whole landmass, no 10-step cap)
    dm_all = np.vstack([bfs(g, [s_], passable) for s_ in starts]); own_all = np.argmin(dm_all, axis=0)
    sites = []
    for k, s_ in enumerate(starts):
        chosen = [s_]
        tiles = [i for i in np.nonzero(passable & (own_all == k) & (dm_all.min(axis=0) < 10**6))[0]]
        tiles.sort(key=lambda i: dm_all[k][i])
        for i in tiles:
            if all(g.d(i, j) >= 4 for j in chosen):
                near = g.dist(i) <= 2
                if (near & passable).sum() >= 8: chosen.append(i)
        sites.append(len(chosen))
    # city-states
    ncs = CS_BY_CIVS[n]
    css = []
    need_B = math.ceil(ncs / 2) if (mtype == "Continents" and n == 2) else 0
    dstart = np.vstack([g.dist(s_) for s_ in starts]).min(axis=0)
    def cs_ok(i, mind_major=7, mind_cs=6):
        return passable[i] and rowok[i] and dstart[i] >= mind_major and all(g.d(i, j) >= mind_cs for j in css)
    pools = []
    if need_B and B is not None:
        pools.append((comps[B], need_B))
    pools.append((list(np.nonzero(passable)[0]), ncs - len(css) - need_B))
    for pool, k in pools:
        for _ in range(k):
            cand = [i for i in pool if cs_ok(i)]
            if not cand: break
            # maximise distance to starts and other city-states (mapgen: gaps that maximise distance)
            def key(i):
                dd = dstart[i] if not css else min(dstart[i], min(g.d(i, j) for j in css))
                return dd + rng.random()
            css.append(max(cand, key=key))
    cs_placed = len(css)
    # natural wonders
    nnw = n + 1; nws = []; nw_relax = 0; fair_viol = 0
    dcs = np.vstack([g.dist(c) for c in css]).min(axis=0) if css else np.full(len(land), 99)
    for _ in range(nnw):
        placed = False
        for spacing in (8, 6):
            cand = [i for i in np.nonzero(land)[0] if dstart[i] >= 5 and dcs[i] >= 3 and all(g.d(i, j) >= spacing for j in nws)
                    and sum(passable[m] for m in g.nb[i]) >= 3]
            if not cand: continue
            fair = [i for i in cand if (lambda ds: ds[1] - ds[0] <= 4)(sorted(g.d(i, s_) for s_ in starts)[:2])]
            pick = rng.choice(fair) if fair else rng.choice(cand)
            if not fair: fair_viol += 1
            if spacing == 6: nw_relax += 1
            nws.append(pick); placed = True; break
        if not placed: break
    # villages
    nland = int(land.sum()); nvil = round(nland * 0.02); vils = []
    for s_ in starts:
        ds = g.dist(s_)
        cand = [i for i in np.nonzero(passable & (ds >= 3) & (ds <= 6))[0] if all(g.d(i, j) >= 3 for j in vils) and i not in css]
        if cand: vils.append(rng.choice(cand))
    rest = [i for i in np.nonzero(passable & (dstart >= 3))[0] if i not in css and i not in nws]
    rng.shuffle(rest)
    for i in rest:
        if len(vils) >= nvil: break
        if all(g.d(i, j) >= 3 for j in vils): vils.append(i)
    # barbarian camps: early (each major has capital + 1 city, city-states) and mid (all expansion sites settled)
    def camp_capacity(cities, mind_city=5, mind_camp=6):
        dc = np.vstack([g.dist(c) for c in cities]).min(axis=0)
        cand = [i for i in np.nonzero(passable & (dc >= mind_city))[0] if i not in nws and i not in vils]
        rng.shuffle(cand); camps = []
        for i in cand:
            if all(g.d(i, j) >= mind_camp for j in camps): camps.append(i)
        unseen = int((passable & (dc > 3)).sum())
        near = [min(g.d(c, s_) for s_ in starts) for c in camps]
        return len(camps), unseen, near
    second = []
    for k, s_ in enumerate(starts):
        cand = [i for i in np.nonzero(passable & (own_all == k))[0] if 4 <= g.d(i, s_) <= 6]
        if cand: second.append(rng.choice(cand))
    early_cities = starts + second + css
    cap_e, unseen_e, near_e = camp_capacity(early_cities)
    # mid game: pack sites everywhere reachable by majors (spacing 4) to approximate a settled map
    settled = list(starts) + css
    for i in sorted(np.nonzero(passable)[0], key=lambda i: dstart[i]):
        if dstart[i] <= 12 and all(g.d(i, j) >= 4 for j in settled): settled.append(i)
    cap_m, unseen_m, near_m = camp_capacity(settled)
    return dict(attempts=attempts, land=nland, minstart=bestmin, relaxed=relaxed, ratio=ratio, sites=sites,
                cs=cs_placed, ncs=ncs, nw=len(nws), nnw=nnw, nw_relax=nw_relax, fair_viol=fair_viol, vil=len(vils), nvil=nvil,
                camp_e=cap_e, unseen_e=unseen_e, near_e=near_e, camp_m=cap_m, unseen_m=unseen_m)

def main():
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    print("| Size, type, civs | Land tiles | Land attempts | Start spacing met (D=12 P / 11 C) | Min start distance (median) | Land-share max/min (median; pass <=1.30) | Expansion sites per major: median min (pass >=5) | City-states placed / wanted | Natural wonders placed (at 8 / needed 6 / missing) | NW fairness misses | Villages placed / wanted | Barbarian camp room, early (median) | Camps within 6 of a capital early (median) | Camp room once settled (median) | Camp cap: world-systems / ai.md |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
    for size, (W, H, civs) in SIZES.items():
        g = Grid(W, H)
        for mtype in ("Continents", "Pangaea"):
            for n in civs:
                rng = np.random.default_rng(1000 + n); prng = random.Random(7 + n)
                res = []
                for k in range(N):
                    r = place(g, mtype, n, prng if False else _Rng(rng, prng))
                    res.append(r)
                ok = [r for r in res if "fail" not in r]
                if not ok:
                    print(f"| {size} {mtype} {n} | all failed |"); continue
                med = lambda xs: float(np.median(xs))
                land = med([r["land"] for r in ok])
                ws_cap = min(12, max(2, round(land / 100))); ai_cap = max(1, land // 120)
                print(f"| {size} {W}x{H} {mtype} {n} | {land:.0f} | {med([r['attempts'] for r in ok]):.0f} (fail {len(res)-len(ok)}) | "
                      f"{100*sum(not r['relaxed'] for r in ok)/len(ok):.0f}% | {med([r['minstart'] for r in ok]):.0f} | "
                      f"{med([r['ratio'] for r in ok]):.2f} ({100*sum(r['ratio']<=1.30 for r in ok)/len(ok):.0f}% pass) | "
                      f"{med([min(r['sites']) for r in ok]):.0f} ({100*sum(min(r['sites'])>=5 for r in ok)/len(ok):.0f}% pass) | "
                      f"{med([r['cs'] for r in ok]):.0f} / {ok[0]['ncs']} ({100*sum(r['cs']==r['ncs'] for r in ok)/len(ok):.0f}% full) | "
                      f"{100*sum(r['nw']==r['nnw'] and r['nw_relax']==0 for r in ok)/len(ok):.0f}% / {100*sum(r['nw_relax']>0 and r['nw']==r['nnw'] for r in ok)/len(ok):.0f}% / {100*sum(r['nw']<r['nnw'] for r in ok)/len(ok):.0f}% (want {ok[0]['nnw']}) | "
                      f"{sum(r['fair_viol'] for r in ok)/len(ok):.1f} per map | "
                      f"{med([r['vil'] for r in ok]):.0f} / {ok[0]['nvil']} | {med([r['camp_e'] for r in ok]):.0f} | "
                      f"{med([sum(1 for x in r['near_e'] if x <= 6) for r in ok]):.0f} | {med([r['camp_m'] for r in ok]):.0f} | {ws_cap} / {ai_cap} |")

class _Rng:
    """numpy generator for noise, Python Random for choices."""
    def __init__(s, nrng, prng): s.n, s.p = nrng, prng
    def random(s, shape=None): return s.n.random(shape) if shape is not None else s.p.random()
    def shuffle(s, x): s.p.shuffle(x)
    def choice(s, x): return s.p.choice(x)

if __name__ == "__main__":
    main()
