# All profiles at A = 10 and 11 with free policies (each profile's own wonder list; FC and Alhambra
# give a free policy when built) and table 3.4 Great Works; plus a culture variant with Alhambra forced.
import sys, statistics, importlib.util, json
ARGS = list(sys.argv); sys.argv = sys.argv[:3]
spec = importlib.util.spec_from_file_location("fp", __file__.replace("freepol_all.py", "freepol_sim.py"))
fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
m = fp.m

class Forced(fp.Civ2):
    """Alhambra free policy forced at the turn the model would finish it (unlock + 17)."""
    def research(self, science):
        super().research(science)
        if not getattr(self, "alh", False) and self.unlocked(m.WONDERS["Alhambra"][1]):
            self.alh_turn = getattr(self, "alh_turn", self.turn + 17)
            if self.turn >= self.alh_turn:
                self.alh = True
                self.free_policies += 1

def med(xs):
    xs = [x for x in xs if x is not None]
    return "%.1f (%d-%d)" % (statistics.median(xs), min(xs), max(xs)) if xs else "-"

DB = int(ARGS[3]) if len(ARGS) > 3 else 60
for A in (10, 11):
    P = dict(m.PARAMS); P.update(fp.final); P["POLICY_A"] = A; P["DISTRICT_BASE"] = DB
    print("DISTRICT_BASE", DB)
    res = {}
    for prof in ("science", "culture", "balanced", "domination", "weak"):
        rows = []
        for seed in range(1, 11):
            civ = fp.Civ2(prof, P, seed=seed, fc=True, gw=True, free=True)
            civ.run()
            rows.append(civ)
        res[prof] = rows
    cul20 = [c.victory.get("policies20") for c in res["culture"]]
    print("A=%d" % A)
    for prof, rows in res.items():
        v = lambda key: med([c.victory.get(key) for c in rows])
        at = [c.series[t - 1]["policies"] if t else None for c, t in zip(rows, cul20)]
        print("  %-10s tree %s space %s 20th %s utopia %s dom %s | policies at culture's 20th %s | T200 %s" % (
            prof, v("tree"), v("science"), v("policies20"), v("culture"), v("domination"), med(at),
            med([c.series[199]["policies"] for c in rows])))
    for greece in (False, True):
        rows = [Forced("culture", P, seed=s, fc=True, gw=True, greece=greece).run() for s in range(1, 11)]
        print("  culture FC+Alhambra(forced)%s: 20th %s utopia %s" % (
            "+Greece" if greece else "", med([c.victory.get("policies20") for c in rows]),
            med([c.victory.get("culture") for c in rows])))
    # Utopia build time and first policy
    rows = res["culture"]
    print("  culture first policy %s; Utopia turns after 20th %s; best prod at 20th %s" % (
        med([c.policy_turns[0] for c in rows]),
        med([c.victory["culture"] - c.victory["policies20"] for c in rows if "culture" in c.victory]),
        med([round(c.series[c.victory["policies20"] - 1]["best_prod"]) for c in rows])))
    print("  culture FC turn", med([c.wonder_times.get("ForbiddenCity", (None,))[0] for c in rows]),
          "Industrial era entered", med([c.era_enter.get(4) for c in rows]))
