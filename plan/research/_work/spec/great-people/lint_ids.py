import re, sys
D = '/home/dabest/gamedev/plan/repo/docs/design/'
reg = open(D + 'content-registry.md').read()
prefixes = set(re.findall(r'^\| `([a-z_]+)`(?:, `[a-z_]+`)* \|', reg, re.M))
ids = set(re.findall(r'^\| `([a-z_]+\.[a-z0-9_]+)`', reg, re.M))
gp = open(D + 'great-people.md').read()
used = set(re.findall(r'`([a-z_]+\.[a-z0-9_]+)`', gp))
skip = ('person.', 'promo.', 'pol.', 'religion.', 'moment.', 'reward.', 'quest.')
for u in sorted(used):
    pre = u.split('.')[0]
    if u.startswith(skip):
        continue
    if u not in ids:
        print('not in registry:', u)
# persons in table 3.4
persons = re.findall(r'`(person\.[a-z_]+)`', gp)
print('distinct persons', len(set(persons)))
