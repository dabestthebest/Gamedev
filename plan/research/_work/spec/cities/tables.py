import math
def pow15_x1000(n): return round(1000 * n ** 1.5)
def rhu(a, b): return (2*a + b) // (2*b)
def food_to_grow(n):
    x1000 = 1000*(15 + 8*(n-1)) + pow15_x1000(n-1)
    return rhu(80 * x1000, 100000)
print("food to grow:", [(n, food_to_grow(n)) for n in range(1, 31)])
cum = 0
for n in range(1, 31):
    cum += food_to_grow(n)
print("cumulative to reach 15:", sum(food_to_grow(n) for n in range(1,15)))
def round5T10(x):  # x in tenths -> nearest multiple of 50, halves up
    return ((2*x + 50) // 100) * 50
def tile_price(d, t, e):
    x = (20*(d-1) + 5*t) * (100 + 10*e)
    return round5T10(x // 10) // 10
print("tile price d,t,e:")
for e in range(6):
    print(e, [tile_price(d, t, e) for d in (2,3,4) for t in (0, 6, 12)])
print(tile_price(3,6,1), tile_price(4,0,0), tile_price(2,10,3), tile_price(2,0,0), tile_price(4,20,5))
print("city upkeep", [(n, n*(n-1)//2) for n in range(1, 13)])
eras = [100, 140, 175, 210, 250, 250]
for base in (2, 4, 6, 8, 10):
    print("ww", base, [rhu(base*p, 100) for p in eras])
print("culture tile cost t:", [(t, 8 + 4*t) for t in range(0, 31)])
print("ring2 total", sum(8+4*t for t in range(12)), "ring3 next", sum(8+4*t for t in range(12, 30)))
def settler(k): return 65 + 25*k
print("settlers", [settler(k) for k in range(8)])
# purchase examples
def gold_price(rem_t10, pct=0):
    base = 4 * (-(-rem_t10 // 10))
    return base * (100 + pct) // 100
print("warrior rem 22.5:", gold_price(225), gold_price(225, -20), 2*(-(-225//10)))
print("settler 90 rem 90:", gold_price(900))
print("amenity need", [(p, max(0, -(-p//2) - 1)) for p in range(1, 21)])
