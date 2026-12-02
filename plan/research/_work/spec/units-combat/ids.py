import sys
path = sys.argv[1]
lines = open(path, encoding='utf-8').read().split('\n')
cls = {'melee':'`uclass.melee`','recon':'`uclass.recon`','ranged':'`uclass.ranged`','anti-cav':'`uclass.anti_cavalry`',
       'heavy cav':'`uclass.heavy_cavalry`','light cav':'`uclass.light_cavalry`','siege':'`uclass.siege`',
       'naval melee':'`uclass.naval_melee`','naval ranged':'`uclass.naval_ranged`',
       'civilian':'`uclass.civilian`','religious':'`uclass.religious`','great person':'`uclass.great_person`'}
res = {'Horses':'`res.horses`','Iron':'`res.iron`','Niter':'`res.niter`','Coal':'`res.coal`','Oil':'`res.oil`','-':'-'}
sec = None; n = 0
for i, l in enumerate(lines):
    if l.startswith('### '):
        sec = l.split()[1]
    if sec in ('3.1', '3.2') and l.startswith('| `unit.'):
        c = l.split(' | ')
        # c[0] = '| `unit.x`', c[1] = class
        c[1] = cls[c[1]]
        if sec == '3.1':
            c[11] = res[c[11]]
        lines[i] = ' | '.join(c); n += 1
open(path, 'w', encoding='utf-8').write('\n'.join(lines))
print('rows', n)
