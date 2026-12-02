"""Independent plain-int check of MAP-145 (mimics JS int32 semantics)."""
def to_i32(v):
    v &= 0xFFFFFFFF
    return v - (1 << 32) if v >= (1 << 31) else v
def imul(a, b):
    return to_i32((to_i32(a) * to_i32(b)) & 0xFFFFFFFF)
def ushr(a, n):
    return (a & 0xFFFFFFFF) >> n
def fmix32(h):
    h = to_i32(h ^ ushr(h, 16)); h = imul(h, 0x85EBCA6B)
    h = to_i32(h ^ ushr(h, 13)); h = imul(h, 0xC2B2AE35)
    h = to_i32(h ^ ushr(h, 16))
    return h & 0xFFFFFFFF
def hash32(seed, i, gx, gy):
    h = fmix32(to_i32(seed[0]) ^ imul(gx, 0x9E3779B1))
    h = fmix32(to_i32(h) ^ to_i32(seed[1]) ^ imul(gy, 0x85EBCA77))
    h = fmix32(to_i32(h) ^ to_i32(seed[2]) ^ imul(i + 1, 0xC2B2AE3D))
    return fmix32(to_i32(h) ^ to_i32(seed[3]))
def s(f): return (f * f * (3072 - 2 * f)) // 1048576
def fbm(seed, x, y, octaves, wl):
    t = 0
    for i in range(octaves):
        cell = max(1, wl >> i)
        gx = x // cell; fx = (1024 * (x - gx * cell)) // cell
        gy = y // cell; fy = (1024 * (y - gy * cell)) // cell
        L = lambda a, b: hash32(seed, i, a, b) >> 16
        sx, sy = s(fx), s(fy)
        top = L(gx, gy) * (1024 - sx) + L(gx + 1, gy) * sx
        bot = L(gx, gy + 1) * (1024 - sx) + L(gx + 1, gy + 1) * sx
        t += ((top * (1024 - sy) + bot * sy) // 1048576) << (octaves - 1 - i)
    return t
seed = [1, 2, 3, 4]
print(hash32(seed, 0, 5, 7), hash32(seed, 0, 5, 7) >> 16)
for a in ((0, 0, 1, 64), (20, 13, 1, 64), (100, 77, 4, 64), (333, 210, 6, 152)):
    print(a, fbm(seed, *a))
big = [0xDEADBEEF, 0x12345678, 0xFFFFFFFF, 0x80000000]
print("big seed", hash32(big, 3, 40, 30))
