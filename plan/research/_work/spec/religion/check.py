# Scratch check of religion.md test numbers (integer rules as specified).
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
    # larger remainder, then larger pressure, then canonical order (none first)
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
# Passive conversion: H (Holy City, Holy Site) 6 tiles from A (pop 3, none 300)
for label, per in (('plain', 32), ('scripture25', pct(32, 125)), ('scripture50', pct(32, 150))):
    p = {'none': 300, 'R': 0}
    for n in range(1, 20):
        p['R'] += per
        f = followers(3, p)
        if majority(3, f):
            print(label, 'per', per, 'converts after', n, f); break
# Founding: pop 4 none 400 ; pop 5 none 300 R1 500
p = {'none': 400}; p['R'] = 3 * sum(p.values()); print('found1', followers(4, p))
p = {'none': 300, 'R1': 500}; p['R2'] = 3 * sum(p.values()); print('found2', p, followers(5, p))
# Missionary: pop 8 none 800, two spreads strength 100
p = {'none': 800}
for i in range(2):
    for k in list(p):
        if k != 'R': p[k] -= pct(p[k], 25)
    p['R'] = p.get('R', 0) + 400
    f = followers(8, p); print('spread', i + 1, p, f, majority(8, f))
# Inquisition: pop 6 none 200 RA 600 RB 1000, keep RA
p = {'none': 200, 'RA': 600, 'RB': 1000}; f = followers(6, p); print('inq before', f, majority(6, f))
p['RB'] = pct(p['RB'], 25); f = followers(6, p); print('inq after', p, f, majority(6, f))
# Missionary prices
for e in range(6):
    base = 120 + 30 * max(0, e - 1)
    print('era', e, base, pct(base * 10, 75) // 10, pct(base * 10, 30) // 10)
# Growth: pop 4 R majority
p = {'none': 150, 'R': 450}; print('pre', followers(4, p)); p['R'] += 100; print('grow', followers(5, p))
# Contested: rival missionary into own city inside network: pop 8, R 2400 none 200, R2 spreads twice
p = {'none': 200, 'R': 2400}
for i in range(2):
    for k in list(p):
        if k != 'R2': p[k] -= pct(p[k], 25)
    p['R2'] = p.get('R2', 0) + 400
    print('rival spread', i + 1, p, followers(8, p), majority(8, followers(8, p)))
