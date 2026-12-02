// Benchmark: synthetic 80x50 game state; JSON size, stringify/parse, structuredClone, gzip; A* and Dijkstra reach on hexes.
// Run: deno run scripts/bench.ts
const W = 80, H = 50, N = W * H;

function sfc32(a: number, b: number, c: number, d: number) {
  return () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (a + b | 0) + d | 0;
    d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0;
    c = c << 21 | c >>> 11; c = c + t | 0;
    return (t >>> 0) / 4294967296;
  };
}
const rnd = sfc32(1, 2, 3, 4);
const terrains = ["grass", "plains", "desert", "tundra", "snow", "coast", "ocean"];
const features = [null, null, null, "woods", "rainforest", "marsh"];
// Plain-object tile array (the recommended save shape)
const tiles = [] as any[];
for (let i = 0; i < N; i++) {
  tiles.push({
    terrain: terrains[Math.floor(rnd() * 7)], hills: rnd() < 0.2, feature: features[Math.floor(rnd() * 6)],
    resource: rnd() < 0.1 ? "wheat" : null, improvement: rnd() < 0.1 ? "farm" : null, road: rnd() < 0.05,
    riverEdges: rnd() < 0.15 ? Math.floor(rnd() * 64) : 0, owner: rnd() < 0.4 ? Math.floor(rnd() * 8) : -1,
    city: -1, district: rnd() < 0.02 ? "campus" : null, pillaged: false, appeal: 0,
  });
}
const explored = Array.from({ length: 4 }, () => Array.from({ length: N }, () => (rnd() < 0.6 ? 1 : 0)));
const units = Array.from({ length: 250 }, (_, i) => ({ id: i, type: "warrior", owner: i % 8, tile: Math.floor(rnd() * N), hp: 100, moves: 2, xp: 0, promotions: [], order: null }));
const cities = Array.from({ length: 40 }, (_, i) => ({ id: i, name: "City" + i, owner: i % 8, tile: Math.floor(rnd() * N), pop: 8, food: 12, production: 30, queue: ["monument", "campus"], buildings: ["granary", "monument", "library"], districts: [{ type: "campus", tile: 0 }], worked: Array.from({ length: 8 }, () => Math.floor(rnd() * N)), loyalty: 100, religion: { a: 3, b: 5 } }));
const events = Array.from({ length: 2000 }, (_, i) => ({ turn: i >> 4, type: "unitMoved", unit: i % 250, from: i, to: i + 1 }));
const state = { version: 1, turn: 120, rng: [1, 2, 3, 4], map: { width: W, height: H, tiles }, explored, units, cities, events, civs: Array.from({ length: 8 }, (_, i) => ({ id: i, gold: 100, techs: Array.from({ length: 20 }, (_, j) => "tech" + j), policies: ["a", "b"] })) };

function time(label: string, f: () => unknown, reps = 20) {
  f();
  const t0 = performance.now();
  let r: unknown;
  for (let i = 0; i < reps; i++) r = f();
  const ms = (performance.now() - t0) / reps;
  console.log(`${label}: ${ms.toFixed(2)} ms`);
  return r;
}
const json = JSON.stringify(state);
console.log(`JSON size: ${(json.length / 1024).toFixed(0)} KiB`);
time("JSON.stringify", () => JSON.stringify(state));
time("JSON.parse", () => JSON.parse(json));
time("structuredClone", () => structuredClone(state));
async function gz(s: string) {
  const cs = new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(cs).arrayBuffer());
}
const t0 = performance.now();
const z = await gz(json);
console.log(`gzip: ${(z.length / 1024).toFixed(0)} KiB in ${(performance.now() - t0).toFixed(1)} ms`);

// Hex A* on odd-r rectangle with Civ VI-like costs and a binary heap.
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const cost = new Uint8Array(N);
for (let i = 0; i < N; i++) { const t = tiles[i]; cost[i] = t.terrain === "ocean" || t.terrain === "coast" ? 255 : (t.hills ? 2 : 1) + (t.feature ? 1 : 0); }
const idx = (q: number, r: number) => { const col = q + ((r - (r & 1)) >> 1); if (r < 0 || r >= H || col < 0 || col >= W) return -1; return r * W + col; };
const qOf = (i: number) => { const r = Math.floor(i / W), col = i % W; return col - ((r - (r & 1)) >> 1); };
const rOf = (i: number) => Math.floor(i / W);
const dist = (a: number, b: number) => { const dq = qOf(a) - qOf(b), dr = rOf(a) - rOf(b); return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2; };
class Heap { k: number[] = []; v: number[] = []; push(x: number, p: number) { const k = this.k, v = this.v; let i = k.length; k.push(p); v.push(x); while (i > 0) { const pa = (i - 1) >> 1; if (k[pa] <= k[i]) break;[k[pa], k[i]] = [k[i], k[pa]];[v[pa], v[i]] = [v[i], v[pa]]; i = pa; } } pop() { const k = this.k, v = this.v; const top = v[0]; const lk = k.pop()!, lv = v.pop()!; if (k.length) { k[0] = lk; v[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break;[k[m], k[i]] = [k[i], k[m]];[v[m], v[i]] = [v[i], v[m]]; i = m; } } return top; } get size() { return this.k.length; } }
// Turn-aware cost: state carries movesLeft; cost key = turns*100 + spent. MP = 2. Full-MP unit can always enter one tile.
function astar(start: number, goal: number, MP = 2) {
  const best = new Float64Array(N).fill(Infinity); const from = new Int32Array(N).fill(-1);
  const left = new Float64Array(N); best[start] = 0; left[start] = MP;
  const h = new Heap(); h.push(start, 0); let pops = 0;
  while (h.size) {
    const cur = h.pop(); pops++; if (cur === goal) break;
    const q = qOf(cur), r = rOf(cur);
    for (const [dq, dr] of DIRS) {
      const n = idx(q + dq, r + dr); if (n < 0 || cost[n] === 255) continue;
      let turns = Math.floor(best[cur] / 100), ml = left[cur]; const c = cost[n];
      if (ml < c && ml < MP) { turns++; ml = MP; } // wait for next turn unless full MP
      const nl = Math.max(0, ml - c); const key = turns * 100 + (MP - nl) + (nl === 0 ? 0 : 0);
      const k2 = nl === 0 ? (turns + 1) * 100 : key; // arriving with 0 MP means next step starts next turn
      if (k2 < best[n]) { best[n] = k2; left[n] = nl === 0 ? MP : nl; from[n] = cur; h.push(n, k2 + dist(n, goal) * 50); }
    }
  }
  return pops;
}
const land: number[] = []; for (let i = 0; i < N; i++) if (cost[i] !== 255) land.push(i);
let pairs = 0, pops = 0;
time("A* (200 random land pairs, total)", () => { pops = 0; for (let i = 0; i < 200; i++) { pops += astar(land[(i * 7919) % land.length], land[(i * 104729 + 13) % land.length]); } pairs = 200; return pops; }, 5);
console.log(`avg nodes popped per A*: ${(pops / pairs).toFixed(0)}`);
// Visibility: radius-2 line-of-sight via line drawing for 250 units
function lineHexes(a: number, b: number) { const n = dist(a, b); const out: number[] = []; const aq = qOf(a) + 1e-6, ar = rOf(a) + 1e-6, bq = qOf(b) + 1e-6, br = rOf(b) + 1e-6; for (let i = 0; i <= n; i++) { const t = n === 0 ? 0 : i / n; const fq = aq * (1 - t) + bq * t, fr = ar * (1 - t) + br * t, fs = -fq - fr; let rq = Math.round(fq), rr = Math.round(fr); const rs = Math.round(fs); const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; out.push(idx(rq, rr)); } return out; }
time("Visibility recompute, 250 units radius 3 with LOS", () => { const vis = new Uint8Array(N); let c = 0; for (const u of units) { const q0 = qOf(u.tile), r0 = rOf(u.tile); for (let dq = -3; dq <= 3; dq++) for (let dr = Math.max(-3, -dq - 3); dr <= Math.min(3, -dq + 3); dr++) { const t = idx(q0 + dq, r0 + dr); if (t < 0) continue; const line = lineHexes(u.tile, t); let ok = true; for (let k = 1; k < line.length - 1; k++) { const m = line[k]; if (m >= 0 && (tiles[m].hills || tiles[m].feature === "woods")) { ok = false; break; } } if (ok) { vis[t] = 1; c++; } } } return c; }, 5);
