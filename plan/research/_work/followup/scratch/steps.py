import re, os
D='/home/dabest/gamedev/plan/repo/docs/design'
steps={1:'begin',2:'yields',3:'deals',4:'gold',5:'growth',6:'production',7:'research',8:'culture',9:'borders',10:'faith',11:'religionSpread',12:'greatPeople',13:'loyalty',14:'trade',15:'cityStates',16:'barbarians',17:'units',18:'cityDefense',19:'warWeariness',20:'diplomacy',21:'eras',22:'victory',23:'history',24:'log',25:'advance'}
name2n={v:k for k,v in steps.items()}
for f in sorted(os.listdir(D)):
    if not f.endswith('.md') or f=='README.md': continue
    t=open(os.path.join(D,f)).read()
    for m in re.finditer(r'(?:round )?steps? (\d{1,2})(?:\.\d)?(?:,? (?:and )?(\d{1,2}))?\s*(?:\(?`([a-zA-Z]+)`\)?)?', t):
        n=int(m.group(1)); nm=m.group(3)
        ctx=t[max(0,m.start()-60):m.end()+40].replace('\n',' ')
        if nm and nm in name2n and name2n[nm]!=n:
            print('MISMATCH',f,n,nm,'|',ctx)
    for m in re.finditer(r'`([a-zA-Z]+)` (?:round )?step(?! \d)', t):
        nm=m.group(1)
        if nm not in name2n and nm not in ('units','turn'):
            ctx=t[max(0,m.start()-80):m.end()+40].replace('\n',' ')
            print('UNKNOWN STEP NAME',f,nm,'|',ctx)
