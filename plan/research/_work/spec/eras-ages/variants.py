import importlib.util, sys
spec = importlib.util.spec_from_file_location('m', 'agemodel.py')
src = open('agemodel.py').read().split("print('canonical")[0]
ns = {}; exec(src, ns); run = ns['run']
print('golden dedication full score:'); run(golden_ded_score=100)
print('carry 100%, max 8:'); run(carry_pct=100, carry_max=8)
print('golden ded full + carry 100/8:'); run(golden_ded_score=100, carry_pct=100, carry_max=8)
print('golden ded full, shift_g 4 shift_d 4, sb 10:'); run(golden_ded_score=100, sb_mu=10)
