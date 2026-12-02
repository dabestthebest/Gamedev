def followers(pop, pr):
    keys = sorted(pr, key=lambda k: (k != 'none', k))
    total = sum(pr.values())
    if total == 0:
        return {k: (pop if k == 'none' else 0) for k in keys}
    f = {k: pop * pr[k] // total for k in keys}
    left = pop - sum(f.values())
    order = sorted(keys, key=lambda k: (-((pop * pr[k]) % total), -pr[k], keys.index(k)))
    for k in order[:left]:
        f[k] += 1
    return f

def majority(pop, f):
    for k, v in f.items():
        if k != 'none' and 2 * v > pop:
            return k
    return None

def rise(pop, pr, to):
    while pop < to:
        m = majority(pop, followers(pop, pr))
        pr[m or 'none'] += 100
        pop += 1
    return pop, pr, followers(pop, pr), majority(pop, followers(pop, pr))

print(rise(4, {'none': 150, 'buddhism': 450}, 5))
print(rise(4, {'none': 150, 'buddhism': 450}, 6))
print(followers(3, {'none': 50, 'R': 150, 'S': 100}), followers(2, {'none': 50, 'R': 150, 'S': 100}))
