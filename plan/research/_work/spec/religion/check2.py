# Scratch check of numbers changed in the religion.md revision.
def followers(pop, pressure):
    keys = sorted(pressure, key=lambda k: (k != 'none', k))
    total = sum(pressure.values())
    if total == 0:
        return {'none': pop}
    out, rems = {}, []
    for k in keys:
        out[k] = pop * pressure[k] // total
        rems.append(((pop * pressure[k]) % total, pressure[k], k))
    left = pop - sum(out.values())
    order = sorted(rems, key=lambda r: (-r[0], -r[1], keys.index(r[2])))
    for r in order[:left]:
        out[r[2]] += 1
    return out
def majority(pop, f):
    for k, v in f.items():
        if k != 'none' and 2 * v > pop:
            return k
    return None
pct = lambda x, p: x * p // 100
# Test 18: population fall removes the majority
p = {'none': 50, 'R': 150, 'S': 100}
for pop in (3, 2):
    f = followers(pop, p); print('fall pop', pop, f, majority(pop, f))
# Table 3.5 floor row and test 19
FLOOR = -50
def price(era, d):
    base = 120 + 30 * max(0, era - 1)
    p = max(FLOOR, d)
    return max(1, base * (100 + p) // 100)
print('base   ', [price(e, 0) for e in range(6)])
print('holy   ', [price(e, -25) for e in range(6)])
print('floor  ', [price(e, -70) for e in range(6)])
print('test19 classical d=-70 ->', price(1, -70), ' d=-45 ->', price(1, -45))
# Prophet tests (GP-130: 12.2 adds or converts, 12.3 claims)
def cost(claimed): return 20 if claimed == 0 else 30 + 15 * claimed
# test 2
a = 18 + 3; c = cost(0); a -= c; print('t2 keeps', a, 'next cost', cost(1), 'next step faith', a + 3)
# test 3
A, B = 44 + 3, 44 + 2; c = cost(1); A -= c
print('t3 A keeps', A, 'B keeps', B, 'next step faith A', A + 3, 'B', B + 2)
# test 15
print('t15 next step faith', 30 + 2)
# test 5 and 8 re-run (unchanged numbers)
for label, per in (('plain', 32), ('s25', pct(32, 125)), ('s50', pct(32, 150))):
    p = {'none': 300, 'R': 0}
    for n in range(1, 20):
        p['R'] += per
        f = followers(3, p)
        if majority(3, f):
            print('t5', label, per, 'converts after', n); break
p = {'none': 800}
for i in range(2):
    for k in list(p):
        if k != 'R': p[k] -= pct(p[k], 25)
    p['R'] = p.get('R', 0) + 400
    f = followers(8, p); print('t8 spread', i + 1, p, f, majority(8, f))
