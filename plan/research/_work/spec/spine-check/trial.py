"""Scratch: apply prerequisite/position changes to the parsed tree and report layout and ancestry."""
import sys, json
src = open("check.py").read().split("# ---------------------------------------------------------------- content-registry.md")[0]
g = {}
try: exec(src, g)
except SystemExit: pass
T = {t: dict(d, pre=list(d["pre"])) for t, d in g["T"].items()}
mods = json.loads(sys.argv[1])
for t, m in mods.items():
    T[t].update(m)
pos = {t: (d["col"], d["row"]) for t, d in T.items()}
bad = g["layout_violations"](T, pos)
print("layout violations:", bad)
def anc(t):
    s, st = set(), list(T[t]["pre"])
    while st:
        x = st.pop()
        if x not in s: s.add(x); st.extend(T[x]["pre"])
    return s
ch = {t: [u for u in T if t in T[u]["pre"]] for t in T}
print("leaves:", [t for t in T if not ch[t]], "rocketry ancestors:", len(anc("tech.rocketry")))
for t, need in [("tech.apprenticeship", "tech.bronze_working"), ("tech.steel", "tech.industrialization")]:
    print(t, "has", need, need in anc(t))
