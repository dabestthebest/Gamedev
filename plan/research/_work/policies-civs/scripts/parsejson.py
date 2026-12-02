import json,sys,re
def load(p):
    t=open(p).read()
    t=re.sub(r'//[^\n]*','',t)
    t=re.sub(r',(\s*[\]}])',r'\1',t)
    return json.loads(t)
mode=sys.argv[1]; p=sys.argv[2]
d=load(p)
if mode=='buildings':
    for b in d:
        if b.get('culture') or 'Culture' in json.dumps(b.get('uniques',[])) or 'Utopia' in b.get('name',''):
            print(b.get('name'),'| cost',b.get('cost'),'| culture',b.get('culture'),'| tech',b.get('requiredTech'),'| uniques',b.get('uniques'),'| maint',b.get('maintenance'))
elif mode=='policies':
    for b in d:
        print('BRANCH',b.get('name'),'| era',b.get('era'),'| uniques',b.get('uniques'))
        for q in b.get('policies',[]):
            print('   ',q.get('name'),'| req',q.get('requires'),'|',q.get('uniques'))
elif mode=='nations':
    for n in d:
        if n.get('cityStateType'): continue
        print(n.get('name'),'| leader',n.get('leaderName'),'|',n.get('uniqueName'),':',n.get('uniques'),'| pref',n.get('preferredVictoryType'),'| personality', n.get('personality'))
