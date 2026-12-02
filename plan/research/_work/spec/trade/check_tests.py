# Scratch check of trade.md test-scenario numbers (TRADE-510/520/600/650/720).
def shuttle(costs, rounds, pts=4):
    # costs[i] = points to enter tile i (tile 0 = origin, cost unused)
    pos, d = 0, 1; out = []; entered_all = []
    last = len(costs) - 1
    for _ in range(rounds):
        p = pts; entered = []
        while True:
            nxt = pos + d
            if p < costs[nxt]: break
            p -= costs[nxt]; pos = nxt; entered.append(pos)
            if pos == last: d = -1
            elif pos == 0: d = 1
        out.append((pos, d)); entered_all.append(entered)
    return out, entered_all
# Test 7: O, 9 coast, D(land)
c7 = [0] + [1]*9 + [2]
print("T7", shuttle(c7, 3)[0], "cost", sum(c7))
# Test 8: O, 5 land, D(land)
c8 = [0] + [2]*6
r, e = shuttle(c8, 4); print("T8", r, e)
# Test 6 legs
print("T6 direct", 11*2, "legs", 5*2, 6*2)
# yields
def dom(e, n_food, n_prod): b = 1 if e >= 3 else 0; return 1+n_food+b, 1+n_prod+b
def intl(e, hub, harb, water, posts): return 3+3*hub+3*harb+(2 if water else 0)+posts+e
print("T3", dom(2,2,1), dom(3,2,1))
print("T4", intl(1,1,1,True,2))
print("T5", intl(0,0,0,False,0)+2)
print("max intl", intl(5,1,1,True,2))
print("plunder", [50*(1+e//2) for e in range(6)])
T=30; print("post turn", [t for t in range(T,T+15) if t-T+1>=10][0], "unlock", T+10)
print("cost/price", 30+10*1, 4*(30+10*1))
