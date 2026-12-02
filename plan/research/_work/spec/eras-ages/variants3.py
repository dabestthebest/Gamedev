# Scratch: re-run variants2.run with extra settings (not part of the repo).
import sys
src = open(sys.argv[1]).read().split("for args in")[0]
ns = {}; exec(src, ns); run = ns['run']
for args in [dict(), dict(dark_base=8), dict(golden_ded_pct=50), dict(golden_ded_pct=0), dict(dark_base=8, golden_ded_pct=0)]:
    print(args, *run(**args))
