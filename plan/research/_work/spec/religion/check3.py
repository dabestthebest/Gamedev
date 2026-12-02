# REL-595 test 21 check: pressure parts, totals after one step, arrow widths
BASE, HSM, HCM, SELF, ROUTE = 8, 2, 2, 40, 8
def floor_div(a, b): return a // b
s_h = 50  # Scripture + Printing Press
part_h = floor_div(BASE * HSM * HCM * (100 + s_h), 100)
part_route = floor_div(ROUTE * (100 + 0), 100)
print("A buddhism part from H:", part_h, " A islam route part from Y:", part_route)
def width(a, buckets=(10, 25, 50), px=(2, 4, 6, 8)):
    i = sum(1 for b in buckets if a >= b)
    return px[i]
print("arrow widths:", width(part_h), width(part_route))
# followers after one step for A pop 3
p = {"none": 300, "religion.buddhism": part_h, "religion.islam": part_route}
pop = 3; tot = sum(p.values())
base = {k: pop * v // tot for k, v in p.items()}
rem = {k: (pop * v) % tot for k, v in p.items()}
left = pop - sum(base.values())
order = sorted(p, key=lambda k: (-rem[k], -p[k], 0 if k == "none" else 1, k))
for k in order[:left]: base[k] += 1
print("after step:", p, "followers", base)
