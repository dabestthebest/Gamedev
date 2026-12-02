# Scratch re-check of trade.md v3 test numbers.
def shuttle(costs, rounds, pts=4, blocked=set(), start=(0, 1)):
    pos, d = start; out = []
    last = len(costs) - 1
    for _ in range(rounds):
        p = pts; entered = []
        while True:
            nxt = pos + d
            if nxt in blocked or p < costs[nxt]: break
            p -= costs[nxt]; pos = nxt; entered.append(pos)
            if pos == last: d = -1
            elif pos == 0: d = 1
        out.append((pos, d, entered))
    return out
c8 = [0] + [2]*6
print("T8 ", shuttle(c8, 4))
print("T15", shuttle(c8, 2, blocked={3}))
c7 = [0] + [1]*9 + [2]
print("T7 ", [(p, d) for p, d, _ in shuttle(c7, 3)], "cost", sum(c7))
# T6/T16 legs: relays at 0 and 5, D at 11, land 2 per tile
def legs(relays, D, step=2):
    pts = sorted(relays) + [D]
    return [(b - a) * step for a, b in zip(pts, pts[1:])]
print("T6 no post", legs([0], 11), "with post", legs([0, 5], 11))
print("T16 before", legs([0, 5], 11), "gold", 3 + 1 + 0, "after raze", legs([0], 11), "gold", 3)
print("T17 Antium->Rome", legs([6], 0 + 0) if False else 6 * 2)
def intl(e, hub, harb, water, posts): return 3 + 3*hub + 3*harb + (2 if water else 0) + posts + e
print("T4", intl(1, 1, 1, True, 2), "+sci+cul", intl(1, 1, 1, True, 2) + 2)
print("T5", intl(0, 0, 0, False, 0) + 2)
print("plunder Medieval", 50 * (1 + 2 // 2))
print("T2 cost", 30 + 10 * 1, "price", 4 * (30 + 10 * 1))
print("T20 alliance points", 1 + 0.5)
