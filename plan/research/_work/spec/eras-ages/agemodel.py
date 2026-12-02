# Rough Markov model of age outcomes under the canonical thresholds (scratch, not part of the repo).
import random, sys
def run(shift_g=4, shift_d=4, carry_pct=50, carry_max=5, n=20000, seed=1, sb_mu=11.5, sb_sd=3.5, golden_ded_score=0):
    rnd = random.Random(seed)
    counts = {}
    trans = {}
    for _ in range(n):
        age = 'normal'
        # Ancient era: score ~ N(16, 3) vs 11/23
        s = max(0, rnd.gauss(16, 3))
        dark, gold = 11, 23
        prev = age
        age = 'dark' if s < dark else ('heroic' if (s >= gold and prev == 'dark') else ('golden' if s >= gold else 'normal'))
        carry = min(carry_max, (int(s - gold) * carry_pct) // 100) if s >= gold else 0
        seq = [age]
        cities = [4, 5, 6, 7]
        for e in range(4):  # Classical..Industrial scored
            c = cities[e]
            sh = shift_g if age in ('golden', 'heroic') else (-shift_d if age == 'dark' else 0)
            dark, gold = 7 + c + sh, 16 + c + sh
            sbase = max(2, rnd.gauss(sb_mu, sb_sd))
            ded = rnd.randint(3, 10)
            if age in ('golden', 'heroic'):
                ded = ded * golden_ded_score // 100
            s = int(sbase) + ded + carry
            prev = age
            age = 'dark' if s < dark else ('heroic' if (s >= gold and prev == 'dark') else ('golden' if s >= gold else 'normal'))
            carry = min(carry_max, ((s - gold) * carry_pct) // 100) if s >= gold else 0
            seq.append(age)
            trans[(prev, age)] = trans.get((prev, age), 0) + 1
        for a in seq[1:]:
            counts[a] = counts.get(a, 0) + 1
    tot = sum(counts.values())
    print({k: round(100 * v / tot) for k, v in sorted(counts.items())})
    for p in ('normal', 'golden', 'heroic', 'dark'):
        row = {a: trans.get((p, a), 0) for a in ('normal', 'golden', 'heroic', 'dark')}
        t = sum(row.values()) or 1
        print('  after', p, {k: round(100 * v / t) for k, v in row.items()})
print('canonical +4/-4, carry 50%/5:'); run()
print('golden shift 2:'); run(shift_g=2)
print('no carry:'); run(carry_pct=0)
print('golden-age dedication half score:'); run(golden_ded_score=50)
print('sb_mu 13:'); run(sb_mu=13)
