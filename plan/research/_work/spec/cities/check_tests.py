# Reference checks for cities.md tests 4, 6, 7, 16 (integer tenths)
W = dict(F=6, P=6, G=3, S=4, C=4, Fa=3)
def score(y): return sum(W[k]*y.get(k,0) for k in W)
def ysum(y): return sum(y.values())
center = dict(F=20, P=10, G=10)
tiles = {10: dict(F=0,P=40), 11: dict(F=0,P=40), 12: dict(F=0,P=30), 13: dict(F=30), 14: dict(F=20,G=10)}
UNEMP = dict(P=10)
def food_total(assigned, pop):
    return center['F'] + sum(tiles[t].get('F',0) for t in assigned) - 20*pop
def governor(pop, locked):
    assigned = list(locked)
    cands = sorted([t for t in tiles if t not in locked], key=lambda t: (-score(tiles[t]), -ysum(tiles[t]), t))
    R = pop - len(locked)
    pick = cands[:R]
    assigned += pick
    while food_total(assigned, pop) < 0:
        best = None
        for a in [x for x in assigned if x not in locked]:
            for b in [x for x in tiles if x not in assigned]:
                gain = tiles[b].get('F',0) - tiles[a].get('F',0)
                if gain <= 0: continue
                key = (-gain, score(tiles[a]) - score(tiles[b]), b, a)
                if best is None or key < best[0]: best = (key, a, b)
        if best is None: break
        _, a, b = best
        assigned[assigned.index(a)] = b
        print('  swap', a, '->', b, 'food', food_total(assigned, pop))
    return sorted(assigned), food_total(assigned, pop)
print('test6', governor(3, []))
print('test7', governor(3, [12]))
# test 16
cities = {'A': (6, 1), 'B': (5, 0), 'C': (4, 0), 'D': (3, 0), 'E': (1, 0)}
need = {c: max(0, -(-p//2) - 1) for c, (p, a) in cities.items()}
sur = {c: cities[c][1] - need[c] for c in cities}
order_id = {c: i for i, c in enumerate(cities)}
for lux in range(2):
    given = []
    for _ in range(4):
        c = min((c for c in cities if c not in given), key=lambda c: (sur[c], -cities[c][0], order_id[c]))
        given.append(c); sur[c] += 1
    print('lux', lux, given)
print('need', need, 'surplus', sur)
# test 4
S=60; g1=S*100//100; g2=g1*25//100; print('test4 g', g2, 'food', 515+g2, 'turns', -(-(620-(515+g2))//g2))
