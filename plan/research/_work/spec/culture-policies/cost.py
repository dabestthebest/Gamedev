# Policy cost per canonical ruling A12, integer implementation as specified in POL-210
P = [round(1000 * n ** 1.5) for n in range(0, 101)]  # POW15_X1000

def cost10(k, n, permille=50):
    raw = (200000 + 100 * P[k]) * (1000 + permille * (n - 1))  # tenths x 1e6
    unit = 50 * 1000000  # 50 tenths = 5 culture
    q = (2 * raw + unit) // (2 * unit)  # roundHalfUp
    return 50 * q

def exact(k, n, m=0.05):
    v = (20 + 10 * k ** 1.5) * (1 + m * (n - 1))
    return 5 * int(v / 5 + 0.5)

print("P[0..30]", P[:31])
for n in (1, 2, 4, 6, 8, 12):
    row = [cost10(k, n) // 10 for k in range(30)]
    print("n=%d" % n, row, "sum20=", sum(row[:20]), "sum30=", sum(row))
# mismatch check vs float
bad = [(k, n) for k in range(30) for n in range(1, 21) if cost10(k, n) // 10 != exact(k, n)]
print("mismatches", bad[:10], len(bad))
print("rep n=8 k=9", cost10(9, 8, 25) // 10, "no rep", cost10(9, 8) // 10)
for n in (6, 8, 12):
    print("rep sum20 n=%d" % n, sum(cost10(k, n, 25) // 10 for k in range(20)))
print("k=19,n=6", cost10(19, 6) // 10, "k=17 n=6", cost10(17, 6) // 10)
print("k=0..5 n=1", [cost10(k, 1) // 10 for k in range(6)])
print("k=6 n=3", cost10(6, 3)//10, "k=7 n=3", cost10(7,3)//10)
print("k=12 n=5", cost10(12,5)//10, "k=12 n=6", cost10(12,6)//10)
print("k=20 n=7", cost10(20,7)//10, "k=1 n=2", cost10(1,2)//10, "k=2,n=2", cost10(2,2)//10)
print("k=3 n=2", cost10(3,2)//10, "k=3 n=3", cost10(3,3)//10)
