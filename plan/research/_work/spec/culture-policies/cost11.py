# POL-200 exact integer cost at POLICY_COST_MULT = A (tenths), ARCH-590 POW15_X1000 = round(1000 n^1.5)
from decimal import Decimal, ROUND_HALF_UP
P = [int((Decimal(n) ** Decimal("1.5") * 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP)) for n in range(101)]
def rhu(a, b): return (2 * a + b) // (2 * b)
def cost(k, n, A=11, m=50, B=20):
    base = B * 10000 + A * 10 * P[k]
    return 5 * 10 * rhu(base * (1000 + m * (n - 1)), 5 * 10 * 1000000)
def parts(k, n, A=11, m=50, B=20):
    b = B * 10; a = A * P[k] // 100; c = (b + a) * m * (n - 1) // 1000
    t = cost(k, n, A, m, B)
    return t, b, a, c, t - b - a - c
def flt(k, n, A=11, m=0.05):
    v = (20 + A * k ** 1.5) * (1 + m * (n - 1))
    return 5 * int(v / 5 + 0.5)
import sys
A = int(sys.argv[1]) if len(sys.argv) > 1 else 11
bad = [(k, n) for k in range(30) for n in range(1, 21) if cost(k, n, A) // 10 != flt(k, n, A)]
print("float mismatches", len(bad), bad[:5])
ks = (0, 1, 2, 4, 9, 14, 19, 24, 29)
for n in (1, 4, 6, 8, 12):
    print("n=%2d" % n, [cost(k, n, A) // 10 for k in ks], "sum1-20", sum(cost(k, n, A) for k in range(20)) // 10)
for n in (6, 8, 12):
    print("rep sum20 n=%d" % n, sum(cost(k, n, A, 25) for k in range(20)) // 10)
print("t2 k4 n6", parts(4, 6, A))
print("t3 k9 n6", parts(9, 6, A))
print("t4 k9 n8 rep", parts(9, 8, A, 25), "norep", cost(9, 8, A))
print("k1 n2", cost(1, 2, A), "k2 n2", cost(2, 2, A), "k1 n1", cost(1, 1, A), "k2 n1", cost(2, 1, A))
print("k15 n1", cost(15, 1, A), "k1 n3", cost(1, 3, A), "k1 n4", cost(1, 4, A))
print("k18 n6", cost(18, 6, A), "k19 n6", cost(19, 6, A), "k17 n6", cost(17, 6, A))
print("P[9]", P[9], "P[4]", P[4])
print("tooltip k9 n6:", parts(9, 6, A))
