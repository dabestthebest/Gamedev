"""Integer value noise exactly as map.md MAP-145 specifies (scratch reference implementation, numpy uint32)."""
import numpy as np

M32 = 0xFFFFFFFF


def fmix32(h):
    h = np.asarray(h, dtype=np.uint64) & M32
    h ^= h >> np.uint64(16)
    h = (h * np.uint64(0x85EBCA6B)) & M32
    h ^= h >> np.uint64(13)
    h = (h * np.uint64(0xC2B2AE35)) & M32
    h ^= h >> np.uint64(16)
    return h & M32


def imul(a, c):
    return (np.asarray(a, dtype=np.uint64) * np.uint64(c)) & M32


def hash32(seed, i, gx, gy):
    s0, s1, s2, s3 = (np.uint64(int(w) & M32) for w in seed)
    h = fmix32(s0 ^ imul(gx, 0x9E3779B1))
    h = fmix32(h ^ s1 ^ imul(gy, 0x85EBCA77))
    h = fmix32(h ^ s2 ^ imul(np.full_like(np.asarray(gx, dtype=np.uint64), i + 1), 0xC2B2AE3D))
    return fmix32(h ^ s3)


def lattice(seed, i, gx, gy):
    return (hash32(seed, i, gx, gy) >> np.uint64(16)).astype(np.int64)


def smooth(f):
    f = np.asarray(f, dtype=np.int64)
    return (f * f * (3072 - 2 * f)) // 1048576


def fbm(seed, x, y, octaves, wl):
    x = np.asarray(x, dtype=np.int64); y = np.asarray(y, dtype=np.int64)
    total = np.zeros(x.shape, dtype=np.int64)
    for i in range(octaves):
        cell = max(1, wl >> i)
        gx = x // cell; fx = (1024 * (x - gx * cell)) // cell
        gy = y // cell; fy = (1024 * (y - gy * cell)) // cell
        sx = smooth(fx); sy = smooth(fy)
        gxu = gx.astype(np.uint64); gyu = gy.astype(np.uint64)
        v00 = lattice(seed, i, gxu, gyu); v10 = lattice(seed, i, gxu + np.uint64(1), gyu)
        v01 = lattice(seed, i, gxu, gyu + np.uint64(1)); v11 = lattice(seed, i, gxu + np.uint64(1), gyu + np.uint64(1))
        top = v00 * (1024 - sx) + v10 * sx
        bot = v01 * (1024 - sx) + v11 * sx
        val = (top * (1024 - sy) + bot * sy) // 1048576
        total += val * (1 << (octaves - 1 - i))
    return total


def field_pm(seed, cols, rows, octaves, wl_tiles, mask):
    """Noise field in permille, normalised over the tiles in mask (MAP-140). Returns array; tiles outside mask = -1."""
    x = 8 * cols + 4 * (rows & 1); y = 7 * rows
    v = fbm(seed, x, y, octaves, 8 * wl_tiles)
    out = np.full(len(cols), -1, dtype=np.int64)
    vm = v[mask]
    lo, hi = int(vm.min()), int(vm.max())
    if hi == lo:
        out[mask] = 0
    else:
        out[mask] = (1000 * (vm - lo)) // (hi - lo)
    return out


if __name__ == "__main__":
    seed = [1, 2, 3, 4]
    print("hash32([1,2,3,4], i=0, gx=5, gy=7) =", int(hash32(seed, 0, np.uint64(5), np.uint64(7))))
    print("lattice =", int(lattice(seed, 0, np.uint64(5), np.uint64(7))))
    print("s(0), s(256), s(512), s(1024) =", [int(smooth(f)) for f in (0, 256, 512, 1024)])
    for (x, y, o, wl) in ((0, 0, 1, 64), (20, 13, 1, 64), (100, 77, 4, 64), (333, 210, 6, 152)):
        print(f"fbm(seed, x={x}, y={y}, octaves={o}, wl={wl}) =", int(fbm(seed, np.array([x]), np.array([y]), o, wl)[0]))
    # smoothness check: neighbouring tiles of a 4-octave field
    W, H = 44, 26
    rows = np.repeat(np.arange(H), W); cols = np.tile(np.arange(W), H)
    f = field_pm(seed, cols, rows, 4, 8, np.ones(W * H, bool))
    print("relief-like field min/max/mean:", f.min(), f.max(), round(f.mean()))
    d = np.abs(f.reshape(H, W)[:, 1:] - f.reshape(H, W)[:, :-1])
    print("mean |east-west neighbour diff| permille:", round(d.mean(), 1))
