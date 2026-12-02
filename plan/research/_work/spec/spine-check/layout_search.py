"""Scratch: search row assignments (columns fixed) for a modified prerequisite set, minimising the number
of techs whose row changes. Reads the current tree from technology.md via check.py's parser."""
import sys, itertools, re, json
sys.argv = [sys.argv[0]] + sys.argv[1:]
src = open("check.py").read().split("# ---------------------------------------------------------------- content-registry.md")[0]
g = {}
try:
    exec(src, g)
except SystemExit:
    pass
T = g["T"]; layout_violations = g["layout_violations"]
def run(mods, free_cols=range(1, 14), max_moves=12):
    TT = {t: dict(d, pre=list(d["pre"])) for t, d in T.items()}
    for t, pre in mods.items(): TT[t]["pre"] = pre
    cur = {t: (d["col"], d["row"]) for t, d in TT.items()}
    cols = sorted({d["col"] for d in TT.values()})
    bycol = {c: [t for t in TT if TT[t]["col"] == c] for c in cols}
    best = [None, 99]
    def edges_upto(c):
        return {t: TT[t] for t in TT if TT[t]["col"] <= c}
    def rec(ci, pos, moves):
        if moves >= best[1]: return
        if ci == len(cols):
            best[0] = dict(pos); best[1] = moves; return
        c = cols[ci]; ts = bycol[c]
        opts = []
        if c in free_cols:
            for rows in itertools.permutations(range(1, 8), len(ts)):
                mv = sum(1 for t, r in zip(ts, rows) if r != cur[t][1])
                opts.append((mv, rows))
            opts.sort()
        else:
            opts = [(0, tuple(cur[t][1] for t in ts))]
        for mv, rows in opts:
            if moves + mv >= best[1]: break
            p2 = dict(pos)
            for t, r in zip(ts, rows): p2[t] = (c, r)
            sub = {t: TT[t] for t in p2}
            if layout_violations(sub, p2): continue
            rec(ci + 1, p2, moves + mv)
    rec(0, {}, 0)
    return best
if __name__ == "__main__":
    mods = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    b = run(mods)
    if b[0] is None: print("no layout"); sys.exit()
    print("moves:", b[1])
    for t in sorted(b[0], key=lambda x: b[0][x]):
        if b[0][t] != (T[t]["col"], T[t]["row"]): print(" ", t, (T[t]["col"], T[t]["row"]), "->", b[0][t])
