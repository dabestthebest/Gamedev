import importlib.util
spec = importlib.util.spec_from_file_location("c", __file__.replace("halves.py", "cost11.py"))
import sys; sys.argv = ["x", "11"]
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
for A in (10, 11):
    print("A", A)
    for m in (50, 25):
        for n in range(1, 13):
            for k in range(0, 30):
                base = 200000 + A * 10 * c.P[k]
                num = base * (1000 + m * (n - 1)); unit = 50 * 1000000
                if num % unit == unit // 2:
                    print("  half: k=%d n=%d m=%d value=%s -> %d parts %s" % (k, n, m, num / 1e7, c.cost(k, n, A, m) // 10, c.parts(k, n, A, m)))
    # mismatches vs real arithmetic over a wide range
    bad = [(k, n) for k in range(0, 31) for n in range(1, 31) if c.cost(k, n, A) // 10 != c.flt(k, n, A)]
    print("  real-vs-integer mismatches k<=30, n<=30:", bad)
