# Scratch: agemodel.py with adjustable later-era dark/golden bases (not part of the repo).
import random
def run(dark_base=7, gold_base=16, golden_ded_pct=100, n=20000, seed=1, sb_mu=11.5, sb_sd=3.5):
    rnd = random.Random(seed)
    counts, trans = {}, {}
    for _ in range(n):
        s = max(0, rnd.gauss(16, 3)); dark, gold = 11, 23
        age = 'dark' if s < dark else ('golden' if s >= gold else 'normal')
        carry = min(5, (int(s - gold) * 50) // 100) if s >= gold else 0
        seq = [age]
        for c in [4, 5, 6, 7]:
            sh = 4 if age in ('golden', 'heroic') else (-4 if age == 'dark' else 0)
            dark, gold = dark_base + c + sh, gold_base + c + sh
            ded = rnd.randint(3, 10)
            if age in ('golden', 'heroic'):
                ded = ded * golden_ded_pct // 100 * (2 if age == 'heroic' else 1)
            s = int(max(2, rnd.gauss(sb_mu, sb_sd))) + ded + carry
            prev = age
            age = 'dark' if s < dark else ('heroic' if (s >= gold and prev == 'dark') else ('golden' if s >= gold else 'normal'))
            carry = min(5, ((s - gold) * 50) // 100) if s >= gold else 0
            seq.append(age); trans[(prev, age)] = trans.get((prev, age), 0) + 1
        for a in seq[1:]: counts[a] = counts.get(a, 0) + 1
    tot = sum(counts.values())
    out = {k: round(100 * v / tot) for k, v in sorted(counts.items())}
    g = {a: trans.get(('golden', a), 0) for a in ('normal', 'golden', 'dark', 'heroic')}; gt = sum(g.values()) or 1
    return out, {k: round(100 * v / gt) for k, v in g.items()}
for args in [dict(golden_ded_pct=0), dict(), dict(dark_base=8), dict(dark_base=9), dict(dark_base=8, gold_base=17)]:
    print(args, *run(**args))
