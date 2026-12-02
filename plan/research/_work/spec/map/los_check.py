"""Checks map.md tests 5-7 against MAP-930 (scratch)."""
DIRS = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]
def ax(row, col): return (col - (row - (row & 1)) // 2, row)
def dist(a, b):
    dq, dr = b[0] - a[0], b[1] - a[1]; return (abs(dq) + abs(dq + dr) + abs(dr)) // 2
def visible(viewer, hv, R, h, tiles):
    vis = {viewer}
    for d in range(1, R + 2):
        ring = [t for t in tiles if dist(viewer, t) == d]
        add = []
        for c in ring:
            nbs = [(c[0] + dq, c[1] + dr) for dq, dr in DIRS]
            inner = [b for b in nbs if b in vis and dist(viewer, b) == d - 1]
            if d == 1: add.append(c); continue
            if d <= R:
                if any(h(b) <= hv or h(c) > h(b) for b in inner): add.append(c)
            else:
                if any(h(c) > h(b) and h(c) > hv for b in inner): add.append(c)
        vis |= set(add)
    return vis
tiles = [ax(r, c) for r in range(-3, 6) for c in range(-3, 8)]
U = ax(1, 1)
def H(over):
    return lambda t: over.get(t, 0)
# test 5
v = visible(U, 0, 2, H({ax(1, 2): 1}), tiles)
print("t5 W visible", ax(1, 2) in v, "| (1,3) hidden", ax(1, 3) not in v, "| (0,3) visible", ax(0, 3) in v)
v = visible(U, 0, 2, H({ax(1, 2): 1, ax(1, 3): 2}), tiles)
print("t5 mountain at (1,3) visible", ax(1, 3) in v)
# test 6
v = visible(U, 1, 2, H({ax(1, 2): 1}), tiles); print("t6 hills viewer sees (1,3)", ax(1, 3) in v)
v = visible(U, 1, 2, H({ax(1, 2): 2}), tiles); print("t6 wooded hill blocks (1,3)", ax(1, 3) not in v)
v = visible(U, 1, 2, H({ax(1, 2): 2, ax(1, 3): 2}), tiles); print("t6 mountain behind wooded hill hidden", ax(1, 3) not in v)
# test 7
v = visible(U, 0, 2, H({ax(1, 4): 2}), tiles)
print("t7 mountain (1,4) visible", ax(1, 4) in v, "| flat (0,4) hidden", ax(0, 4) not in v, "| dist", dist(U, ax(1, 4)), dist(U, ax(0, 4)))
