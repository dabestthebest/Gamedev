import re,sys
t=open(sys.argv[1]).read()
want=sys.argv[2].split(',')
for blk in re.split(r'\n\t\},?\s*\n', t):
    m=re.search(r'"name":\s*"([^"]+)"',blk)
    if not m or m.group(1) not in want: continue
    def g(k):
        mm=re.search(r'"%s":\s*("[^"]*"|[0-9.]+|\[[^\]]*\])'%k,blk)
        return mm.group(1).strip('"') if mm else '-'
    print(m.group(1),'|',g('unitType'),'| mv',g('movement'),'| CS',g('strength'),'| RS',g('rangedStrength'),'| rng',g('range'),'| cost',g('cost'),'|',g('requiredTech'),'|',g('requiredResource'),'| up',g('upgradesTo'),'|',g('uniques')[:200])
