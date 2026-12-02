#!/usr/bin/env python3
"""Calibrate tech costs, the policy-cost multiplier and victory-project costs against pacesim.

Tech: per-era cost so that the reference (balanced) civ completes each era at the target turn.
Policy: POLICY_A so that the culture-focused civ adopts its 20th policy at the target turn.
Projects: space stages and Utopia sized from the best-city production of the focused civ.
Writes the calibrated parameter set to a JSON file.
"""
import argparse, ast, importlib.util, json, sys

def load(path):
    spec = importlib.util.spec_from_file_location("pacesim", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

def round_cost(x):
    if x < 20: return max(1, int(round(x)))
    if x < 100: return int(5 * round(x / 5))
    if x < 400: return int(10 * round(x / 10))
    return int(25 * round(x / 25))

def run(m, P, prof):
    return m.Civ(prof, P, seed=7).run()

def calib_tech(m, P, targets, ref="balanced", iters=8, log=print):
    """Multiplicative correction: scale each era's cost by the ratio of the reference civ's
    cumulative science over the target window to that over the actual window. Lumps (great
    scientists, free techs) that scale with cost are absorbed by iterating."""
    n = P["ERA_TECHS"]
    costs = list(P["TECH_COST"])
    for it in range(iters):
        P["TECH_COST"] = costs
        civ = run(m, P, ref)
        S = [x["S"] for x in civ.series]
        cum = [0.0]
        for v in S:
            cum.append(cum[-1] + v)
        A = [civ.era_done.get(e, len(S)) for e in range(6)]
        new = []
        for e in range(6):
            t0, t1 = (targets[e - 1] if e else 0), targets[e]
            a0, a1 = (A[e - 1] if e else 0), A[e]
            want = cum[min(t1, len(cum) - 1)] - cum[t0]
            got = max(1.0, cum[min(a1, len(cum) - 1)] - cum[a0])
            f = (want / got) ** 0.8
            if e == 0:
                new += [round_cost(costs[0] * f), round_cost(costs[1] * f)]
            else:
                new.append(round_cost(costs[e + 1] * f))
        log("  iter %d: era done %s -> new costs %s" % (it, A, new))
        if new == costs:
            break
        costs = new
    P["TECH_COST"] = costs
    return P

def calib_policy(m, P, target, prof="culture", log=print):
    lo, hi = 2.0, 30.0
    for _ in range(14):
        mid = (lo + hi) / 2
        P["POLICY_A"] = mid
        civ = run(m, P, prof)
        t = civ.victory.get("policies20", 999)
        if t < target:
            lo = mid
        else:
            hi = mid
    P["POLICY_A"] = round((lo + hi) / 2, 1)
    civ = run(m, P, prof)
    log("  POLICY_A %.1f -> 20th policy T%s" % (P["POLICY_A"], civ.victory.get("policies20")))
    return P

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sim")
    ap.add_argument("--set", action="append", default=[])
    ap.add_argument("--targets", default="44,70,96,122,148,174")
    ap.add_argument("--policy-target", type=int, default=158)
    ap.add_argument("--out", required=True)
    ap.add_argument("--rounds", type=int, default=2)
    ap.add_argument("--ref", default="balanced")
    a = ap.parse_args()
    m = load(a.sim)
    P = dict(m.PARAMS)
    for kv in a.set:
        k, v = kv.split("=", 1)
        P[k] = ast.literal_eval(v)
    targets = [int(x) for x in a.targets.split(",")]
    for r in range(a.rounds):
        print("round", r)
        calib_tech(m, P, targets, ref=a.ref)
        calib_policy(m, P, a.policy_target)
        # projects: sized from best-city production of the focused civ at the expected time
        sci = run(m, P, "science")
        t_tree = sci.victory.get("tree", 160)
        bp = sci.series[min(t_tree, len(sci.series)) - 1]["best_prod"]
        stage = [round_cost(bp * x) for x in (4.5, 5.0, 5.5)]
        cul = run(m, P, "culture")
        t_pol = cul.victory.get("policies20", 160)
        bpc = cul.series[min(t_pol, len(cul.series)) - 1]["best_prod"]
        P["SPACE_STAGES"] = stage
        P["UTOPIA"] = round_cost(bpc * 10)
        print("  science best prod at tree T%s: %.0f -> stages %s; culture best prod at T%s: %.0f -> Utopia %s" % (
            t_tree, bp, stage, t_pol, bpc, P["UTOPIA"]))
    with open(a.out, "w") as f:
        json.dump(P, f, indent=1)
    print("final", {k: P[k] for k in ("TECH_COST", "POLICY_A", "SPACE_STAGES", "UTOPIA")})

if __name__ == "__main__":
    main()
